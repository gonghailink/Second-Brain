import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from run_check import check

SHA = "a" * 40


def good():
    return {
        "checked_at": "2026-12-24T19:30:00+08:00",
        "workflow": "ci.yml",
        "run": {"id": 123, "run_number": 45, "run_attempt": 1,
                "name": "CI", "path": ".github/workflows/ci.yml",
                "event": "push", "head_branch": "main", "head_sha": SHA,
                "status": "completed", "conclusion": "success",
                "created_at": "2026-12-24T19:00:00+08:00",
                "run_started_at": "2026-12-24T19:02:00+08:00",
                "updated_at": "2026-12-24T19:12:00+08:00",
                "html_url": "https://example.invalid/actions/runs/123",
                "jobs_url": "https://example.invalid/actions/runs/123/jobs",
                "head_commit": {"id": SHA,
                                "timestamp": "2026-12-24T18:59:00+08:00",
                                "message": "feat: x"}},
        "jobs": [{"id": 1, "run_id": 123, "run_attempt": 1,
                  "status": "completed", "conclusion": "success"},
                 {"id": 2, "run_id": 123, "run_attempt": 1,
                  "status": "completed", "conclusion": "skipped"}],
        "declared_status": "completed", "declared_conclusion": "success",
        "declared_job_count": 2, "declared_failed_jobs": 0,
        "declared_duration_seconds": 600,
        "synthetic": False, "price": None,
    }


