#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from alarm_check import check, level_for  # noqa: E402

GOOD = {
    "fetched_at": "2026-12-24T19:41:00+08:00", "queued_total": 3,
    "truncated": False, "warn_minutes": 60, "alert_minutes": 180,
    "exit_code": 0,
    "rows": [
        {"id": 1, "branch": "main", "sha": "abc", "minutes": 60, "level": "ok"},
        {"id": 2, "branch": "main", "sha": "def", "minutes": 61, "level": "WARN"},
        {"id": 3, "branch": "main", "sha": "ghi", "minutes": 181, "level": "ALERT"},
    ],
    "annotations": [
        "::warning title=CI queued::run 2 (main def) queued 61m",
        "::error title=CI queued too long::run 3 (main ghi) queued 181m cancel 须主席令",
    ],
    "alert_days_consecutive": 1, "disposition_trace": False,
    "cancel_authorized": False, "synthetic": False,
}


class AlarmCheckTest(unittest.TestCase):
    def test_good_pass_boundary_levels(self):
        r = check(copy.deepcopy(GOOD))
        self.assertEqual(r["verdict"], "pass")
        self.assertEqual(r["counts"], {"ok": 1, "WARN": 1, "ALERT": 1})
        self.assertFalse(r["ci_green"])
        self.assertEqual([level_for(m) for m in (60, 61, 180, 181)],
                         ["ok", "WARN", "WARN", "ALERT"])

    def test_threshold_and_exit_drift(self):
        for key, val in (("warn_minutes", 30), ("alert_minutes", 90),
                         ("exit_code", 1)):
            bad = copy.deepcopy(GOOD); bad[key] = val
            self.assertEqual(check(bad)["verdict"], "invalid", key)

    def test_level_mismatch_and_duplicate(self):
        bad = copy.deepcopy(GOOD); bad["rows"][1]["level"] = "ok"
        self.assertIn("level_mismatch_2", check(bad)["errors"])
        bad = copy.deepcopy(GOOD); bad["rows"][1]["id"] = 1
        self.assertEqual(check(bad)["verdict"], "invalid")

    def test_annotation_mismatch_and_wording(self):
        bad = copy.deepcopy(GOOD); bad["annotations"] = bad["annotations"][:1]
        self.assertIn("alert_annotations_mismatch", check(bad)["errors"])
        bad = copy.deepcopy(GOOD)
        bad["annotations"][1] = ("::error title=CI queued too long::"
                                 "run 3 (main ghi) queued 181m")
        self.assertIn("alert_missing_cancel_chair_wording", check(bad)["errors"])
        bad = copy.deepcopy(GOOD); bad["annotations"].append("hello")
        self.assertIn("annotation_format_bad", check(bad)["errors"])

    def test_truncated_pending_lower_bounds(self):
        bad = copy.deepcopy(GOOD); bad["queued_total"] = 809
        r = check(bad)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("truncated_counts_are_lower_bounds", r["pending"])

    def test_escalate_three_days(self):
        bad = copy.deepcopy(GOOD); bad["alert_days_consecutive"] = 3
        r = check(bad)
        self.assertEqual(r["verdict"], "pass")
        self.assertTrue(r["escalate"])
        bad = copy.deepcopy(GOOD); del bad["alert_days_consecutive"]
        self.assertEqual(check(bad)["verdict"], "pending")

    def test_disposition_without_order(self):
        bad = copy.deepcopy(GOOD); bad["disposition_trace"] = True
        self.assertIn("disposition_without_chair_order", check(bad)["errors"])
        bad["cancel_authorized"] = True
        self.assertEqual(check(bad)["verdict"], "pass")

    def test_synthetic_and_credential(self):
        bad = copy.deepcopy(GOOD); bad["synthetic"] = True
        self.assertEqual(check(bad)["verdict"], "synthetic_not_counted")
        bad = copy.deepcopy(GOOD); bad["token"] = "x"
        r = check(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r))

    def test_missing_pending_not_pass(self):
        self.assertEqual(check({})["verdict"], "pending")
        self.assertEqual(check("no")["verdict"], "invalid")

    def test_cli(self):
        here = Path(__file__).parent
        dry = subprocess.run([sys.executable, str(here / "alarm_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(dry.returncode, 0)
        self.assertIn("dry-run-no-network", dry.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "r.json"; p.write_text(json.dumps(GOOD))
            ok = subprocess.run([sys.executable, str(here / "alarm_check.py"),
                                 "--fixture", str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout + ok.stderr)
            p.write_text("{bad")
            bad = subprocess.run([sys.executable, str(here / "alarm_check.py"),
                                  "--fixture", str(p)],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
