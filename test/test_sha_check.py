#!/usr/bin/env python3
"""sha_check 测试（图纸行:CI，只本地）。合成回执只验逻辑，不计真。"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import sha_check

SHA_A = "a" * 40
SHA_B = "b" * 40
SHA_C = "c" * 40
SHA_D = "d" * 40


def commit(sha, parents, when):
    return {"sha": sha, "parents": parents, "committed_at": when}


def run(rid, sha, status, conclusion, created, **kw):
    row = {"id": rid, "head_branch": "main", "head_sha": sha,
           "status": status, "conclusion": conclusion,
           "created_at": created}
    row.update(kw)
    return row


def good_commits():
    return [
        commit(SHA_C, [SHA_B], "2026-12-24T19:29:00+08:00"),
        commit(SHA_B, [SHA_A], "2026-12-24T19:19:00+08:00"),
        commit(SHA_A, [SHA_D], "2026-12-24T19:09:00+08:00"),
    ]


def good_runs():
    return [
        run(103, SHA_C, "completed", "success",
            "2026-12-24T19:30:00+08:00"),
        run(102, SHA_B, "completed", "cancelled",
            "2026-12-24T19:20:00+08:00"),
    ]


def receipt(commits=None, runs=None, **kw):
    base = {"checked_at": "2026-12-24T19:41:00+08:00",
            "workflow": "ci.yml",
            "commits": good_commits() if commits is None else commits,
            "runs": good_runs() if runs is None else runs,
            "synthetic": False, "price": None}
    base.update(kw)
    return base


class ShaCheckTest(unittest.TestCase):
    def test_tip_covered_middle_uncovered_verified_not_green(self):
        r = sha_check.check(receipt(
            head_sha=SHA_C, declared_covered_shas=[SHA_C],
            declared_uncovered_shas=[SHA_B, SHA_A],
            short_shas=[SHA_C[:7]]))
        self.assertEqual(r["verdict"], "verified")
        self.assertTrue(r["head_covered"])
        self.assertEqual(r["covered_shas"], [SHA_C])
        self.assertEqual(r["uncovered_shas"], [SHA_B, SHA_A])
        self.assertEqual(r["cancelled_only_shas"], [SHA_B])
        self.assertFalse(r["ci_green"])  # 对版过不判全绿
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_tip_no_run_fails(self):
        r = sha_check.check(receipt(runs=good_runs()[1:]))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("head_commit_no_ci_evidence", r["failures"])
        self.assertFalse(r["head_covered"])

    def test_tip_cancelled_only_fails(self):
        rows = [run(103, SHA_C, "completed", "cancelled",
                    "2026-12-24T19:30:00+08:00")]
        r = sha_check.check(receipt(runs=rows))
        self.assertEqual(r["verdict"], "fail")
        self.assertEqual(r["cancelled_only_shas"], [SHA_C])

    def test_tip_active_pending(self):
        rows = [run(103, SHA_C, "in_progress", None,
                    "2026-12-24T19:30:00+08:00")]
        r = sha_check.check(receipt(runs=rows))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["pending_shas"], [SHA_C])

    def test_failure_run_still_evidence_coverage(self):
        rows = [run(103, SHA_C, "completed", "failure",
                    "2026-12-24T19:30:00+08:00")]
        r = sha_check.check(receipt(runs=rows))
        self.assertEqual(r["verdict"], "verified")
        self.assertFalse(r["ci_green"])

    def test_off_chain_run_invalid_named(self):
        rows = good_runs() + [run(104, SHA_D, "completed", "success",
                                  "2026-12-24T19:31:00+08:00")]
        r = sha_check.check(receipt(runs=rows))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("run_sha_not_on_chain", r["errors"])
        self.assertEqual(r["off_chain_run_ids"], [104])

    def test_abbreviated_and_bad_sha_rejected(self):
        for sha, err in ((SHA_C[:7], "run_head_sha_abbreviated"),
                         ("C" * 40, "run_head_sha_bad"),
                         ("0" * 40, "run_head_sha_bad")):
            rows = [run(103, sha, "completed", "success",
                        "2026-12-24T19:30:00+08:00")]
            r = sha_check.check(receipt(runs=rows))
            self.assertEqual(r["verdict"], "invalid", sha)
            self.assertIn(err, r["errors"], sha)

    def test_first_parent_chain_broken(self):
        commits = good_commits()
        commits[0]["parents"] = [SHA_A]
        r = sha_check.check(receipt(commits=commits))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("first_parent_chain_broken", r["errors"])

    def test_head_sha_mismatch_and_duplicate_commit(self):
        r = sha_check.check(receipt(head_sha=SHA_B))
        self.assertIn("head_sha_mismatch_chain_tip", r["errors"])
        commits = good_commits() + [good_commits()[-1]]
        r = sha_check.check(receipt(commits=commits))
        self.assertIn("duplicate_commit_sha", r["errors"])

    def test_declared_coverage_drift_invalid(self):
        r = sha_check.check(receipt(declared_covered_shas=[SHA_C, SHA_B]))
        self.assertIn("declared_covered_shas_mismatch_derived",
                      r["errors"])
        r = sha_check.check(receipt(declared_uncovered_shas=[SHA_A]))
        self.assertIn("declared_uncovered_shas_mismatch_derived",
                      r["errors"])

    def test_same_sha_attempts(self):
        rows = good_runs() + [
            run(104, SHA_C, "completed", "failure",
                "2026-12-24T19:32:00+08:00", run_attempt=2)]
        r = sha_check.check(receipt(runs=rows))
        self.assertEqual(r["verdict"], "verified")
        rows = good_runs() + [
            run(104, SHA_C, "completed", "failure",
                "2026-12-24T19:32:00+08:00", run_attempt=1)]
        r = sha_check.check(receipt(runs=rows))
        self.assertIn("duplicate_sha_attempt", r["errors"])

    def test_short_sha_ambiguous_and_missing(self):
        twin = SHA_C[:7] + "e" * 33
        commits = [commit(SHA_C, [twin], "2026-12-24T19:29:00+08:00"),
                   commit(twin, [SHA_A], "2026-12-24T19:19:00+08:00"),
                   commit(SHA_A, [SHA_D], "2026-12-24T19:09:00+08:00")]
        r = sha_check.check(receipt(commits=commits,
                                    short_shas=[SHA_C[:7]]))
        self.assertIn("short_sha_ambiguous", r["errors"])
        self.assertEqual(r["ambiguous_prefixes"], [SHA_C[:7]])
        r = sha_check.check(receipt(short_shas=["f" * 7]))
        self.assertIn("short_sha_not_on_chain", r["errors"])

    def test_synthetic_credential_price_rejected(self):
        r = sha_check.check(receipt(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        bad = receipt()
        bad["runs"][0]["token"] = "should-not-echo"
        r = sha_check.check(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        r = sha_check.check(receipt(price=1))
        self.assertIn("price_must_be_null", r["errors"])

    def test_missing_inputs_pending_not_guessed(self):
        r = sha_check.check({"checked_at": "2026-12-24T19:41:00+08:00",
                             "price": None})
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("commits_missing_or_empty", r["pending"])
        self.assertIn("runs_missing", r["pending"])

    def test_cli_exit_codes_and_dry_run(self):
        here = Path(__file__).parent
        out = subprocess.run([sys.executable, str(here / "sha_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 0)
        self.assertIn("dry-run-no-network", out.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            good = Path(tmp) / "good.json"
            good.write_text(json.dumps(receipt()), encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "sha_check.py"),
                 "--fixture", str(good)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertEqual(json.loads(out.stdout)["verdict"], "verified")
            bad = Path(tmp) / "bad.json"
            bad.write_text("{nope", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "sha_check.py"),
                 "--fixture", str(bad)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
