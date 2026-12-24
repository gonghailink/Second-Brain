import copy
import unittest

from ordering_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "repo", "tests_total": 100, "isolated_tests": 98,
            "order_dependent_tests": 2, "dependent_allowlisted_tests": 2, "shared_state_tests": 0, "alphabetical_assumed_tests": 0,
            "declared_isolated_rate_pct": 98.0, "declared_dependent_rate_pct": 2.0,
            "max_unallowlisted_dependent_tests": 0, "min_isolated_rate_pct": 90, "baseline_min_isolated_rate_pct": 90,
            "kinds_scanned": ['db', 'e2e'],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72}],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None}


class T(unittest.TestCase):
    def test_valid(self):
        r = check(good())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_accounting(self):
        d = good(); d["entries"][0]["order_dependent_tests"] = 3
        self.assertIn("entry0_accounting_mismatch", check(d)["errors"])

    def test_allow_over_bad(self):
        d = good(); d["entries"][0]["dependent_allowlisted_tests"] = 3
        self.assertIn("entry0_allowlisted_over_bad", check(d)["errors"])

    def test_rates(self):
        d = good(); d["entries"][0]["declared_isolated_rate_pct"] = 50.0
        self.assertIn("entry0_declared_good_rate_mismatch",
                      check(d)["errors"])
        d = good(); d["entries"][0]["declared_dependent_rate_pct"] = 50.0
        self.assertIn("entry0_declared_bad_rate_mismatch",
                      check(d)["errors"])

    def test_unallowlisted_over(self):
        d = good(); d["entries"][0]["dependent_allowlisted_tests"] = 1
        d["declared_over_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_cap_lax(self):
        d = good(); d["entries"][0]["max_unallowlisted_dependent_tests"] = 5
        self.assertIn("entry0_cap_too_lax", check(d)["pending"])

    def test_gate1(self):
        d = good(); d["entries"][0]["shared_state_tests"] = 1
        d["declared_over_count"] = 1
        self.assertIn("entry0_shared_state_tests_present", check(d)["pending"])

    def test_gate2(self):
        d = good(); d["entries"][0]["alphabetical_assumed_tests"] = 1
        d["declared_over_count"] = 1
        self.assertIn("entry0_alphabetical_assumed_tests_present", check(d)["pending"])

    def test_gate_over_total(self):
        d = good(); d["entries"][0]["shared_state_tests"] = 101
        self.assertIn("entry0_shared_state_tests_over_total", check(d)["errors"])

    def test_floor(self):
        d = good(); e = d["entries"][0]
        e["isolated_tests"] = 80; e["order_dependent_tests"] = 20; e["dependent_allowlisted_tests"] = 20
        e["declared_isolated_rate_pct"] = 80.0; e["declared_dependent_rate_pct"] = 20.0
        d["declared_over_count"] = 1
        self.assertIn("entry0_under_floor", check(d)["pending"])

    def test_floor_lax_ratchet(self):
        d = good(); d["entries"][0]["min_isolated_rate_pct"] = 80
        self.assertIn("entry0_floor_too_lax", check(d)["pending"])
        self.assertIn("entry0_ratchet_loosened", check(d)["pending"])

    def test_kinds(self):
        d = good(); d["entries"][0]["kinds_scanned"] = []
        self.assertIn("entry0_kinds_scanned_empty", check(d)["pending"])
        d = good(); d["entries"][0]["kinds_scanned"] = ["nope"]
        self.assertIn("entry0_kinds_scanned_unknown", check(d)["errors"])
        d = good()
        d["entries"][0]["kinds_scanned"] = ['db', 'db']
        self.assertIn("entry0_kinds_scanned_duplicate",
                      check(d)["errors"])

    def test_zero(self):
        d = good(); e = d["entries"][0]
        for k in ("tests_total", "isolated_tests", "order_dependent_tests", "dependent_allowlisted_tests"):
            e[k] = 0
        e["declared_isolated_rate_pct"] = 100.0; e["declared_dependent_rate_pct"] = 0.0
        self.assertIn("entry0_zero_no_evidence", check(d)["pending"])

    def test_duplicate_bool(self):
        d = good(); d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate", check(d)["errors"])
        d = good(); d["entries"][0]["tests_total"] = True
        self.assertIn("entry0_tests_total_invalid", check(d)["errors"])

    def test_stale_future_age(self):
        d = good(); d["entries"][0]["max_age_hours"] = 1
        self.assertIn("entry0_observation_stale", check(d)["pending"])
        d = good()
        d["entries"][0]["observed_at"] = "2026-12-25T03:00:00+08:00"
        self.assertIn("entry0_observed_in_future", check(d)["errors"])

    def test_claims(self):
        for k, v, err in [("synthetic", True, "synthetic_not_false"),
                          ("price", 1, "price_not_null"),
                          ("ci_green", True, "ci_green_claimed"),
                          ("cancel_authorized", True,
                           "cancel_authorized_claimed")]:
            d = good(); d[k] = v
            self.assertIn(err, check(d)["errors"])

    def test_credential(self):
        d = good(); d["entries"][0]["ordering_token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", str(r))

    def test_counts_mismatch(self):
        d = good(); d["declared_entry_count"] = 9
        self.assertIn("declared_entry_count_mismatch",
                      check(d)["errors"])
        d = good(); d["declared_over_count"] = 9
        self.assertIn("declared_over_count_mismatch",
                      check(d)["errors"])

    def test_empty_entries(self):
        d = good(); d["entries"] = []; d["declared_entry_count"] = 0
        self.assertIn("entries_empty_no_evidence", check(d)["pending"])

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_no_network_imports(self):
        src = open("ordering_check.py").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
