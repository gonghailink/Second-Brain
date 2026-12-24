import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from step_check import check

SHA = "a" * 40


def good():
    return {
        "checked_at": "2026-12-24T19:20:00+08:00",
        "workflow": "ci.yml",
        "run": {"id": 123, "head_branch": "main", "head_sha": SHA,
                "run_attempt": 1},
        "job": {"id": 456, "name": "test",
                "started_at": "2026-12-24T19:00:00+08:00",
                "completed_at": "2026-12-24T19:10:00+08:00"},
        "step": {"number": 3, "name": "Run tests", "run": "npm test",
                 "status": "completed", "conclusion": "success",
                 "outcome": "success", "exit_code": 0,
                 "timeout_minutes": 10, "annotations_count": 0,
                 "started_at": "2026-12-24T19:02:00+08:00",
                 "completed_at": "2026-12-24T19:05:00+08:00"},
        "declared_name": "Run tests", "declared_number": 3,
        "declared_duration_seconds": 180,
        "synthetic": False, "price": None,
    }


class StepCheckTest(unittest.TestCase):
    def test_good_step_ok_never_green(self):
        r = check(good())
        self.assertEqual(r["verdict"], "step_ok")
        self.assertTrue(r["step_ok"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["duration_seconds"], 180)

    def test_masked_failure_with_continue_on_error_is_failed(self):
        d = good()
        d["step"].update(outcome="failure", exit_code=1,
                         continue_on_error=True, annotations_count=2)
        r = check(d)
        self.assertEqual(r["verdict"], "failed")
        self.assertTrue(r["masked_failure"])
        self.assertFalse(r["step_ok"])

    def test_masked_failure_without_flag_invalid(self):
        d = good()
        d["step"].update(outcome="failure", exit_code=1)
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("masked_failure_without_continue_on_error",
                      r["errors"])

    def test_continue_on_error_success_needs_outcome(self):
        d = good()
        d["step"].update(continue_on_error=True)
        del d["step"]["outcome"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("continue_on_error_outcome_undeclared", r["pending"])

    def test_exit_code_mismatch(self):
        d = good()
        d["step"]["exit_code"] = 2
        self.assertIn("exit_code_nonzero_but_step_success",
                      check(d)["errors"])
        d = good()
        d["step"].update(conclusion="failure", outcome="failure",
                         annotations_count=1)
        self.assertIn("exit_code_zero_but_step_red", check(d)["errors"])

    def test_uses_and_run_identity(self):
        d = good()
        d["step"]["uses"] = "actions/checkout@v4"
        self.assertIn("step_uses_and_run_both_set", check(d)["errors"])
        d = good()
        del d["step"]["run"]
        self.assertEqual(check(d)["verdict"], "pending")
        d["step"]["composite"] = True
        self.assertEqual(check(d)["verdict"], "step_ok")
        d = good()
        d["step"].pop("run")
        d["step"]["uses"] = "actions/checkout"
        self.assertIn("step_uses_not_pinned_ref", check(d)["errors"])

    def test_skipped_needs_reason_no_runtime(self):
        d = good()
        d["step"].update(conclusion="skipped", outcome="skipped",
                         exit_code=None)
        d["step"]["completed_at"] = d["step"]["started_at"]
        d["declared_duration_seconds"] = 0
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("skipped_reason_missing", r["pending"])
        d["step"]["skipped_reason"] = "if: false"
        self.assertEqual(check(d)["verdict"], "skipped")
        d["step"]["completed_at"] = "2026-12-24T19:03:00+08:00"
        self.assertIn("skipped_step_with_runtime", check(d)["errors"])

    def test_step_outside_job_window(self):
        d = good()
        d["step"]["started_at"] = "2026-12-24T18:59:00+08:00"
        d["declared_duration_seconds"] = 360
        self.assertIn("step_started_before_job", check(d)["errors"])
        d = good()
        d["step"]["completed_at"] = "2026-12-24T19:11:00+08:00"
        d["declared_duration_seconds"] = 540
        self.assertIn("step_completed_after_job", check(d)["errors"])

    def test_timeout_crosscheck(self):
        d = good()
        d["step"].update(conclusion="timed_out", outcome="failure",
                         exit_code=None, annotations_count=1)
        self.assertIn("timed_out_before_timeout_limit", check(d)["errors"])
        d = good()
        d["step"]["timeout_minutes"] = 2
        self.assertIn("success_over_timeout_limit", check(d)["errors"])
        d = good()
        d["step"].update(conclusion="timed_out", outcome="failure",
                         exit_code=None, annotations_count=1)
        del d["step"]["timeout_minutes"]
        self.assertIn("timed_out_without_timeout_minutes",
                      check(d)["pending"])

    def test_active_and_declared_mismatch(self):
        d = good()
        d["step"].update(status="in_progress", conclusion=None,
                         outcome=None, exit_code=None)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("step_still_active", r["pending"])
        d = good()
        d["declared_name"] = "Other"
        d["declared_number"] = 4
        d["declared_duration_seconds"] = 999
        errors = check(d)["errors"]
        self.assertIn("declared_name_mismatch", errors)
        self.assertIn("declared_number_mismatch", errors)
        self.assertIn("declared_duration_mismatch", errors)

    def test_red_step_annotations_and_failure_verdict(self):
        d = good()
        d["step"].update(conclusion="failure", outcome="failure",
                         exit_code=1, annotations_count=0)
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("red_step_without_annotations", r["pending"])
        d["step"]["annotations_count"] = 3
        r = check(d)
        self.assertEqual(r["verdict"], "failed")
        self.assertIn("step_failure", r["failures"])

    def test_synthetic_credential_price_rejected(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good()
        d["step"]["token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))
        d = good()
        d["price"] = 1
        self.assertIn("price_must_be_null", check(d)["errors"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run([sys.executable, str(here / "step_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 0)
        self.assertIn("dry-run-no-network", out.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "r.json"
            p.write_text(json.dumps(good()))
            out = subprocess.run(
                [sys.executable, str(here / "step_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 0)
            bad = copy.deepcopy(good())
            bad["step"]["conclusion"] = "failure"
            bad["step"]["outcome"] = "failure"
            bad["step"]["exit_code"] = 1
            bad["step"]["annotations_count"] = 1
            p.write_text(json.dumps(bad))
            out = subprocess.run(
                [sys.executable, str(here / "step_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 1)
            p.write_text("{nope")
            out = subprocess.run(
                [sys.executable, str(here / "step_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
