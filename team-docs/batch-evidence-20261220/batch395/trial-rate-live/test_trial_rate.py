import datetime
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import trial_rate as tr

CST = tr.CST
START = tr.TRIAL_START.timestamp()


def fake_files():
    # baseline 30min: 10 files; trial first 10min: 21 files
    files = []
    for i in range(10):
        files.append((START - 1800 + i * 60, 100, f"/x/batch1/a{i}.py"))
    for i in range(21):
        ext = ".py" if i < 14 else ".md"
        files.append((START + i * 20, 200, f"/x/batch2/b{i}{ext}"))
    files.append((START - 99999, 999, "/x/batch0/old.py"))
    return files


class TrialRateTest(unittest.TestCase):
    def test_window_counts_and_rate(self):
        s = tr.window_stats(fake_files(), START, START + 600, lines=7)
        self.assertEqual(s["files"], 21)
        self.assertEqual(s["bytes"], 4200)
        self.assertEqual(s["files_per_hour"], 126.0)
        self.assertEqual(s["files_per_hour_per_line"], 18.0)

    def test_first_class_ratio(self):
        s = tr.window_stats(fake_files(), START, START + 600, lines=7)
        self.assertEqual(s["first_class_files"], 14)
        self.assertAlmostEqual(s["first_class_ratio"], 0.667, places=3)

    def test_baseline_window_excludes_trial(self):
        s = tr.window_stats(fake_files(), START - 1800, START, lines=5)
        self.assertEqual(s["files"], 10)
        self.assertEqual(s["files_per_hour"], 20.0)

    def test_compare_ratios(self):
        t = tr.window_stats(fake_files(), START, START + 600, lines=7)
        b = tr.window_stats(fake_files(), START - 1800, START, lines=5)
        c = tr.compare(t, b)
        self.assertEqual(c["files_per_hour_ratio_7v5"], 6.3)
        self.assertIn("discount", c["note"])

    def test_snapshot_shape_and_honesty(self):
        now = tr.TRIAL_START + datetime.timedelta(minutes=10)
        s = tr.snapshot(now=now, files=fake_files())
        self.assertEqual(s["elapsed_minutes"], 10.0)
        self.assertEqual(s["remaining_minutes"], 43.0)
        self.assertIsNone(s["token"])
        self.assertIn("不退回5", s["fallback_ladder"])
        self.assertIn("禁线性外推", s["quota_note"])
        self.assertIn("18:44", s["verdict"])

    def test_empty_window_no_crash(self):
        s = tr.window_stats([], START, START + 60, lines=7)
        self.assertEqual(s["files"], 0)
        self.assertIsNone(s["first_class_ratio"])

    def test_md_renders_key_numbers(self):
        now = tr.TRIAL_START + datetime.timedelta(minutes=10)
        md = tr.to_md(tr.snapshot(now=now, files=fake_files()))
        self.assertIn("7线程试行窗", md)
        self.assertIn("退6+1", md)

    def test_scan_excludes_pycache(self):
        files = tr.scan_batch_files()
        self.assertTrue(files)
        self.assertFalse(any("__pycache__" in p or p.endswith(".pyc")
                             for _, _, p in files))


if __name__ == "__main__":
    unittest.main(verbosity=2)
