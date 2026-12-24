#!/usr/bin/env python3
import copy
import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from current_check import check_current
from test_history_check import history


def current(**over):
    cur = {
        "as_of": "2026-12-24T19:30:00+08:00",
        "stage": "not_started",
        "contrast": "0/100",
        "true_number": "0/68",
        "blockers": ["Exa 钥匙保留域未批", "采集未批"],
        "next_gate": "掌舵人裁 Exa 钥匙",
        "ready_to_close": False,
        "declared_progress_percent": 0,
        "declared_by": "deeprhys-chair",
        "source_label": "语义现况声明",
        "source_hash": hashlib.sha256(b"current").hexdigest(),
    }
    cur.update(over)
    return {"item": "semantic_contrast100", "price": None,
            "current": cur}


class CurrentCheckTest(unittest.TestCase):
    def test_valid_open_current(self):
        r = check_current(current(),
                          checked_at="2026-12-24T19:35:00+08:00")
        self.assertEqual(r["verdict"], "current_valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["age_minutes"], 5.0)

    def test_absent_and_empty_are_no_current(self):
        self.assertEqual(check_current(None)["verdict"],
                         "no_current")
        self.assertEqual(check_current({})["verdict"], "no_current")
        self.assertEqual(check_current({"current": {}})["verdict"],
                         "invalid")

    def test_synthetic_never_counts(self):
        rec = current()
        rec["synthetic"] = True
        self.assertEqual(check_current(rec)["verdict"],
                         "synthetic_not_counted")

    def test_invented_numerator_rejected(self):
        r = check_current(current(true_number="68/68"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("0/68" in e for e in r["errors"]))

    def test_open_without_blockers_or_gate_rejected(self):
        for over in ({"blockers": []},
                     {"blockers": ["待定"]},
                     {"blockers": ["采集未批", "采集未批"]},
                     {"next_gate": "待补"}):
            r = check_current(current(**over))
            self.assertEqual(r["verdict"], "invalid", over)

    def test_passed_stage_needs_full_contrast(self):
        r = check_current(current(stage="passed",
                                  contrast="40/100",
                                  declared_progress_percent=40))
        self.assertEqual(r["verdict"], "invalid")

    def test_ready_to_close_gate(self):
        r = check_current(current(ready_to_close=True))
        self.assertEqual(r["verdict"], "invalid")
        ok = check_current(current(
            stage="accepted", contrast="100/100",
            declared_progress_percent=100, ready_to_close=True,
            blockers=["主席亲手落账本"], next_gate="销账入账"))
        self.assertEqual(ok["verdict"], "current_valid",
                         ok["errors"])

    def test_progress_must_match_contrast(self):
        r = check_current(current(contrast="40/100",
                                  stage="collecting",
                                  declared_progress_percent=41))
        self.assertEqual(r["verdict"], "invalid")

    def test_closed_claim_rules(self):
        closed = current(stage="closed", contrast="100/100",
                         true_number="closed", blockers=[],
                         next_gate="none_closed",
                         declared_progress_percent=100)
        r = check_current(closed)
        self.assertEqual(r["verdict"], "current_valid", r["errors"])
        self.assertTrue(r["closed"])
        self.assertEqual(r["true_number"], "0/68")
        bad = copy.deepcopy(closed)
        bad["current"]["blockers"] = ["采集未批"]
        self.assertEqual(check_current(bad)["verdict"], "invalid")
        bad2 = copy.deepcopy(closed)
        bad2["current"]["declared_by"] = "liudi-seat"
        self.assertEqual(check_current(bad2)["verdict"], "invalid")

    def test_stale_and_future(self):
        stale = check_current(
            current(), checked_at="2026-12-24T22:31:00+08:00")
        self.assertEqual(stale["verdict"], "stale_current")
        self.assertEqual(stale["age_minutes"], 181.0)
        future = check_current(
            current(), checked_at="2026-12-24T19:00:00+08:00")
        self.assertEqual(future["verdict"], "invalid")
        naive = check_current(current(as_of="2026-12-24T19:30:00"))
        self.assertEqual(naive["verdict"], "invalid")

    def test_history_tail_agreement(self):
        hist = history()
        tail = hist["snapshots"][-1]
        claim = current(stage=tail["stage"],
                        contrast=tail["contrast"],
                        declared_progress_percent=100,
                        as_of="2026-12-24T19:30:00+08:00",
                        blockers=["主席亲手落账本"],
                        next_gate="销账入账")
        r = check_current(claim, history_record=hist)
        self.assertEqual(r["verdict"], "current_valid", r["errors"])
        drift = copy.deepcopy(claim)
        drift["current"]["contrast"] = "40/100"
        drift["current"]["declared_progress_percent"] = 40
        r2 = check_current(drift, history_record=hist)
        self.assertEqual(r2["verdict"], "invalid")
        self.assertTrue(any("history tail" in e
                            for e in r2["errors"]))

    def test_snapshot_agreement(self):
        hist = history()
        tail = hist["snapshots"][-1]
        claim = current(stage=tail["stage"],
                        contrast=tail["contrast"],
                        declared_progress_percent=100,
                        blockers=["主席亲手落账本"],
                        next_gate="销账入账")
        r = check_current(claim, snapshot_record={"snapshot": tail})
        self.assertEqual(r["verdict"], "current_valid", r["errors"])
        older = copy.deepcopy(claim)
        older["current"]["as_of"] = "2026-12-24T12:00:00+08:00"
        r2 = check_current(older, snapshot_record={"snapshot": tail})
        self.assertEqual(r2["verdict"], "invalid")

    def test_credential_and_price_rejected(self):
        rec = current()
        rec["current"]["api_key"] = "should-not-echo"
        rec["price"] = 1
        r = check_current(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cli_no_record_and_valid(self):
        here = Path(__file__).parent
        run = subprocess.run(
            [sys.executable, str(here / "current_check.py")],
            capture_output=True, text=True)
        self.assertEqual(run.returncode, 1)
        self.assertIn("no_current", run.stdout)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "current.json"
            path.write_text(json.dumps(current()),
                            encoding="utf-8")
            run = subprocess.run(
                [sys.executable, str(here / "current_check.py"),
                 str(path), "--checked-at",
                 "2026-12-24T19:35:00+08:00"],
                capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout)
            self.assertIn("current_valid", run.stdout)
            bad = subprocess.run(
                [sys.executable, str(here / "current_check.py"),
                 str(Path(tmp) / "missing.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
