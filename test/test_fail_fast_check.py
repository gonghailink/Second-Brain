import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from fail_fast_check import check, main


def receipt(**over):
    r = {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "test-matrix",
            "fail_fast": True,
            "jobs_total": 12,
            "jobs_completed": 12,
            "jobs_cancelled_by_fail_fast": 0,
            "jobs_failed": 1,
            "declared_completion_rate_pct": 100.0,
            "declared_cancelled_share_pct": 0.0,
            "max_cancelled_share_pct": 0,
            "baseline_max_cancelled_share_pct": 0,
            "max_parallel": 4,
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0,
            "max_age_hours": 72,
        }],
        "declared_entry_count": 1,
        "declared_over_count": 0,
        "synthetic": False,
        "price": None,
    }
    r.update(over)
    return r


def entry(r, **over):
    r = copy.deepcopy(r)
    r["entries"][0].update(over)
    return r


class FailFastCheckTest(unittest.TestCase):
    def test_valid(self):
        result = check(receipt())
        self.assertEqual(result["verdict"], "valid")
        self.assertFalse(result["ci_green"])
        self.assertFalse(result["cancel_authorized"])
        self.assertIsNone(result["price"])
        self.assertEqual(result["over_count"], 0)

    def test_fail_fast_off_no_cancel_valid(self):
        self.assertEqual(
            check(entry(receipt(), fail_fast=False))["verdict"], "valid")

    def test_cancelled_without_fail_fast_invalid(self):
        r = entry(receipt(), fail_fast=False, jobs_completed=10,
                  jobs_cancelled_by_fail_fast=2,
                  declared_completion_rate_pct=10 * 100.0 / 12,
                  declared_cancelled_share_pct=2 * 100.0 / 12,
                  max_cancelled_share_pct=50,
                  baseline_max_cancelled_share_pct=50)
        result = check(r)
        self.assertEqual(result["verdict"], "invalid")
        self.assertIn("entry0_cancelled_without_fail_fast",
                      result["errors"])

    def test_job_accounting_mismatch(self):
        r = entry(receipt(), jobs_completed=11,
                  declared_completion_rate_pct=11 * 100.0 / 12)
        self.assertIn("entry0_job_accounting_mismatch",
                      check(r)["errors"])

    def test_failed_exceeds_completed(self):
        r = entry(receipt(), jobs_failed=13)
        self.assertIn("entry0_failed_exceeds_completed",
                      check(r)["errors"])

    def test_completion_rate_mismatch(self):
        r = entry(receipt(), declared_completion_rate_pct=99.0)
        self.assertIn("entry0_declared_completion_rate_mismatch",
                      check(r)["errors"])

    def test_cancelled_share_mismatch(self):
        r = entry(receipt(), declared_cancelled_share_pct=5.0)
        self.assertIn("entry0_declared_cancelled_share_mismatch",
                      check(r)["errors"])

    def test_cancelled_over_cap_pending_over(self):
        r = entry(receipt(), jobs_completed=9,
                  jobs_cancelled_by_fail_fast=3,
                  declared_completion_rate_pct=75.0,
                  declared_cancelled_share_pct=25.0)
        r["declared_over_count"] = 1
        result = check(r)
        self.assertEqual(result["verdict"], "pending")
        self.assertEqual(result["over_count"], 1)
        self.assertIn("entry0_cancelled_share_over_cap",
                      result["pending"])

    def test_cancelled_at_cap_ok(self):
        r = entry(receipt(), jobs_completed=9,
                  jobs_cancelled_by_fail_fast=3,
                  declared_completion_rate_pct=75.0,
                  declared_cancelled_share_pct=25.0,
                  max_cancelled_share_pct=25,
                  baseline_max_cancelled_share_pct=25)
        self.assertEqual(check(r)["verdict"], "valid")

    def test_cap_too_lax(self):
        r = entry(receipt(), max_cancelled_share_pct=60,
                  baseline_max_cancelled_share_pct=60)
        self.assertIn("entry0_max_cancelled_share_too_lax",
                      check(r)["pending"])

    def test_ratchet_loosened(self):
        r = entry(receipt(), max_cancelled_share_pct=10,
                  baseline_max_cancelled_share_pct=0)
        self.assertIn("entry0_cancelled_cap_ratchet_loosened",
                      check(r)["pending"])

    def test_cap_tightened_ok(self):
        r = entry(receipt(), max_cancelled_share_pct=0,
                  baseline_max_cancelled_share_pct=10)
        self.assertEqual(check(r)["verdict"], "valid")

    def test_max_parallel_null_ok(self):
        self.assertEqual(
            check(entry(receipt(), max_parallel=None))["verdict"],
            "valid")

    def test_max_parallel_no_limit(self):
        r = entry(receipt(), max_parallel=12)
        self.assertIn("entry0_max_parallel_no_limit",
                      check(r)["pending"])

    def test_max_parallel_serial(self):
        r = entry(receipt(), max_parallel=1)
        self.assertIn("entry0_max_parallel_serial", check(r)["pending"])

    def test_max_parallel_invalid(self):
        for bad in (0, -1, True, "4"):
            r = entry(receipt(), max_parallel=bad)
            self.assertIn("entry0_max_parallel_invalid",
                          check(r)["errors"], bad)

    def test_bool_count_invalid(self):
        r = entry(receipt(), jobs_failed=True)
        self.assertIn("entry0_jobs_failed_invalid", check(r)["errors"])

    def test_total_zero_invalid(self):
        r = entry(receipt(), jobs_total=0, jobs_completed=0,
                  jobs_failed=0, declared_completion_rate_pct=0.0)
        self.assertIn("entry0_jobs_total_zero", check(r)["errors"])

    def test_duplicate_target(self):
        r = receipt()
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        self.assertIn("entry1_target_duplicate", check(r)["errors"])

    def test_empty_entries_pending(self):
        r = receipt(entries=[], declared_entry_count=0)
        result = check(r)
        self.assertEqual(result["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", result["pending"])

    def test_synthetic_invalid(self):
        self.assertIn("synthetic_not_false",
                      check(receipt(synthetic=True))["errors"])

    def test_price_not_null(self):
        self.assertIn("price_not_null", check(receipt(price=1))["errors"])

    def test_ci_green_claimed(self):
        result = check(receipt(ci_green=True))
        self.assertIn("ci_green_claimed", result["errors"])
        self.assertFalse(result["ci_green"])

    def test_cancel_claimed(self):
        result = check(receipt(cancel_authorized=True))
        self.assertIn("cancel_authorized_claimed", result["errors"])
        self.assertFalse(result["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        r = entry(receipt(), fail_fast_token="x")
        result = check(r)
        self.assertEqual(result["errors"], ["credential_field_present"])
        self.assertNotIn("x", json.dumps(result))

    def test_declared_counts_mismatch(self):
        self.assertIn("declared_entry_count_mismatch",
                      check(receipt(declared_entry_count=2))["errors"])
        self.assertIn("declared_over_count_mismatch",
                      check(receipt(declared_over_count=1))["errors"])

    def test_stale_observation(self):
        r = entry(receipt(), max_age_hours=1)
        self.assertIn("entry0_observation_stale", check(r)["pending"])

    def test_future_observation(self):
        r = entry(receipt(),
                  observed_at="2026-12-25T03:00:00+08:00",
                  declared_age_hours=-1.0)
        self.assertIn("entry0_observed_in_future", check(r)["errors"])

    def test_age_mismatch(self):
        r = entry(receipt(), declared_age_hours=9.0)
        self.assertIn("entry0_declared_age_mismatch", check(r)["errors"])

    def test_workflow_invalid(self):
        self.assertIn("workflow_invalid",
                      check(receipt(workflow="ci.txt"))["errors"])

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "fail_fast_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_main_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_main_unreadable(self):
        self.assertEqual(main(["/nonexistent/x.json"]), 2)

    def test_main_valid_file(self):
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False) as f:
            json.dump(receipt(), f)
            name = f.name
        self.assertEqual(main([name]), 0)


if __name__ == "__main__":
    unittest.main()