class RunCheckTest(unittest.TestCase):
    def test_good_run_complete_never_green(self):
        r = check(good())
        self.assertEqual(r["verdict"], "complete")
        self.assertTrue(r["run_complete"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["queue_minutes"], 2)
        self.assertEqual(r["duration_seconds"], 600)

    def test_identity_branch_sha_event_path(self):
        d = good()
        d["run"].update(head_branch="dev", head_sha="A" * 40,
                        event="pushh", path=".github/workflows/x.yml",
                        run_number=0)
        errors = check(d)["errors"]
        for e in ("run_head_branch_mismatch", "run_head_sha_bad",
                  "run_event_bad", "run_path_not_ci_yml",
                  "run_number_bad"):
            self.assertIn(e, errors)
        d = good()
        d["expected_branch"] = "dev"
        self.assertIn("run_head_branch_mismatch", check(d)["errors"])

    def test_status_conclusion_consistency(self):
        d = good()
        d["run"].update(status="in_progress")
        self.assertIn("run_active_with_conclusion", check(d)["errors"])
        d = good()
        d["run"].update(conclusion=None)
        self.assertIn("run_completed_bad_conclusion", check(d)["errors"])
        d = good()
        d["run"].update(status="done")
        self.assertIn("run_bad_status", check(d)["errors"])

    def test_success_run_hides_failed_or_cancelled_job(self):
        d = good()
        d["jobs"][0]["conclusion"] = "failure"
        d["declared_failed_jobs"] = 1
        self.assertIn("success_run_with_failed_job", check(d)["errors"])
        d = good()
        d["jobs"][0]["conclusion"] = "cancelled"
        self.assertIn("success_run_with_cancelled_job", check(d)["errors"])

    def test_failed_run_needs_failed_job(self):
        d = good()
        d["run"]["conclusion"] = "failure"
        d["declared_conclusion"] = "failure"
        r = check(d)
        self.assertIn("failed_run_without_failed_job", r["errors"])
        d["jobs"][0]["conclusion"] = "timed_out"
        d["declared_failed_jobs"] = 1
        r = check(d)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("run_not_success", r["failures"])
        self.assertFalse(r["ci_green"])

    def test_active_job_in_completed_run_and_dup_ids(self):
        d = good()
        d["jobs"][0].update(status="in_progress", conclusion=None)
        self.assertIn("active_job_in_completed_run", check(d)["errors"])
        d = good()
        d["jobs"][1]["id"] = 1
        self.assertIn("job_ids_bad_or_duplicate", check(d)["errors"])
        d = good()
        d["jobs"][0]["run_id"] = 999
        d["jobs"][0]["run_attempt"] = 2
        errors = check(d)["errors"]
        self.assertIn("job_run_id_mismatch", errors)
        self.assertIn("job_attempt_mismatch", errors)

    def test_timing_monotonic_and_naive(self):
        d = good()
        d["run"]["run_started_at"] = "2026-12-24T18:59:00+08:00"
        d["declared_duration_seconds"] = 780
        self.assertIn("run_started_before_created", check(d)["errors"])
        d = good()
        d["run"]["updated_at"] = "2026-12-24T19:31:00+08:00"
        d["declared_duration_seconds"] = 1740
        self.assertIn("run_updated_after_checked", check(d)["errors"])
        d = good()
        d["run"]["created_at"] = "2026-12-24T19:00:00"
        self.assertIn("run_created_at_naive_or_bad", check(d)["errors"])

    def test_queued_warn_alert_and_unsettled(self):
        d = good()
        d["run"].update(status="queued", conclusion=None,
                        run_started_at=None,
                        updated_at="2026-12-24T19:00:00+08:00")
        d["jobs"] = []
        d.update(declared_status="queued", declared_conclusion=None,
                 declared_job_count=0, declared_duration_seconds=None)
        del d["declared_duration_seconds"]
        d["checked_at"] = "2026-12-24T20:30:00+08:00"
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("run_queue_over_warn", r["pending"])
        d["checked_at"] = "2026-12-24T22:30:00+08:00"
        r = check(d)
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("run_queue_over_alert", r["failures"])

    def test_missing_jobs_summary_is_pending_not_complete(self):
        d = good()
        del d["jobs"]
        del d["declared_job_count"], d["declared_failed_jobs"]
        r = check(d)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("run_jobs_summary_missing", r["pending"])
        self.assertFalse(r["run_complete"])

    def test_head_commit_and_urls(self):
        d = good()
        d["run"]["head_commit"]["id"] = "b" * 40
        d["run"]["head_commit"]["timestamp"] = \
            "2026-12-24T19:01:00+08:00"
        d["run"]["html_url"] = "https://example.invalid/actions/runs/999"
        d["run"]["jobs_url"] = "https://example.invalid/actions/runs/999/jobs"
        errors = check(d)["errors"]
        for e in ("head_commit_id_mismatch",
                  "head_commit_after_run_created",
                  "run_html_url_mismatch", "run_jobs_url_mismatch"):
            self.assertIn(e, errors)

    def test_declared_mismatch(self):
        d = good()
        d.update(declared_status="queued", declared_conclusion="failure",
                 declared_job_count=3, declared_failed_jobs=1,
                 declared_duration_seconds=999)
        errors = check(d)["errors"]
        for e in ("declared_status_mismatch",
                  "declared_conclusion_mismatch",
                  "declared_job_count_mismatch",
                  "declared_failed_jobs_mismatch",
                  "declared_duration_mismatch"):
            self.assertIn(e, errors)

    def test_cancelled_run_not_success(self):
        d = good()
        d["run"]["conclusion"] = "cancelled"
        d["declared_conclusion"] = "cancelled"
        d["jobs"][0]["conclusion"] = "cancelled"
        r = check(d)
        self.assertEqual(r["verdict"], "fail")
        self.assertFalse(r["cancel_authorized"])

    def test_synthetic_credential_price_rejected(self):
        d = good()
        d["synthetic"] = True
        self.assertEqual(check(d)["verdict"], "synthetic_not_counted")
        d = good()
        d["run"]["token"] = "x"
        r = check(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))
        d = good()
        d["price"] = 1
        self.assertIn("price_must_be_null", check(d)["errors"])
        d = good()
        d["cancel_authorized"] = True
        self.assertIn("cancel_authorization_out_of_scope",
                      check(d)["errors"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run([sys.executable, str(here / "run_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 0)
        self.assertIn("dry-run-no-network", out.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "r.json"
            p.write_text(json.dumps(good()))
            out = subprocess.run(
                [sys.executable, str(here / "run_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 0)
            bad = copy.deepcopy(good())
            bad["run"]["conclusion"] = "failure"
            bad["declared_conclusion"] = "failure"
            bad["jobs"][0]["conclusion"] = "failure"
            bad["declared_failed_jobs"] = 1
            p.write_text(json.dumps(bad))
            out = subprocess.run(
                [sys.executable, str(here / "run_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 1)
            p.write_text("{nope")
            out = subprocess.run(
                [sys.executable, str(here / "run_check.py"),
                 "--fixture", str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
