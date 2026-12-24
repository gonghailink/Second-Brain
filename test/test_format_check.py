import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from format_check import check, main

BASE = {
    "checked_at": "2026-12-25T01:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "tool": "prettier",
        "files_checked": 400, "files_unformatted": 0,
        "declared_formatted_rate_pct": 100.0,
        "max_unformatted": 0,
        "ignored_files": 3, "max_ignored_files": 5,
        "baseline_max_ignored_files": 5,
        "check_mode": True, "write_applied": False,
        "observed_at": "2026-12-24T23:00:00+08:00",
        "declared_age_hours": 2.0, "max_age_hours": 72,
    }],
    "declared_entry_count": 1, "declared_over_count": 0,
    "synthetic": False, "price": None,
}


def receipt(**entry_kw):
    r = copy.deepcopy(BASE)
    r["entries"][0].update(entry_kw)
    return r


class FormatCheckTest(unittest.TestCase):
    def test_valid(self):
        out = check(copy.deepcopy(BASE))
        self.assertEqual(out["verdict"], "valid")
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        self.assertIsNone(out["price"])
        self.assertEqual(out["over_count"], 0)

    def test_unformatted_over_zero_tolerance(self):
        r = receipt(files_unformatted=4,
                    declared_formatted_rate_pct=99.0)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("entry0_unformatted_files_present", out["pending"])

    def test_max_unformatted_too_lax(self):
        out = check(receipt(max_unformatted=2))
        self.assertIn("entry0_max_unformatted_too_lax", out["pending"])

    def test_formatted_rate_mismatch(self):
        r = receipt(files_unformatted=40,
                    declared_formatted_rate_pct=100.0)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_declared_formatted_rate_mismatch",
                      out["errors"])

    def test_unformatted_exceeds_checked(self):
        r = receipt(files_unformatted=401,
                    declared_formatted_rate_pct=0.0)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_files_unformatted_exceeds_checked",
                      out["errors"])

    def test_not_check_mode_over(self):
        r = receipt(check_mode=False)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_not_in_check_mode", out["pending"])
        self.assertEqual(out["over_count"], 1)

    def test_check_mode_non_bool(self):
        out = check(receipt(check_mode="yes"))
        self.assertIn("entry0_check_mode_invalid", out["errors"])

    def test_write_applied_over(self):
        r = receipt(write_applied=True)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_write_applied_in_ci", out["pending"])

    def test_ignored_over(self):
        r = receipt(ignored_files=9)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_ignored_files_over", out["pending"])

    def test_ignored_at_limit_ok(self):
        out = check(receipt(ignored_files=5))
        self.assertEqual(out["verdict"], "valid")

    def test_ignored_ratchet_loosened(self):
        out = check(receipt(max_ignored_files=10))
        self.assertIn(
            "entry0_max_ignored_files_loosened_ratchet_broken",
            out["pending"])

    def test_ignored_too_lax(self):
        out = check(receipt(max_ignored_files=101,
                            baseline_max_ignored_files=101))
        self.assertIn("entry0_max_ignored_files_too_lax",
                      out["pending"])

    def test_tool_not_whitelisted(self):
        out = check(receipt(tool="unknown-fmt"))
        self.assertIn("entry0_tool_not_whitelisted", out["errors"])

    def test_bool_count_invalid(self):
        out = check(receipt(files_checked=True))
        self.assertIn("entry0_files_checked_invalid", out["errors"])

    def test_files_checked_zero(self):
        out = check(receipt(files_checked=0))
        self.assertIn("entry0_files_checked_zero", out["errors"])

    def test_duplicate_target(self):
        r = copy.deepcopy(BASE)
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        out = check(r)
        self.assertIn("entry1_target_duplicate", out["errors"])

    def test_empty_entries_pending(self):
        r = copy.deepcopy(BASE)
        r["entries"] = []
        r["declared_entry_count"] = 0
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", out["pending"])

    def test_synthetic_rejected(self):
        r = copy.deepcopy(BASE)
        r["synthetic"] = True
        self.assertIn("synthetic_not_false", check(r)["errors"])

    def test_price_rejected(self):
        r = copy.deepcopy(BASE)
        r["price"] = 15
        self.assertIn("price_not_null", check(r)["errors"])

    def test_ci_green_claim_rejected(self):
        r = copy.deepcopy(BASE)
        r["ci_green"] = True
        out = check(r)
        self.assertIn("ci_green_claimed", out["errors"])
        self.assertFalse(out["ci_green"])

    def test_cancel_claim_rejected(self):
        r = copy.deepcopy(BASE)
        r["cancel_authorized"] = True
        out = check(r)
        self.assertIn("cancel_authorized_claimed", out["errors"])
        self.assertFalse(out["cancel_authorized"])

    def test_credential_rejected_no_echo(self):
        r = receipt(format_token="should-not-echo")
        out = check(r)
        self.assertIn("credential_field_present", out["errors"])
        self.assertNotIn("should-not-echo", json.dumps(out))

    def test_declared_counts_mismatch(self):
        r = copy.deepcopy(BASE)
        r["declared_entry_count"] = 2
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("declared_entry_count_mismatch", out["errors"])
        self.assertIn("declared_over_count_mismatch", out["errors"])

    def test_stale_observation(self):
        out = check(receipt(max_age_hours=1))
        self.assertIn("entry0_observation_stale", out["pending"])

    def test_age_mismatch(self):
        out = check(receipt(declared_age_hours=9.0))
        self.assertIn("entry0_declared_age_mismatch", out["errors"])

    def test_observed_future(self):
        out = check(receipt(
            observed_at="2026-12-25T02:00:00+08:00",
            declared_age_hours=-1.0))
        self.assertIn("entry0_observed_in_future", out["errors"])

    def test_workflow_invalid(self):
        r = copy.deepcopy(BASE)
        r["workflow"] = "ci.txt"
        self.assertIn("workflow_invalid", check(r)["errors"])

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "format_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)

    def test_unreadable_exit_2(self):
        self.assertEqual(main(["/nonexistent/format.json"]), 2)


if __name__ == "__main__":
    unittest.main()
