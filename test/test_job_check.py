import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import job_check

SHA = "a" * 40


def step(number, name, conclusion="success", start="19:01", done="19:03",
         **kw):
    row = {"number": number, "name": name, "status": "completed",
           "conclusion": conclusion,
           "started_at": "2026-12-24T%s:00+08:00" % start,
           "completed_at": "2026-12-24T%s:00+08:00" % done}
    row.update(kw)
    return row


def receipt(**kw):
    base = {"checked_at": "2026-12-24T19:41:00+08:00",
            "workflow": "ci.yml", "price": None,
            "run": {"id": 7, "head_branch": "main", "head_sha": SHA,
                    "run_attempt": 2},
            "expected_labels": ["ubuntu-latest"],
            "declared_step_count": 3,
            "job": {"id": 11, "run_id": 7, "name": "build",
                    "status": "completed", "conclusion": "success",
                    "runner_name": "GitHub Actions 1",
                    "labels": ["ubuntu-latest"],
                    "run_attempt": 2, "timeout_minutes": 15,
                    "queued_at": "2026-12-24T19:00:00+08:00",
                    "started_at": "2026-12-24T19:01:00+08:00",
                    "completed_at": "2026-12-24T19:07:00+08:00",
                    "html_url": "https://github.com/o/r/actions/runs/7/job/11",
                    "steps": [step(1, "checkout"),
                              step(2, "test", start="19:03", done="19:06"),
                              step(3, "upload", start="19:06",
                                   done="19:07")]}}
    base.update(kw)
    return base


