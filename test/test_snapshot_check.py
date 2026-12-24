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
from history_check import snapshot_digest
from ledger_check import GENESIS_PREV
from snapshot_check import check_snapshot
from test_history_check import history, snap
from test_ledger_check import closing_entry, other_entry


def one(seq=1, prev=GENESIS_PREV,
        at="2026-12-24T09:00:00+08:00", stage="not_started",
        contrast="0/100", true="0/68", by="deeprhys-chair"):
    return snap(seq, prev, at, stage, contrast, true=true, by=by)


class SnapshotCheckTest(unittest.TestCase):
    def test_valid_bare_and_wrapped(self):
        r = check_snapshot(one())
        self.assertEqual(r["verdict"], "snapshot_valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        wrapped = {"item": "semantic_contrast100", "price": None,
                   "snapshot": one()}
        self.assertEqual(check_snapshot(wrapped)["verdict"],
                         "snapshot_valid")

    def test_none_empty_and_synthetic(self):
        self.assertEqual(check_snapshot(None)["verdict"],
                         "no_snapshot")
        self.assertEqual(check_snapshot({})["verdict"],
                         "no_snapshot")
        self.assertEqual(check_snapshot({"synthetic": True})
                         ["verdict"], "synthetic_not_counted")
        s = one()
        s["synthetic"] = True
        s["snapshot_hash"] = snapshot_digest(s)
        self.assertEqual(check_snapshot(s)["verdict"],
                         "synthetic_not_counted")

    def test_freshness_stale_and_future(self):
        r = check_snapshot(one(), as_of="2026-12-24T10:00:00+08:00")
        self.assertEqual(r["verdict"], "snapshot_valid")
        self.assertEqual(r["age_minutes"], 60)
        r = check_snapshot(one(), as_of="2026-12-26T10:00:00+08:00")
        self.assertEqual(r["verdict"], "stale_snapshot")
        self.assertGreater(r["age_minutes"], 1440)
        r = check_snapshot(one(), as_of="2026-12-24T10:00:00+08:00",
                           max_age_minutes=30)
        self.assertEqual(r["verdict"], "stale_snapshot")
        r = check_snapshot(one(), as_of="2026-12-24T08:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("future" in e for e in r["errors"]))

    def test_pinned_values(self):
        for mutate, needle in (
                (lambda s: s.update(true_number="68/68"),
                 "true_number"),
                (lambda s: s.update(contrast="101/100"),
                 "contrast"),
                (lambda s: s.update(stage="passed",
                                    contrast="90/100"),
                 "100/100"),
                (lambda s: s.update(stage="closed"),
                 "closed"),
                (lambda s: s.update(stage="bogus"), "stage")):
            s = one()
            mutate(s)
            s["snapshot_hash"] = snapshot_digest(s)
            r = check_snapshot(s)
            self.assertEqual(r["verdict"], "invalid", r)
            self.assertTrue(any(needle in e for e in r["errors"]),
                            r["errors"])

    def test_closed_requires_chair_and_full(self):
        s = one(stage="closed", contrast="90/100", true="closed",
                by="liudi-seat")
        r = check_snapshot(s)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("100/100" in e for e in r["errors"]))
        self.assertTrue(any("recorded_by" in e
                            for e in r["errors"]))
        s = one(stage="closed", contrast="100/100", true="closed")
        r = check_snapshot(s)
        self.assertEqual(r["verdict"], "snapshot_valid", r["errors"])
        self.assertTrue(r["closed"])
        self.assertEqual(r["true_number"], "0/68")

    def test_hash_seq_and_genesis_drift(self):
        s = one()
        s["contrast"] = "1/100"
        r = check_snapshot(s)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("digest" in e for e in r["errors"]))
        s = one(seq=2)
        s["snapshot_id"] = "semantic-history-9"
        s["snapshot_hash"] = snapshot_digest(s)
        r = check_snapshot(s)
        self.assertTrue(any("match its seq" in e
                            for e in r["errors"]))
        s = one(seq=2)  # prev 仍创世
        r = check_snapshot(s)
        self.assertTrue(any("genesis" in e for e in r["errors"]))
        s = one()
        s["prev_snapshot_hash"] = hashlib.sha256(b"x").hexdigest()
        s["snapshot_hash"] = snapshot_digest(s)
        r = check_snapshot(s)
        self.assertTrue(any("genesis" in e for e in r["errors"]))

    def test_history_tail_and_next_link(self):
        hist = history()
        tail = hist["snapshots"][-1]
        r = check_snapshot(copy.deepcopy(tail),
                           history_record=hist)
        self.assertEqual(r["verdict"], "snapshot_valid", r["errors"])
        nxt = one(seq=6, prev=tail["snapshot_hash"],
                  at="2026-12-24T14:00:00+08:00",
                  stage="accepted", contrast="100/100")
        r = check_snapshot(nxt, history_record=hist)
        self.assertEqual(r["verdict"], "snapshot_valid", r["errors"])

    def test_history_drift_rejected(self):
        hist = history()
        tail = hist["snapshots"][-1]
        bad = one(seq=6, prev=tail["snapshot_hash"],
                  at="2026-12-24T14:00:00+08:00",
                  stage="collecting", contrast="50/100")
        r = check_snapshot(bad, history_record=hist)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("backwards" in e for e in r["errors"]))
        stray = one(seq=9, prev=hashlib.sha256(b"y").hexdigest(),
                    at="2026-12-24T14:00:00+08:00",
                    stage="accepted", contrast="100/100")
        r = check_snapshot(stray, history_record=hist)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("neither" in e for e in r["errors"]))
        broken = history()
        broken["snapshots"][0]["contrast"] = "5/100"
        r = check_snapshot(copy.deepcopy(tail),
                           history_record=broken)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("history_valid" in e
                            for e in r["errors"]))

    def test_nothing_after_closed_history(self):
        hist = history(closed=True)
        tail = hist["snapshots"][-1]
        nxt = one(seq=7, prev=tail["snapshot_hash"],
                  at="2026-12-24T18:00:00+08:00",
                  stage="closed", contrast="100/100",
                  true="closed")
        r = check_snapshot(nxt, history_record=hist)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("terminal" in e for e in r["errors"]))

    def test_ledger_cross_check(self):
        first = other_entry()
        cand = closing_entry(first["entry_hash"], seq=2)
        ledger = {"price": None, "entries": [first, cand]}
        closed_snap = one(at="2026-12-24T17:00:00+08:00",
                          stage="closed", contrast="100/100",
                          true="closed")
        r = check_snapshot(closed_snap, ledger_record=ledger)
        self.assertEqual(r["verdict"], "snapshot_valid", r["errors"])
        r = check_snapshot(closed_snap,
                           ledger_record={"price": None,
                                          "entries": []})
        self.assertEqual(r["verdict"], "invalid")
        r = check_snapshot(one(), ledger_record=ledger)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("drift" in e for e in r["errors"]))

    def test_forbidden_price_and_placeholder(self):
        s = one()
        s["token"] = "should-not-echo"
        s["snapshot_hash"] = snapshot_digest(s)
        r = check_snapshot(s)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        wrapped = {"price": 9, "snapshot": one()}
        self.assertEqual(check_snapshot(wrapped)["verdict"],
                         "invalid")
        s = one()
        s["source_label"] = "待定"
        s["snapshot_hash"] = snapshot_digest(s)
        self.assertEqual(check_snapshot(s)["verdict"], "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run(
            [sys.executable, str(here / "snapshot_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("no_snapshot", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "s.json"
            p.write_text(json.dumps(one()), encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "snapshot_check.py"),
                 str(p), "--as-of", "2026-12-24T10:00:00+08:00"],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout)
            out = subprocess.run(
                [sys.executable, str(here / "snapshot_check.py"),
                 str(p), "--as-of", "2026-12-27T10:00:00+08:00"],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 1)
            self.assertIn("stale_snapshot", out.stdout)
            bad = Path(td) / "bad.json"
            bad.write_text("{nope", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "snapshot_check.py"),
                 str(bad)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
