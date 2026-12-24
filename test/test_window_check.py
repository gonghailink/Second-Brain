import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import window_check as wc

HERE = Path(__file__).resolve().parent


def good():
    return {
        "window_id": "2026-12-24T19:41+08:00",
        "scheduled_at": "2026-12-24T19:41:00+08:00",
        "executed_at": "2026-12-24T19:41:30+08:00",
        "executor": "chair", "chair_gate": True, "synthetic": False,
        "steps": [{"step": n, "status": "done",
                   "at": "2026-12-24T19:%02d:00+08:00" % (41 + n)}
                  for n in range(7)],
        "disposition_trace": False, "cancel_authorized": False,
    }


class WindowCheckTest(unittest.TestCase):
    def test_good_window_executed_not_green(self):
        out = wc.check(good())
        self.assertEqual(out["verdict"], "窗已执行")
        self.assertEqual(out["steps_done"], 7)
        self.assertFalse(out["ci_green"])

    def test_before_window_fails(self):
        r = good(); r["executed_at"] = "2026-12-24T19:00:00+08:00"
        self.assertEqual(wc.check(r)["verdict"], "不过")

    def test_network_without_gate_fails(self):
        r = good(); r["chair_gate"] = False
        out = wc.check(r)
        self.assertEqual(out["verdict"], "不过")
        self.assertTrue(any("chair_gate" in e for e in out["errors"]))

    def test_missing_step_pending(self):
        r = good(); r["steps"] = r["steps"][:-1]
        self.assertEqual(wc.check(r)["verdict"], "待补")

    def test_skipped_needs_reason(self):
        r = good(); r["steps"][3] = {"step": 3, "status": "skipped"}
        self.assertEqual(wc.check(r)["verdict"], "不过")
        r["steps"][3]["reason"] = "809 已清"
        self.assertEqual(wc.check(r)["verdict"], "待补")

    def test_out_of_order_and_duplicate_fail(self):
        r = good(); r["steps"][1], r["steps"][2] = r["steps"][2], r["steps"][1]
        self.assertEqual(wc.check(r)["verdict"], "不过")
        r = good(); r["steps"].append(dict(r["steps"][0]))
        self.assertEqual(wc.check(r)["verdict"], "不过")

    def test_disposition_without_order_fails(self):
        r = good(); r["disposition_trace"] = True
        self.assertEqual(wc.check(r)["verdict"], "不过")

    def test_synthetic_and_credential_rejected(self):
        r = good(); r["synthetic"] = True
        self.assertEqual(wc.check(r)["verdict"], "synthetic_not_counted")
        r = good(); r["token"] = "x"
        self.assertEqual(wc.check(r)["verdict"], "invalid")

    def test_naive_time_pending_not_guessed(self):
        r = good(); r["scheduled_at"] = "2026-12-24T19:41:00"
        self.assertEqual(wc.check(r)["verdict"], "待补")

    def test_cli_dry_run_and_fixture(self):
        dry = subprocess.run([sys.executable, str(HERE / "window_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "r.json"; p.write_text(json.dumps(good()))
            ok = subprocess.run([sys.executable,
                                 str(HERE / "window_check.py"),
                                 "--fixture", str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            bad = subprocess.run([sys.executable,
                                  str(HERE / "window_check.py"),
                                  "--fixture", str(Path(d) / "no.json")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
