import copy
import unittest

from pull_request_target_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "prt-workflows",
            "prt_workflows_total": 4,
            "head_checkout_workflows": 0,
            "base_only_workflows": 4,
            "write_permission_workflows": 1,
            "secrets_access_workflows": 1,
            "untrusted_exec_workflows": 0,
            "dangerous_combos": 0,
            "declared_safe_rate_pct": 100.0,
            "max_dangerous_combos": 0,
            "min_safe_rate_pct": 100,
            "baseline_min_safe_rate_pct": 100,
            "parts_scanned": ["triggers", "checkout_refs",
                              "permissions"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0,
            "max_age_hours": 72,
        }],
        "declared_entry_count": 1,
        "declared_over_count": 0,
        "synthetic": False,
        "price": None,
    }


class PullRequestTargetCheckTest(unittest.TestCase):
    def test_good_valid(self):
        r = check(good())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_checkout_accounting_mismatch(self):
        d = good(); d["entries"][0]["base_only_workflows"] = 3
        self.assertIn("entry0_checkout_accounting_mismatch",
                      check(d)["errors"])

    def test_subsets_over_total(self):
        d = good(); d["entries"][0]["write_permission_workflows"] = 5
        self.assertIn("entry0_write_over_total", check(d)["errors"])
        d = good(); d["entries"][0]["secrets_access_workflows"] = 5
        self.assertIn("entry0_secrets_over_total", check(d)["errors"])

    def test_untrusted_over_head(self):
        d = good(); d["entries"][0]["untrusted_exec_workflows"] = 1
        self.assertIn("entry0_untrusted_exec_over_head",
                      check(d)["errors"])

    def test_dangerous_hidden(self):
        d = good()
        e = d["entries"][0]
        e["head_checkout_workflows"] = 1
        e["base_only_workflows"] = 3
        e["untrusted_exec_workflows"] = 1
        self.assertIn("entry0_dangerous_combo_hidden",
                      check(d)["errors"])

    def test_dangerous_over_cap_and_floor(self):
        d = good()
        e = d["entries"][0]
        e["head_checkout_workflows"] = 1
        e["base_only_workflows"] = 3
        e["untrusted_exec_workflows"] = 1
        e["dangerous_combos"] = 1
        e["declared_safe_rate_pct"] = 75.0
        d["declared_over_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_dangerous_combos_over_cap",
                      r["pending"])
        self.assertIn("entry0_safe_under_floor", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_dangerous_over_components(self):
        d = good(); d["entries"][0]["dangerous_combos"] = 1
        d["entries"][0]["declared_safe_rate_pct"] = 75.0
        d["declared_over_count"] = 1
        self.assertIn("entry0_dangerous_over_components",
                      check(d)["errors"])

    def test_cap_too_lax(self):
        d = good(); d["entries"][0]["max_dangerous_combos"] = 1
        self.assertIn("entry0_max_dangerous_combos_too_lax",
                      check(d)["pending"])

    def test_floor_too_lax_and_ratchet(self):
        d = good(); d["entries"][0]["min_safe_rate_pct"] = 90
        r = check(d)
        self.assertIn("entry0_min_safe_too_lax", r["pending"])
        self.assertIn("entry0_safe_ratchet_loosened", r["pending"])

    def test_declared_rate_mismatch(self):
        d = good(); d["entries"][0]["declared_safe_rate_pct"] = 99.0
        self.assertIn("entry0_declared_safe_rate_mismatch",
                      check(d)["errors"])

    def test_zero_total_pending(self):
        d = good()
        e = d["entries"][0]
        e["prt_workflows_total"] = 0
        e["base_only_workflows"] = 0
        e["write_permission_workflows"] = 0
        e["secrets_access_workflows"] = 0
        self.assertIn("entry0_zero_prt_workflows_no_evidence",
                      check(d)["pending"])

    def test_parts_unknown_duplicate_empty(self):
        d = good(); d["entries"][0]["parts_scanned"] = ["bogus"]
        self.assertIn("entry0_parts_scanned_unknown",
                      check(d)["errors"])
        d = good()
        d["entries"][0]["parts_scanned"] = ["triggers", "triggers"]
        self.assertIn("entry0_parts_scanned_duplicate",
                      check(d)["errors"])
        d = good(); d["entries"][0]["parts_scanned"] = []
        self.assertIn("entry0_parts_scanned_empty",
                      check(d)["pending"])

    def test_bool_count_invalid(self):
        d = good(); d["entries"][0]["prt_workflows_total"] = True
        self.assertIn("entry0_prt_workflows_total_invalid",
                      check(d)["errors"])

    def test_synthetic_price_ci_cancel_claims(self):
        for key, val, err in (
                ("synthetic", True, "synthetic_not_false"),
                ("price", 1, "price_not_null"),
                ("ci_green", True, "ci_green_claimed"),
                ("cancel_authorized", True,
                 "cancel_authorized_claimed")):
            d = good(); d[key] = val
            r = check(d)
            self.assertIn(err, r["errors"])
            self.assertFalse(r["ci_green"])
            self.assertFalse(r["cancel_authorized"])
            self.assertIsNone(r["price"])

    def test_credential_rejected_not_echoed(self):
        d = good()
        d["entries"][0]["pull_request_target_token"] = "x"
        r = check(d)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", str(r))

    def test_stale_and_future(self):
        d = good()
        d["entries"][0]["observed_at"] = "2026-12-20T00:00:00+08:00"
        d["entries"][0]["declared_age_hours"] = 122.0
        self.assertIn("entry0_observation_stale", check(d)["pending"])
        d = good()
        d["entries"][0]["observed_at"] = "2026-12-26T00:00:00+08:00"
        d["entries"][0]["declared_age_hours"] = -22.0
        self.assertIn("entry0_observed_in_future", check(d)["errors"])

    def test_declared_counts_mismatch(self):
        d = good(); d["declared_entry_count"] = 2
        self.assertIn("declared_entry_count_mismatch",
                      check(d)["errors"])
        d = good(); d["declared_over_count"] = 1
        self.assertIn("declared_over_count_mismatch",
                      check(d)["errors"])

    def test_empty_entries_pending(self):
        d = good(); d["entries"] = []
        d["declared_entry_count"] = 0
        self.assertIn("entries_empty_no_evidence", check(d)["pending"])

    def test_duplicate_target(self):
        d = good()
        d["entries"].append(copy.deepcopy(d["entries"][0]))
        d["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate", check(d)["errors"])

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)

    def test_no_network_imports(self):
        import pull_request_target_check
        src = open(pull_request_target_check.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
