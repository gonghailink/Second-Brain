#!/usr/bin/env python3
"""ledger_check 测试：三账分开判、缺账待补、全绿声称无回执不过。"""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import ledger_check as lc

GOOD = {
    "window": "2026-12-24T16:23:00+08:00",
    "patrol": {"verdict": "pass", "fetched_at": "2026-12-24T16:24:00+08:00"},
    "concurrency": {"verdict": "疗效成立",
                    "fetched_at": "2026-12-24T16:26:00+08:00"},
    "red_step": {"verdict": "命中", "hit": "T3",
                 "fetched_at": "2026-12-24T16:28:00+08:00"},
    "claim_ci_green": False, "disposition_trace": False,
}


def bundle(**kw):
    b = copy.deepcopy(GOOD)
    b.update(kw)
    return b


class LedgerCheckTest(unittest.TestCase):
    def test_all_pass_but_never_ci_green(self):
        out = lc.check(bundle())
        self.assertEqual(out["verdict"], "三账齐过")
        self.assertIs(out["ci_green"], False)
        self.assertIsNone(out["price"])

    def test_missing_ledger_pending_not_fail(self):
        b = bundle()
        del b["patrol"]
        out = lc.check(b)
        self.assertEqual(out["verdict"], "待补")
        self.assertEqual(out["ledgers"]["concurrency"], "pass")

    def test_one_fail_does_not_drag_others(self):
        out = lc.check(bundle(concurrency={
            "verdict": "未达预期", "fetched_at": "2026-12-24T16:26:00+08:00"}))
        self.assertEqual(out["verdict"], "有账不过")
        self.assertEqual(out["ledgers"]["patrol"], "pass")
        self.assertEqual(out["ledgers"]["red_step"], "pass")

    def test_red_step_has_no_fail_only_pending(self):
        out = lc.check(bundle(red_step={
            "verdict": "待补", "blocker": "无 failure 轮",
            "fetched_at": "2026-12-24T16:28:00+08:00"}))
        self.assertEqual(out["verdict"], "待补")
        self.assertEqual(out["ledgers"]["red_step"], "pending")

    def test_red_hit_must_be_single_T_row(self):
        for hit in (None, "T9", "T1,T2", 3):
            out = lc.check(bundle(red_step={
                "verdict": "命中", "hit": hit,
                "fetched_at": "2026-12-24T16:28:00+08:00"}))
            self.assertEqual(out["verdict"], "有账不过", hit)

    def test_unknown_verdict_invalid(self):
        out = lc.check(bundle(patrol={
            "verdict": "大概过", "fetched_at": "2026-12-24T16:24:00+08:00"}))
        self.assertEqual(out["verdict"], "有账不过")
        self.assertIn("patrol:unknown_verdict", out["errors"])

    def test_ci_green_claim_needs_whole_run_receipt(self):
        out = lc.check(bundle(claim_ci_green=True))
        self.assertEqual(out["verdict"], "有账不过")
        ok = lc.check(bundle(claim_ci_green=True, whole_run_green=True,
                             whole_run_id=123))
        self.assertEqual(ok["verdict"], "三账齐过")
        self.assertIs(ok["ci_green"], False)  # 本件仍不判全绿

    def test_not_same_window(self):
        out = lc.check(bundle(red_step={
            "verdict": "命中", "hit": "T1",
            "fetched_at": "2026-12-24T19:41:00+08:00"}))
        self.assertEqual(out["verdict"], "有账不过")
        self.assertTrue(any(e.startswith("not_same_window")
                            for e in out["errors"]))

    def test_disposition_and_credential_rejected(self):
        self.assertEqual(lc.check(bundle(disposition_trace=True))["verdict"],
                         "有账不过")
        out = lc.check(bundle(api_key="x"))
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(out["errors"]))

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        dry = subprocess.run([sys.executable, str(here / "ledger_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        with tempfile.TemporaryDirectory() as td:
            f = Path(td) / "b.json"
            f.write_text(json.dumps(GOOD), encoding="utf-8")
            ok = subprocess.run(
                [sys.executable, str(here / "ledger_check.py"),
                 "--fixture", str(f)], capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stderr)
            f.write_text("{bad", encoding="utf-8")
            bad = subprocess.run(
                [sys.executable, str(here / "ledger_check.py"),
                 "--fixture", str(f)], capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
