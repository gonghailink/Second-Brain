import copy
import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from e2e_check import check


def good():
    return {"checked_at": "2026-12-25T02:00:00+08:00",
            "workflow": "ci.yml",
            "entries": [{"target": "second-brain", "tool": "playwright",
                         "environment": "staging",
                         "total_journeys": 40, "passed_journeys": 40,
                         "skipped_journeys": 0,
                         "declared_failed_journeys": 0,
                         "declared_pass_rate_pct": 100.0,
                         "critical_journeys": 10, "critical_passed": 10,
                         "passed_after_retry": 0,
                         "min_pass_rate_pct": 100.0,
                         "baseline_min_pass_rate_pct": 100.0,
                         "ran_at": "2026-12-25T00:00:00+08:00",
                         "declared_age_hours": 2.0, "max_age_hours": 24}],
            "declared_entry_count": 1, "declared_over_count": 0,
            "synthetic": False, "price": None}


class E2ECheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(good())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        g = good(); g["entries"] = []; g["declared_entry_count"] = 0
        self.assertIn("no_e2e_entries", check(g)["pending"])

    def test_failed_pending_and_over(self):
        g = good(); e = g["entries"][0]
        e["passed_journeys"] = 38; e["declared_failed_journeys"] = 2
        e["declared_pass_rate_pct"] = 95.0; g["declared_over_count"] = 1
        r = check(g)
        self.assertIn("entry[0]_failed_journeys_present", r["pending"])
        self.assertIn("entry[0]_pass_rate_below_threshold", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_declared_failed_mismatch(self):
        g = good(); g["entries"][0]["declared_failed_journeys"] = 1
        self.assertIn("entry[0]_declared_failed_mismatch_derived",
                      check(g)["errors"])

    def test_declared_rate_mismatch(self):
        g = good(); g["entries"][0]["declared_pass_rate_pct"] = 99.0
        self.assertIn("entry[0]_declared_pass_rate_mismatch_derived",
                      check(g)["errors"])

    def test_passed_skipped_over_total(self):
        g = good(); g["entries"][0]["skipped_journeys"] = 1
        self.assertIn("entry[0]_passed_skipped_over_total",
                      check(g)["errors"])

    def test_skipped_pending(self):
        g = good(); e = g["entries"][0]
        e["passed_journeys"] = 39; e["skipped_journeys"] = 1
        e["declared_pass_rate_pct"] = 97.5
        e["min_pass_rate_pct"] = 95.0
        e["baseline_min_pass_rate_pct"] = 95.0
        self.assertIn("entry[0]_skipped_journeys_present",
                      check(g)["pending"])

    def test_critical_not_all_passing(self):
        g = good(); g["entries"][0]["critical_passed"] = 9
        self.assertIn("entry[0]_critical_journeys_not_all_passing",
                      check(g)["pending"])

    def test_critical_over_total(self):
        g = good(); e = g["entries"][0]
        e["critical_journeys"] = 41; e["critical_passed"] = 41
        self.assertIn("entry[0]_critical_over_total", check(g)["errors"])

    def test_retry_masking(self):
        g = good(); g["entries"][0]["passed_after_retry"] = 2
        self.assertIn("entry[0]_retry_masking_present", check(g)["pending"])

    def test_retry_over_passed(self):
        g = good(); g["entries"][0]["passed_after_retry"] = 41
        self.assertIn("entry[0]_passed_after_retry_over_passed",
                      check(g)["errors"])

    def test_too_few_journeys(self):
        g = good(); e = g["entries"][0]
        e["total_journeys"] = 5; e["passed_journeys"] = 5
        e["critical_journeys"] = 2; e["critical_passed"] = 2
        self.assertIn("entry[0]_journeys_too_few_to_claim",
                      check(g)["pending"])

    def test_min_rate_too_lax(self):
        g = good(); e = g["entries"][0]
        e["min_pass_rate_pct"] = 80.0
        e["baseline_min_pass_rate_pct"] = 80.0
        self.assertIn("entry[0]_min_pass_rate_too_lax", check(g)["pending"])

    def test_min_rate_invalid(self):
        g = good(); g["entries"][0]["min_pass_rate_pct"] = 10.0
        self.assertIn("entry[0]_min_pass_rate_invalid", check(g)["errors"])

    def test_ratchet_loosened(self):
        g = good(); g["entries"][0]["min_pass_rate_pct"] = 95.0
        self.assertIn("entry[0]_threshold_loosened_ratchet_broken",
                      check(g)["pending"])

    def test_stale(self):
        g = good(); g["entries"][0]["max_age_hours"] = 1
        self.assertIn("entry[0]_run_stale", check(g)["pending"])

    def test_future(self):
        g = good()
        g["entries"][0]["ran_at"] = "2026-12-25T03:00:00+08:00"
        self.assertIn("entry[0]_ran_at_in_future", check(g)["errors"])

    def test_age_mismatch(self):
        g = good(); g["entries"][0]["declared_age_hours"] = 3.0
        self.assertIn("entry[0]_declared_age_hours_mismatch_derived",
                      check(g)["errors"])

    def test_bad_tool_env(self):
        g = good(); e = g["entries"][0]
        e["tool"] = "curl"; e["environment"] = "production"
        errs = check(g)["errors"]
        self.assertIn("entry[0]_tool_invalid", errs)
        self.assertIn("entry[0]_environment_invalid", errs)

    def test_duplicate_target(self):
        g = good()
        g["entries"].append(copy.deepcopy(g["entries"][0]))
        g["declared_entry_count"] = 2
        self.assertIn("entry[1]_duplicate_target", check(g)["errors"])

    def test_bool_not_int(self):
        g = good(); g["entries"][0]["total_journeys"] = True
        self.assertIn("entry[0]_total_journeys_invalid", check(g)["errors"])

    def test_synthetic_price_claims(self):
        g = good(); g["synthetic"] = True; g["price"] = 1
        g["ci_green"] = True; g["cancel_authorized"] = True
        errs = check(g)["errors"]
        for x in ("synthetic_not_false", "price_not_null",
                  "ci_green_claimed", "cancel_authorized_claimed"):
            self.assertIn(x, errs)

    def test_credential_rejected_no_echo(self):
        g = good(); g["entries"][0]["e2e_token"] = "x"
        r = check(g)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", json.dumps(r))

    def test_count_mismatch(self):
        g = good(); g["declared_entry_count"] = 2
        g["declared_over_count"] = 1
        errs = check(g)["errors"]
        self.assertIn("declared_entry_count_mismatch", errs)
        self.assertIn("declared_over_count_mismatch", errs)

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_dry_run_no_network(self):
        src = (pathlib.Path(__file__).parent / "e2e_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        out = subprocess.run(
            [sys.executable, str(pathlib.Path(__file__).parent /
                                 "e2e_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        body = json.loads(out.stdout)
        self.assertEqual(body["mode"], "dry-run-no-network")
        self.assertFalse(body["ci_green"])
        self.assertFalse(body["cancel_authorized"])
        self.assertIsNone(body["price"])


if __name__ == "__main__":
    unittest.main()
