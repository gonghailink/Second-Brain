#!/usr/bin/env python3
import datetime
import os
import unittest

import trial_rate_1800 as tr

CST = tr.CST


class TrialRate1800Test(unittest.TestCase):
    def test_reference_lines_9min(self):
        r = tr.reference_lines(9)
        self.assertAlmostEqual(r["units_at_5line_pace"], 34.0, places=1)
        self.assertAlmostEqual(r["units_at_7line_linear"], 47.5, places=1)

    def test_unit_windows_synthetic(self):
        root = tr.ROOT
        start = tr.TRIAL_START.timestamp()
        files = [
            (start + 60, 100, os.path.join(root, "batch900/eco-service1/a.py")),
            (start + 120, 200, os.path.join(root, "batch900/eco-service1/b.py")),
            (start - 60, 300, os.path.join(root, "batch899/pricing1/a.py")),
        ]
        u = tr.unit_windows(files, start + 540)
        self.assertEqual(u["trial_7_units"]["units"], 1)
        self.assertEqual(u["trial_7_units"]["files"], 2)
        self.assertEqual(u["baseline_5_equal_units"]["units"], 1)

    def test_snapshot_caps_at_mid(self):
        after = datetime.datetime(2026, 12, 20, 18, 5, tzinfo=CST)
        s = tr.snapshot(now=after)
        self.assertTrue(s["is_final_1800"])
        self.assertEqual(s["elapsed_minutes"], 9.0)
        self.assertIn("18:00:00", s["window_end_cst"])

    def test_snapshot_before_mid_not_final(self):
        before = datetime.datetime(2026, 12, 20, 17, 57, tzinfo=CST)
        s = tr.snapshot(now=before)
        self.assertFalse(s["is_final_1800"])
        self.assertEqual(s["elapsed_minutes"], 6.0)
        self.assertIsNone(s["token"])
        self.assertIn("不退回5", s["fallback_ladder"])

    def test_md_has_verdict_pending(self):
        s = tr.snapshot(
            now=datetime.datetime(2026, 12, 20, 17, 57, tzinfo=CST))
        md = tr.to_md(s)
        self.assertIn("待补", md)
        self.assertIn("18:44", md)


if __name__ == "__main__":
    unittest.main()
