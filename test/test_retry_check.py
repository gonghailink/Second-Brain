import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from retry_check import check, main

BASE = {
    "checked_at": "2026-12-25T01:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "scope": "step",
        "steps_total": 200, "steps_retried": 0,
        "steps_passed_after_retry": 0,
        "steps_failed_after_retry": 0,
        "declared_retry_rate_pct": 0.0,
        "declared_retry_pass_rate_pct": 0.0,
        "max_attempts": 3, "baseline_max_attempts": 3,
        "max_retry_passed": 0,
        "unlimited_retry": False,
        "retry_on_deterministic": False,
        "observed_backoff_seconds": 10,
        "min_backoff_seconds": 5,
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


def retried_receipt(passed, failed, over=1):
    retried = passed + failed
    r = receipt(
        steps_retried=retried,
        steps_passed_after_retry=passed,
        steps_failed_after_retry=failed,
        declared_retry_rate_pct=retried * 100.0 / 200,
        declared_retry_pass_rate_pct=(
            passed * 100.0 / retried if retried else 0.0))
    r["declared_over_count"] = over
    return r


class RetryCheckTest(unittest.TestCase):
    def test_valid(self):
        out = check(copy.deepcopy(BASE))
        self.assertEqual(out["verdict"], "valid")
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        self.assertIsNone(out["price"])
        self.assertEqual(out["over_count"], 0)

    def test_retry_passed_over_zero_tolerance(self):
        out = check(retried_receipt(passed=2, failed=0))
        self.assertEqual(out["verdict"], "pending")
        self.assertIn("entry0_retry_passed_present", out["pending"])
        self.assertEqual(out["over_count"], 1)

    def test_retry_failed_only_not_over(self):
        out = check(retried_receipt(passed=0, failed=3, over=0))
        self.assertEqual(out["verdict"], "valid")

    def test_max_retry_passed_too_lax(self):
        out = check(receipt(max_retry_passed=2))
        self.assertIn("entry0_max_retry_passed_too_lax", out["pending"])

    def test_retry_rate_mismatch(self):
        r = retried_receipt(passed=0, failed=10, over=0)
        r["entries"][0]["declared_retry_rate_pct"] = 0.0
        out = check(r)
        self.assertIn("entry0_declared_retry_rate_mismatch",
                      out["errors"])

    def test_retry_pass_rate_mismatch(self):
        r = retried_receipt(passed=1, failed=1)
        r["entries"][0]["declared_retry_pass_rate_pct"] = 0.0
        out = check(r)
        self.assertIn("entry0_declared_retry_pass_rate_mismatch",
                      out["errors"])

    def test_retry_outcome_mismatch(self):
        r = receipt(steps_retried=5, steps_passed_after_retry=1,
                    steps_failed_after_retry=1,
                    declared_retry_rate_pct=2.5,
                    declared_retry_pass_rate_pct=20.0)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_retry_outcome_mismatch", out["errors"])

    def test_retried_exceeds_total(self):
        r = receipt(steps_retried=201, steps_failed_after_retry=201,
                    declared_retry_rate_pct=100.5,
                    declared_retry_pass_rate_pct=0.0)
        out = check(r)
        self.assertIn("entry0_steps_retried_exceeds_total",
                      out["errors"])

    def test_unlimited_retry_over(self):
        r = receipt(unlimited_retry=True)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_unlimited_retry_enabled", out["pending"])
        self.assertEqual(out["over_count"], 1)

    def test_unlimited_non_bool(self):
        out = check(receipt(unlimited_retry="yes"))
        self.assertIn("entry0_unlimited_retry_invalid", out["errors"])

    def test_retry_on_deterministic_over(self):
        r = receipt(retry_on_deterministic=True)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_retry_on_deterministic_enabled",
                      out["pending"])

    def test_max_attempts_too_lax(self):
        out = check(receipt(max_attempts=6, baseline_max_attempts=6))
        self.assertIn("entry0_max_attempts_too_lax", out["pending"])

    def test_max_attempts_ratchet_loosened(self):
        out = check(receipt(max_attempts=4))
        self.assertIn(
            "entry0_max_attempts_loosened_ratchet_broken",
            out["pending"])

    def test_max_attempts_at_baseline_ok(self):
        out = check(receipt(max_attempts=3))
        self.assertEqual(out["verdict"], "valid")

    def test_single_attempt_but_retried(self):
        r = retried_receipt(passed=0, failed=2, over=0)
        r["entries"][0]["max_attempts"] = 1
        r["entries"][0]["baseline_max_attempts"] = 1
        out = check(r)
        self.assertIn("entry0_retried_despite_single_attempt",
                      out["errors"])

    def test_backoff_below_min_over(self):
        r = receipt(observed_backoff_seconds=2)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertIn("entry0_backoff_below_min", out["pending"])

    def test_backoff_at_min_ok(self):
        out = check(receipt(observed_backoff_seconds=5))
        self.assertEqual(out["verdict"], "valid")

    def test_min_backoff_too_lax(self):
        out = check(receipt(min_backoff_seconds=0))
        self.assertIn("entry0_min_backoff_seconds_too_lax",
                      out["pending"])

    def test_scope_not_whitelisted(self):
        out = check(receipt(scope="workflow"))
        self.assertIn("entry0_scope_not_whitelisted", out["errors"])

    def test_bool_count_invalid(self):
        out = check(receipt(steps_total=True))
        self.assertIn("entry0_steps_total_invalid", out["errors"])

    def test_steps_total_zero(self):
        out = check(receipt(steps_total=0))
        self.assertIn("entry0_steps_total_zero", out["errors"])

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
        r = receipt(retry_token="should-not-echo")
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
        src = (Path(__file__).parent / "retry_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)

    def test_unreadable_exit_2(self):
        self.assertEqual(main(["/nonexistent/retry.json"]), 2)


if __name__ == "__main__":
    unittest.main()