class JobCheckTest(unittest.TestCase):
    def test_complete_job(self):
        r = job_check.check(receipt())
        self.assertEqual(r["verdict"], "complete")
        self.assertTrue(r["job_complete"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["queue_minutes"], 1.0)
        self.assertEqual(r["duration_minutes"], 6.0)
        self.assertIsNone(r["failed_step"])

    def test_synthetic_credential_price(self):
        self.assertEqual(job_check.check(
            receipt(synthetic=True))["verdict"], "synthetic_not_counted")
        bad = receipt()
        bad["job"]["steps"][0]["token"] = "x"
        r = job_check.check(bad)
        self.assertEqual(r["errors"], ["credential_field_rejected"])
        self.assertNotIn('"x"', json.dumps(r))
        self.assertEqual(job_check.check(
            receipt(price=1))["verdict"], "invalid")

    def test_identity_mismatch(self):
        bad = receipt()
        bad["job"]["run_id"] = 8
        bad["job"]["run_attempt"] = 1
        bad["job"]["html_url"] = \
            "https://github.com/o/r/actions/runs/7/job/12"
        r = job_check.check(bad)
        self.assertIn("job_run_id_mismatch", r["errors"])
        self.assertIn("job_attempt_mismatch", r["errors"])
        self.assertIn("job_html_url_mismatch", r["errors"])

    def test_step_numbers_and_declared(self):
        bad = receipt()
        bad["job"]["steps"][1]["number"] = 5
        bad["declared_step_count"] = 4
        r = job_check.check(bad)
        self.assertIn("step_numbers_not_contiguous_from_1", r["errors"])
        self.assertIn("declared_step_count_mismatch", r["errors"])

    def test_success_job_hiding_failed_step(self):
        bad = receipt()
        bad["job"]["steps"][1]["conclusion"] = "failure"
        bad["job"]["steps"][2]["conclusion"] = "skipped"
        r = job_check.check(bad)
        self.assertIn("success_job_with_failed_step", r["errors"])
        self.assertEqual(r["failed_step"], "test")

    def test_failed_job_needs_failed_step_and_always(self):
        bad = receipt()
        bad["job"]["conclusion"] = "failure"
        r = job_check.check(bad)
        self.assertIn("failed_job_without_failed_step", r["errors"])
        bad["job"]["steps"][1]["conclusion"] = "failure"
        r = job_check.check(bad)
        self.assertIn(
            "success_step_after_failure_without_always", r["errors"])
        bad["job"]["steps"][2]["always"] = True
        bad["declared_failed_step"] = "test"
        r = job_check.check(bad)
        self.assertEqual(r["verdict"], "fail")
        self.assertEqual(r["errors"], [])

    def test_declared_failed_step_mismatch(self):
        bad = receipt(declared_failed_step="nope")
        self.assertIn("declared_failed_step_mismatch",
                      job_check.check(bad)["errors"])

    def test_queued_job_pending_and_queue_alert(self):
        bad = receipt()
        bad["job"].update(status="queued", conclusion=None,
                          runner_name=None, steps=[],
                          started_at=None, completed_at=None)
        bad["declared_step_count"] = 0
        bad["checked_at"] = "2026-12-24T20:41:00+08:00"
        r = job_check.check(bad)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("job_queue_over_warn", r["pending"])
        bad["checked_at"] = "2026-12-24T23:41:00+08:00"
        r = job_check.check(bad)
        self.assertIn("job_queue_over_alert", r["failures"])
        bad["job"]["runner_name"] = "r1"
        self.assertIn("queued_job_with_runner",
                      job_check.check(bad)["errors"])

    def test_running_job_active_step(self):
        bad = receipt()
        bad["job"].update(status="in_progress", conclusion=None,
                          completed_at=None)
        bad["job"]["steps"][1].update(status="in_progress",
                                      conclusion=None,
                                      completed_at=None)
        bad["job"]["steps"][2].update(status="queued", conclusion=None,
                                      started_at=None, completed_at=None)
        r = job_check.check(bad)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["errors"], [])
        bad["job"]["steps"][2].update(status="completed",
                                      conclusion="success")
        self.assertIn("completed_step_after_active_step",
                      job_check.check(bad)["errors"])

    def test_runner_labels_expected(self):
        bad = receipt()
        bad["job"]["runner_name"] = None
        bad["job"]["labels"] = ["self-hosted"]
        r = job_check.check(bad)
        self.assertIn("job_runner_missing", r["pending"])
        self.assertIn("job_labels_missing_expected", r["errors"])

    def test_timing_and_timeout(self):
        bad = receipt()
        bad["job"]["steps"][0]["started_at"] = \
            "2026-12-24T18:59:00+08:00"
        bad["job"]["timeout_minutes"] = 5
        r = job_check.check(bad)
        self.assertIn("step_before_job_start", r["errors"])
        self.assertIn("job_success_over_timeout", r["errors"])
        naive = receipt()
        naive["job"]["started_at"] = "2026-12-24T19:01:00"
        self.assertIn("job_started_at_naive_or_bad",
                      job_check.check(naive)["errors"])

    def test_steps_overlap(self):
        bad = receipt()
        bad["job"]["steps"][1]["started_at"] = \
            "2026-12-24T19:02:00+08:00"
        self.assertIn("steps_overlap_or_out_of_order",
                      job_check.check(bad)["errors"])

    def test_missing_job_pending_not_complete(self):
        r = job_check.check({"checked_at": "2026-12-24T19:41:00+08:00",
                             "price": None})
        self.assertEqual(r["verdict"], "pending")
        self.assertFalse(r["job_complete"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        dry = subprocess.run([sys.executable, str(here / "job_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "good.json"
            good.write_text(json.dumps(receipt()), encoding="utf-8")
            ok = subprocess.run(
                [sys.executable, str(here / "job_check.py"),
                 "--fixture", str(good)], capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0)
            bad = copy.deepcopy(receipt())
            bad["job"]["conclusion"] = "failure"
            badp = Path(td) / "bad.json"
            badp.write_text(json.dumps(bad), encoding="utf-8")
            no = subprocess.run(
                [sys.executable, str(here / "job_check.py"),
                 "--fixture", str(badp)], capture_output=True, text=True)
            self.assertEqual(no.returncode, 1)
            missing = subprocess.run(
                [sys.executable, str(here / "job_check.py"),
                 "--fixture", str(Path(td) / "no.json")],
                capture_output=True, text=True)
            self.assertEqual(missing.returncode, 2)


if __name__ == "__main__":
    unittest.main()
