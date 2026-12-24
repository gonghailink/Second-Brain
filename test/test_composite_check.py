import copy
import unittest

from composite_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "composite-actions",
            "run_steps_total": 20,
            "run_steps_with_shell": 20,
            "run_steps_without_shell": 0,
            "inputs_total": 5,
            "required_inputs": 2,
            "required_with_default": 0,
            "outputs_total": 3,
            "outputs_with_value": 3,
            "outputs_without_value": 0,
            "declared_shell_rate_pct": 100.0,
            "declared_output_value_rate_pct": 100.0,
            "max_steps_without_shell": 0,
            "max_outputs_without_value": 0,
            "min_shell_rate_pct": 100,
            "baseline_min_shell_rate_pct": 100,
            "parts_scanned": ["inputs", "outputs", "steps"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0,
            "max_age_hours": 72,
        }],
        "declared_entry_count": 1,
        "declared_over_count": 0,
        "synthetic": False,
        "price": None,
    }


class CompositeCheckTest(unittest.TestCase):
    def test_good_valid(self):
        r = check(good())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_shell_accounting_mismatch(self):
        d = good(); d["entries"][0]["run_steps_with_shell"] = 19
        d["entries"][0]["declared_shell_rate_pct"] = 95.0
        self.assertIn("entry0_shell_accounting_mismatch",
                      check(d)["errors"])

    def test_output_accounting_mismatch(self):
        d = good(); d["entries"][0]["outputs_with_value"] = 2
        d["entries"][0]["declared_output_value_rate_pct"] = 66.67
        self.assertIn("entry0_output_value_accounting_mismatch",
                      check(d)["errors"])

    def test_no_shell_over_cap(self):
        d = good()
        e = d["entries"][0]
        e["run_steps_with_shell"] = 19
        e["run_steps_without_shell"] = 1
        e["declared_shell_rate_pct"] = 95.0
        d["declared_over_count"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_steps_without_shell_over_cap",
                      r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_no_value_over_cap(self):
        d = good()
        e = d["entries"][0]
        e["outputs_with_value"] = 2
        e["outputs_without_value"] = 1
        e["declared_output_value_rate_pct"] = 66.67
        d["declared_over_count"] = 1
        self.assertIn("entry0_outputs_without_value_over_cap",
                      check(d)["pending"])

    def test_required_with_default_over(self):
        d = good(); d["entries"][0]["required_with_default"] = 1
        d["declared_over_count"] = 1
        self.assertIn("entry0_required_inputs_with_default",
                      check(d)["pending"])

    def test_caps_too_lax(self):
        d = good()
        d["entries"][0]["max_steps_without_shell"] = 1
        d["entries"][0]["max_outputs_without_value"] = 1
        r = check(d)
        self.assertIn("entry0_max_steps_without_shell_too_lax",
                      r["pending"])
        self.assertIn("entry0_max_outputs_without_value_too_lax",
                      r["pending"])

    def test_floor_too_lax_and_ratchet(self):
        d = good(); d["entries"][0]["min_shell_rate_pct"] = 90
        r = check(d)
        self.assertIn("entry0_min_shell_too_lax", r["pending"])
        self.assertIn("entry0_shell_ratchet_loosened", r["pending"])

    def test_declared_rates_mismatch(self):
        d = good(); d["entries"][0]["declared_shell_rate_pct"] = 99.0
        self.assertIn("entry0_declared_shell_rate_mismatch",
                      check(d)["errors"])

    def test_zero_steps_pending(self):
        d = good()
        e = d["entries"][0]
        e["run_steps_total"] = 0
        e["run_steps_with_shell"] = 0
        self.assertIn("entry0_zero_run_steps_no_evidence",
                      check(d)["pending"])

    def test_parts_unknown_duplicate_empty(self):
        d = good(); d["entries"][0]["parts_scanned"] = ["bogus"]
        self.assertIn("entry0_parts_scanned_unknown", check(d)["errors"])
        d = good()
        d["entries"][0]["parts_scanned"] = ["inputs", "inputs"]
        self.assertIn("entry0_parts_scanned_duplicate",
                      check(d)["errors"])
        d = good(); d["entries"][0]["parts_scanned"] = []
        self.assertIn("entry0_parts_scanned_empty", check(d)["pending"])

    def test_bool_count_invalid(self):
        d = good(); d["entries"][0]["run_steps_total"] = True
        self.assertIn("entry0_run_steps_total_invalid", check(d)["errors"])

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
        d = good(); d["entries"][0]["composite_token"] = "x"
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
        self.assertIn("declared_entry_count_mismatch", check(d)["errors"])
        d = good(); d["declared_over_count"] = 1
        self.assertIn("declared_over_count_mismatch", check(d)["errors"])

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
        import composite_check
        src = open(composite_check.__file__).read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
