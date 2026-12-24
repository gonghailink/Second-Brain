import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import chain_check

SHA = "a" * 40


def job(jid, name, needs=(), conclusion="success", start="19:00",
        done="19:05", **kw):
    row = {"id": jid, "name": name, "needs": list(needs),
           "status": "completed", "conclusion": conclusion,
           "started_at": "2026-12-24T%s:00+08:00" % start,
           "completed_at": "2026-12-24T%s:00+08:00" % done}
    row.update(kw)
    return row


def receipt(**kw):
    base = {"checked_at": "2026-12-24T19:41:00+08:00",
            "workflow": "ci.yml", "price": None,
            "run": {"id": 7, "head_branch": "main", "head_sha": SHA,
                    "status": "completed", "conclusion": "success"},
            "required_jobs": ["build", "test"],
            "declared_chain": ["build", "test", "package"],
            "jobs": [job(1, "build"),
                     job(2, "test", ["build"], start="19:05",
                         done="19:10"),
                     job(3, "package", ["test"], start="19:10",
                         done="19:12")]}
    base.update(kw)
    return base


class ChainCheckTest(unittest.TestCase):
    def test_complete_chain(self):
        r = chain_check.check(receipt())
        self.assertEqual(r["verdict"], "complete")
        self.assertTrue(r["chain_complete"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["topo_order"], ["build", "test", "package"])
        self.assertEqual(r["roots"], ["build"])
        self.assertEqual(r["leaves"], ["package"])
        self.assertEqual(r["max_depth"], 3)

    def test_synthetic_and_credential_and_price(self):
        self.assertEqual(chain_check.check(
            receipt(synthetic=True))["verdict"], "synthetic_not_counted")
        bad = receipt()
        bad["jobs"][0]["token"] = "x"
        r = chain_check.check(bad)
        self.assertEqual(r["errors"], ["credential_field_rejected"])
        self.assertNotIn("x", json.dumps(r))
        self.assertEqual(chain_check.check(
            receipt(price=1))["verdict"], "invalid")

    def test_cycle_and_unknown_and_self_needs(self):
        rows = [job(1, "a", ["b"]), job(2, "b", ["a"])]
        r = chain_check.check(receipt(jobs=rows, required_jobs=[],
                                      declared_chain=None))
        self.assertIn("needs_cycle_detected", r["errors"])
        self.assertEqual(r["cyclic_jobs"], ["a", "b"])
        rows = [job(1, "a", ["ghost"]), job(2, "b", ["b"])]
        r = chain_check.check(receipt(jobs=rows, required_jobs=[],
                                      declared_chain=None))
        self.assertIn("job_needs_unknown", r["errors"])
        self.assertIn("job_needs_self", r["errors"])

    def test_declared_chain_must_be_topological_exact(self):
        r = chain_check.check(receipt(
            declared_chain=["test", "build", "package"]))
        self.assertIn("declared_chain_not_topological", r["errors"])
        r = chain_check.check(receipt(declared_chain=["build", "test"]))
        self.assertIn("declared_chain_not_exact_job_set", r["errors"])

    def test_failure_propagation_and_if_always(self):
        rows = [job(1, "build", conclusion="failure"),
                job(2, "test", ["build"], start="19:05", done="19:10")]
        rec = receipt(jobs=rows, declared_chain=["build", "test"],
                      required_jobs=["build", "test"])
        rec["run"]["conclusion"] = "failure"
        r = chain_check.check(rec)
        self.assertIn("downstream_ran_despite_upstream_not_success",
                      r["errors"])
        rows[1]["if_always"] = True
        r = chain_check.check(rec)
        self.assertNotIn("downstream_ran_despite_upstream_not_success",
                         r["errors"])
        self.assertEqual(r["verdict"], "fail")  # build failed

    def test_skipped_downstream_not_success(self):
        rows = [job(1, "build", conclusion="failure"),
                job(2, "test", ["build"], conclusion="skipped",
                    start="19:05", done="19:05")]
        rec = receipt(jobs=rows, declared_chain=["build", "test"])
        rec["run"]["conclusion"] = "failure"
        r = chain_check.check(rec)
        self.assertEqual(r["verdict"], "fail")
        self.assertEqual(r["skipped_jobs"], ["test"])
        self.assertEqual(r["required_not_success"], ["build", "test"])
        self.assertFalse(r["chain_complete"])

    def test_required_missing_pending_not_complete(self):
        r = chain_check.check(receipt(
            required_jobs=["build", "test", "deploy"]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["required_missing"], ["deploy"])

    def test_started_before_need_completed(self):
        rows = [job(1, "build", done="19:10"),
                job(2, "test", ["build"], start="19:05", done="19:12")]
        r = chain_check.check(receipt(
            jobs=rows, declared_chain=["build", "test"]))
        self.assertIn("job_started_before_need_completed", r["errors"])

    def test_run_conclusion_cross_check(self):
        rows = [job(1, "build", conclusion="failure")]
        r = chain_check.check(receipt(
            jobs=rows, declared_chain=["build"],
            required_jobs=["build"]))
        self.assertIn("run_success_but_job_not_success", r["errors"])
        rec = receipt()
        rec["run"]["conclusion"] = "failure"
        r = chain_check.check(rec)
        self.assertIn("run_failed_without_failed_job", r["errors"])

    def test_active_job_pending_and_run_completed_conflict(self):
        rows = [job(1, "build"),
                job(2, "test", ["build"], conclusion=None,
                    status="in_progress", start="19:05", done="19:10")]
        rows[1].pop("completed_at")
        rec = receipt(jobs=rows, declared_chain=["build", "test"])
        rec["run"].update(status="in_progress", conclusion=None)
        r = chain_check.check(rec)
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["active_jobs"], ["test"])
        rec["run"].update(status="completed", conclusion="success")
        r = chain_check.check(rec)
        self.assertIn("run_completed_but_job_active", r["errors"])

    def test_duplicates_and_bad_status_and_naive_time(self):
        rows = [job(1, "build"), job(1, "build")]
        r = chain_check.check(receipt(jobs=rows, required_jobs=[],
                                      declared_chain=None))
        self.assertIn("duplicate_job_name", r["errors"])
        self.assertIn("duplicate_job_id", r["errors"])
        rows = [job(1, "build", status="weird")]
        rows[0]["started_at"] = "2026-12-24T19:00:00"
        r = chain_check.check(receipt(jobs=rows, required_jobs=[],
                                      declared_chain=None))
        self.assertIn("job_status_bad", r["errors"])
        self.assertIn("job_started_at_naive", r["pending"])

    def test_missing_jobs_pending(self):
        r = chain_check.check(receipt(jobs=[]))
        self.assertEqual(r["verdict"], "pending")
        self.assertFalse(r["chain_complete"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        dry = subprocess.run([sys.executable, str(here / "chain_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            good = Path(tmp) / "good.json"
            good.write_text(json.dumps(receipt()))
            bad = Path(tmp) / "bad.json"
            bad.write_text("{nope")
            ok = subprocess.run(
                [sys.executable, str(here / "chain_check.py"),
                 "--fixture", str(good)], capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            self.assertEqual(json.loads(ok.stdout)["verdict"], "complete")
            no = subprocess.run(
                [sys.executable, str(here / "chain_check.py"),
                 "--fixture", str(bad)], capture_output=True, text=True)
            self.assertEqual(no.returncode, 2)


if __name__ == "__main__":
    unittest.main()
