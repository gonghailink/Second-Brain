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
from history_check import check_history, snapshot_digest
from ledger_check import GENESIS_PREV
from test_ledger_check import closing_entry, other_entry


def snap(seq, prev, at, stage, contrast, true="0/68",
         by="deeprhys-chair", label=None):
    s = {
        "seq": seq,
        "snapshot_id": f"semantic-history-{seq}",
        "prev_snapshot_hash": prev,
        "observed_at": at,
        "stage": stage,
        "true_number": true,
        "contrast": contrast,
        "recorded_by": by,
        "source_label": label or f"观测快照{seq}",
        "source_hash": hashlib.sha256(
            f"source-{seq}".encode()).hexdigest(),
    }
    s["snapshot_hash"] = snapshot_digest(s)
    return s


def history(closed=False):
    rows = [
        ("2026-12-24T09:00:00+08:00", "not_started", "0/100"),
        ("2026-12-24T10:00:00+08:00", "collecting", "40/100"),
        ("2026-12-24T11:00:00+08:00", "sealed", "100/100"),
        ("2026-12-24T12:00:00+08:00", "passed", "100/100"),
        ("2026-12-24T13:00:00+08:00", "accepted", "100/100"),
    ]
    snaps, prev = [], GENESIS_PREV
    for i, (at, stage, contrast) in enumerate(rows, 1):
        s = snap(i, prev, at, stage, contrast)
        snaps.append(s)
        prev = s["snapshot_hash"]
    if closed:
        s = snap(6, prev, "2026-12-24T17:00:00+08:00",
                 "closed", "100/100", true="closed")
        snaps.append(s)
    tail = snaps[-1]
    return {"item": "semantic_contrast100", "price": None,
            "declared_snapshots": len(snaps),
            "declared_latest_stage": tail["stage"],
            "declared_latest_true_number": tail["true_number"],
            "declared_latest_contrast": tail["contrast"],
            "snapshots": snaps}


def rehash(record, start=0):
    prev = GENESIS_PREV if start == 0 else \
        record["snapshots"][start - 1]["snapshot_hash"]
    for s in record["snapshots"][start:]:
        s["prev_snapshot_hash"] = prev
        s["snapshot_hash"] = snapshot_digest(s)
        prev = s["snapshot_hash"]
    return record


class HistoryCheckTest(unittest.TestCase):
    def test_valid_open_history(self):
        r = check_history(history())
        self.assertEqual(r["verdict"], "history_valid",
                         r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertFalse(r["closed"])

    def test_valid_closed_history_with_ledger(self):
        first = other_entry()
        cand = closing_entry(first["entry_hash"], seq=2)
        ledger = {"price": None, "entries": [first, cand]}
        r = check_history(history(closed=True),
                          ledger_record=ledger)
        self.assertEqual(r["verdict"], "history_valid",
                         r["errors"])
        self.assertTrue(r["closed"])
        # 本件永不翻数：即使史已 closed 仍报 0/68
        self.assertEqual(r["true_number"], "0/68")

    def test_none_empty_and_synthetic(self):
        self.assertEqual(check_history(None)["verdict"],
                         "no_history")
        self.assertEqual(check_history({"snapshots": []})
                         ["verdict"], "no_history")
        self.assertEqual(check_history({"synthetic": True})
                         ["verdict"], "synthetic_not_counted")

    def test_contrast_never_goes_backwards(self):
        rec = history()
        rec["snapshots"][2]["contrast"] = "30/100"
        rehash(rec, 2)
        rec["declared_latest_contrast"] = "100/100"
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("backwards" in e
                            for e in r["errors"]))

    def test_stage_never_regresses(self):
        rec = history()
        rec["snapshots"][3]["stage"] = "collecting"
        rehash(rec, 3)
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("backwards" in e or "accepted" in e
                            for e in r["errors"]))

    def test_invented_true_numerator_rejected(self):
        rec = history()
        rec["snapshots"][1]["true_number"] = "68/68"
        rehash(rec, 1)
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("true_number" in e
                            for e in r["errors"]))

    def test_closed_requires_full_contrast_and_chair(self):
        rec = history()
        prev = rec["snapshots"][-1]["snapshot_hash"]
        rec["snapshots"].append(snap(
            6, prev, "2026-12-24T17:00:00+08:00", "closed",
            "90/100", true="closed", by="liudi-seat"))
        rec["declared_snapshots"] = 6
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("100/100" in e for e in r["errors"]))
        self.assertTrue(any("recorded_by" in e
                            for e in r["errors"]))

    def test_nothing_after_closed(self):
        rec = history(closed=True)
        prev = rec["snapshots"][-1]["snapshot_hash"]
        rec["snapshots"].append(snap(
            7, prev, "2026-12-24T18:00:00+08:00", "collecting",
            "100/100"))
        rec["declared_snapshots"] = 7
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("terminal" in e for e in r["errors"]))

    def test_accepted_without_passed_rejected(self):
        rec = history()
        rec["snapshots"] = rec["snapshots"][:3] + \
            [rec["snapshots"][4]]
        for i, s in enumerate(rec["snapshots"], 1):
            s["seq"] = i
            s["snapshot_id"] = f"semantic-history-{i}"
            s["source_hash"] = hashlib.sha256(
                f"src-{i}".encode()).hexdigest()
        rehash(rec)
        rec["declared_snapshots"] = 4
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("passed" in e for e in r["errors"]))

    def test_chain_tamper_and_backdating(self):
        rec = history()
        rec["snapshots"][1]["contrast"] = "41/100"
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("digest" in e or "link" in e
                            for e in r["errors"]))
        rec = history()
        rec["snapshots"][2]["observed_at"] = \
            "2026-12-24T09:30:00+08:00"
        rehash(rec, 2)
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("observed_at" in e
                            for e in r["errors"]))

    def test_declared_latest_and_future_and_duplicate_source(self):
        rec = history()
        rec["declared_latest_stage"] = "closed"
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        r = check_history(history(),
                          as_of="2026-12-24T12:30:00+08:00")
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("future" in e for e in r["errors"]))
        rec = history()
        rec["snapshots"][2]["source_hash"] = \
            rec["snapshots"][1]["source_hash"]
        rehash(rec, 2)
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("source_hash" in e
                            for e in r["errors"]))

    def test_closed_history_without_valid_ledger(self):
        r = check_history(history(closed=True),
                          ledger_record={"price": None,
                                         "entries": []})
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("ledger" in e for e in r["errors"]))
        # 账本已销但史尾仍 open = 漂移
        first = other_entry()
        cand = closing_entry(first["entry_hash"], seq=2)
        ledger = {"price": None, "entries": [first, cand]}
        r = check_history(history(), ledger_record=ledger)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("drift" in e for e in r["errors"]))

    def test_forbidden_and_price_and_cli(self):
        rec = history()
        rec["snapshots"][0]["token"] = "should-not-echo"
        rehash(rec)
        r = check_history(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        rec = history()
        rec["price"] = 9
        self.assertEqual(check_history(rec)["verdict"],
                         "invalid")
        here = Path(__file__).parent
        out = subprocess.run(
            [sys.executable, str(here / "history_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("no_history", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "h.json"
            p.write_text(json.dumps(history()),
                         encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "history_check.py"),
                 str(p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout)
            bad = Path(td) / "bad.json"
            bad.write_text("{nope", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "history_check.py"),
                 str(bad)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
