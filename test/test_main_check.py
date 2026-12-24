#!/usr/bin/env python3
"""main_check 测试（图纸行:CI，只本地）。合成回执只验逻辑，不计真。"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import main_check

SHA_A = "a" * 40
SHA_B = "b" * 40
SHA_C = "c" * 40


def run(rid, sha, status, conclusion, created, **kw):
    row = {"id": rid, "head_branch": "main", "head_sha": sha,
           "status": status, "conclusion": conclusion, "event": "push",
           "created_at": created}
    row.update(kw)
    return row


def receipt(rows, **kw):
    base = {"checked_at": "2026-12-24T19:41:00+08:00",
            "workflow": "ci.yml", "main_runs": rows,
            "synthetic": False, "price": None}
    base.update(kw)
    return base


def good_rows():
    return [
        run(103, SHA_C, "completed", "success",
            "2026-12-24T19:30:00+08:00",
            updated_at="2026-12-24T19:38:00+08:00"),
        run(102, SHA_B, "completed", "cancelled",
            "2026-12-24T19:20:00+08:00"),
        run(101, SHA_A, "completed", "cancelled",
            "2026-12-24T19:10:00+08:00"),
    ]


class MainCheckTest(unittest.TestCase):
    def test_latest_success_identified_not_green(self):
        r = main_check.check(receipt(
            good_rows(), latest_main_id=103, expected_head_sha=SHA_C,
            candidate_ids=[101, 102], keep_latest_main=103,
            window_total=3))
        self.assertEqual(r["verdict"], "identified")
        self.assertEqual(r["latest_main_id"], 103)
        self.assertTrue(r["latest_protected"])
        self.assertFalse(r["ci_green"])  # 单轮 success 不判全绿
        self.assertFalse(r["cancel_authorized"])
        self.assertEqual(r["older_cancelled_count"], 2)
        self.assertEqual(r["latest_age_minutes"], 11)
        self.assertIsNone(r["price"])

    def test_latest_failure_identified_needs_red_step(self):
        rows = good_rows()
        rows[0]["conclusion"] = "failure"
        r = main_check.check(receipt(rows))
        self.assertEqual(r["verdict"], "identified")
        self.assertTrue(r["needs_red_step"])
        self.assertFalse(r["ci_green"])

    def test_latest_cancelled_fails(self):
        rows = good_rows()
        rows[0]["conclusion"] = "cancelled"
        r = main_check.check(receipt(rows))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("latest_main_cancelled_no_newer", r["failures"])
        self.assertFalse(r["latest_protected"])

    def test_latest_commit_without_run_fails(self):
        r = main_check.check(receipt(good_rows(),
                                     expected_head_sha=SHA_A))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("latest_commit_no_ci_run", r["failures"])

    def test_latest_active_pending_and_stale(self):
        rows = [run(103, SHA_C, "queued", None,
                    "2026-12-24T15:00:00+08:00"),
                run(102, SHA_B, "completed", "cancelled",
                    "2026-12-24T14:50:00+08:00"),
                run(101, SHA_A, "completed", "cancelled",
                    "2026-12-24T14:40:00+08:00")]
        r = main_check.check(receipt(rows))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("latest_main_unsettled", r["pending"])
        self.assertIn("latest_main_active_over_180_minutes", r["pending"])
        self.assertTrue(r["latest_protected"])

    def test_multiple_active_main_fails(self):
        rows = [run(104, SHA_C, "in_progress", None,
                    "2026-12-24T19:35:00+08:00"),
                run(103, SHA_B, "queued", None,
                    "2026-12-24T19:30:00+08:00")]
        r = main_check.check(receipt(rows))
        self.assertEqual(r["verdict"], "fail")
        self.assertIn("multiple_active_main_runs", r["failures"])
        self.assertEqual(r["active_ids"], [103, 104])

    def test_declared_id_and_keep_mismatch_invalid(self):
        r = main_check.check(receipt(good_rows(), latest_main_id=102))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("latest_main_id_mismatch_derived", r["errors"])
        r = main_check.check(receipt(good_rows(), keep_latest_main=[102]))
        self.assertIn("keep_latest_main_mismatch_derived", r["errors"])
        self.assertFalse(r["latest_protected"])

    def test_latest_in_candidates_invalid(self):
        r = main_check.check(receipt(good_rows(),
                                     candidate_ids=[101, 103]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("latest_main_in_candidates", r["errors"])
        self.assertFalse(r["latest_protected"])

    def test_derivation_not_first_element_and_order_checked(self):
        rows = list(reversed(good_rows()))  # 旧->新，顺序不对版
        r = main_check.check(receipt(rows))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("rows_not_newest_first", r["errors"])
        self.assertEqual(r["latest_main_id"], 103)  # 仍按时刻派生

    def test_status_conclusion_consistency(self):
        rows = good_rows()
        rows[0]["conclusion"] = None  # completed 无 conclusion
        r = main_check.check(receipt(rows))
        self.assertIn("completed_conclusion_bad", r["errors"])
        rows = [run(103, SHA_C, "queued", "success",
                    "2026-12-24T19:30:00+08:00")]
        r = main_check.check(receipt(rows))
        self.assertIn("active_run_with_conclusion", r["errors"])

    def test_bad_rows_pending_and_invalid(self):
        r = main_check.check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("main_runs_missing_or_empty", r["pending"])
        rows = good_rows()
        rows[1]["head_branch"] = "v1.0"
        rows[2]["head_sha"] = "XYZ"
        r = main_check.check(receipt(rows))
        self.assertIn("non_main_in_window", r["errors"])
        self.assertIn("head_sha_bad", r["errors"])
        rows = good_rows()
        del rows[0]["head_sha"]
        rows[0]["created_at"] = "2026-12-24T19:30:00"  # 无时区
        r = main_check.check(receipt(rows))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("head_sha_missing", r["pending"])
        self.assertIn("latest_not_derivable_without_times", r["pending"])

    def test_synthetic_credential_price_rejected(self):
        r = main_check.check(receipt(good_rows(), synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        bad = receipt(good_rows())
        bad["main_runs"][0]["token"] = "should-not-echo"
        r = main_check.check(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        r = main_check.check(receipt(good_rows(), price=10))
        self.assertIn("price_must_be_null", r["errors"])

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        dry = subprocess.run([sys.executable, str(here / "main_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            good = Path(td) / "good.json"
            good.write_text(json.dumps(receipt(good_rows())))
            ok = subprocess.run(
                [sys.executable, str(here / "main_check.py"),
                 "--fixture", str(good)], capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stderr)
            self.assertIn('"verdict": "identified"', ok.stdout)
            bad = Path(td) / "bad.json"
            bad.write_text("{not json")
            no = subprocess.run(
                [sys.executable, str(here / "main_check.py"),
                 "--fixture", str(bad)], capture_output=True, text=True)
            self.assertEqual(no.returncode, 2)
            empty = Path(td) / "empty.json"
            empty.write_text(json.dumps(receipt([])))
            pend = subprocess.run(
                [sys.executable, str(here / "main_check.py"),
                 "--fixture", str(empty)], capture_output=True, text=True)
            self.assertEqual(pend.returncode, 1)


if __name__ == "__main__":
    unittest.main()
