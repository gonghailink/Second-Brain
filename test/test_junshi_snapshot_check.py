#!/usr/bin/env python3
"""Tests for snapshot_check (synthetic snapshots verify logic only)."""
import copy, hashlib, sys, unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import history_check as hc
import ledger_check as lc
import snapshot_check as sc

AS_OF = datetime.fromisoformat("2026-12-24T20:00:00+08:00")


def H(n):
    return hashlib.sha256(f"src-{n}".encode()).hexdigest()


def snap(**kw):
    s = {"set_id": "junshi-blind-v2",
         "snapshot_id": "junshi-blind-v2-current-snapshot-1",
         "observed_at": "2026-12-24T19:00:00+08:00",
         "observed_by": "deeprhys-chair", "stage": "roles",
         "lit_cells": [], "declared_true_number": "0/31",
         "source_hash": H(1),
         "rationale": "chair observed current stage first-hand",
         "true_number": "0/31", "price": None, "supersedes": None}
    s.update(kw)
    s["snapshot_hash"] = sc.snapshot_digest(s)
    return s


def ledger(cells=("P1",)):
    e = {"seq": 1, "lights_hash": H(9), "lit_cells": list(cells),
         "claimed_before": "0/31",
         "claimed_after": f"{len(cells)}/31",
         "recorded_by": "deeprhys-chair",
         "recorded_at": "2026-12-24T18:00:00+08:00",
         "prev_entry_hash": lc.GENESIS}
    e["entry_hash"] = lc.entry_digest(e)
    return {"set_id": "junshi-blind-v2",
            "ledger_id": "junshi-blind-v2-ledger-1",
            "recorded_by": "deeprhys-chair",
            "recorded_at": "2026-12-24T18:30:00+08:00",
            "entries": [e],
            "declared_true_number": f"{len(cells)}/31",
            "entries_hash": hashlib.sha256(lc._canon([e])).hexdigest(),
            "true_number": "0/31", "price": None, "supersedes": None}


def history(stage="roles", cells=(), at="2026-12-24T11:00:00+08:00",
            source=None):
    s = {"seq": 1, "snapshot_id": "junshi-blind-v2-snapshot-1",
         "observed_at": at, "observed_by": "deeprhys-chair",
         "stage": stage, "lit_cells": list(cells),
         "true_number": f"{len(cells)}/31",
         "source_hash": source or H(1),
         "prev_snapshot_hash": hc.GENESIS}
    s["snapshot_hash"] = hc.snapshot_digest(s)
    return {"set_id": "junshi-blind-v2",
            "history_id": "junshi-blind-v2-history-1",
            "recorded_by": "deeprhys-chair",
            "recorded_at": "2026-12-24T19:30:00+08:00",
            "snapshots": [s], "declared_latest_stage": stage,
            "declared_latest_true_number": f"{len(cells)}/31",
            "declared_snapshot_count": 1,
            "snapshots_hash": hashlib.sha256(
                hc._canon([s])).hexdigest(),
            "true_number": "0/31", "price": None, "supersedes": None}


class SnapshotCheck(unittest.TestCase):
    def v(self, s, **kw):
        kw.setdefault("as_of", AS_OF)
        return sc.validate(s, **kw)

    def test_none_holds(self):
        r = self.v(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertFalse(r["flips_true_number"])

    def test_valid_current(self):
        r = self.v(snap())
        self.assertEqual(r["status"], "VALID_SNAPSHOT", r)
        self.assertFalse(r["stale"])

    def test_stale_reported_not_current(self):
        r = self.v(snap(observed_at="2026-12-10T19:00:00+08:00"))
        self.assertEqual(r["status"], "STALE_SNAPSHOT")
        self.assertTrue(r["stale"])

    def test_future_invalid(self):
        r = self.v(snap(observed_at="2026-12-25T19:00:00+08:00"))
        self.assertEqual(r["status"], "INVALID")

    def test_declared_mismatch(self):
        r = self.v(snap(declared_true_number="31/31"))
        self.assertEqual(r["status"], "INVALID")

    def test_lit_before_lights_invalid(self):
        r = self.v(snap(lit_cells=["P1"], declared_true_number="1/31"),
                   ledger=ledger())
        self.assertEqual(r["status"], "INVALID")

    def test_lit_without_ledger_invalid(self):
        r = self.v(snap(stage="lights", lit_cells=["P1"],
                        declared_true_number="1/31"))
        self.assertEqual(r["status"], "INVALID")

    def test_lit_with_ledger_valid(self):
        r = self.v(snap(stage="lights", lit_cells=["P1"],
                        declared_true_number="1/31"),
                   ledger=ledger())
        self.assertEqual(r["status"], "VALID_SNAPSHOT", r)

    def test_lit_ledger_mismatch(self):
        r = self.v(snap(stage="lights", lit_cells=["P1", "P2"],
                        declared_true_number="2/31"),
                   ledger=ledger())
        self.assertEqual(r["status"], "INVALID")

    def test_cells_order_and_unknown(self):
        r = self.v(snap(stage="lights", lit_cells=["P2", "P1"],
                        declared_true_number="2/31"),
                   ledger=ledger(("P1", "P2")))
        self.assertEqual(r["status"], "INVALID")
        r = self.v(snap(stage="lights", lit_cells=["Z9"],
                        declared_true_number="1/31"),
                   ledger=ledger())
        self.assertEqual(r["status"], "INVALID")

    def test_history_tail_ok_and_regress(self):
        self.assertEqual(self.v(snap(), history=history())["status"],
                         "VALID_SNAPSHOT")
        r = self.v(snap(stage=None), history=history())
        self.assertEqual(r["status"], "INVALID")

    def test_snapshot_earlier_than_history(self):
        r = self.v(snap(observed_at="2026-12-24T10:00:00+08:00"),
                   history=history())
        self.assertEqual(r["status"], "INVALID")

    def test_same_time_must_match_tail(self):
        h = history(at="2026-12-24T19:00:00+08:00", source=H(2))
        r = self.v(snap(), history=h)
        self.assertEqual(r["status"], "INVALID")
        h = history(at="2026-12-24T19:00:00+08:00", source=H(1))
        self.assertEqual(self.v(snap(), history=h)["status"],
                         "VALID_SNAPSHOT")

    def test_tamper_synthetic_price_cred(self):
        s = snap()
        s["stage"] = "seal"
        self.assertEqual(self.v(s)["status"], "INVALID")
        self.assertEqual(self.v(snap(synthetic=True))["status"],
                         "INVALID")
        self.assertEqual(self.v(snap(price=9))["status"], "INVALID")
        s = snap()
        s["api_key"] = "x"
        s["snapshot_hash"] = sc.snapshot_digest(s)
        r = self.v(s)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("api_key': 'x", str(r))

    def test_unknown_field_and_bad_max_age(self):
        s = snap()
        s["extra"] = 1
        s["snapshot_hash"] = sc.snapshot_digest(s)
        self.assertEqual(self.v(s)["status"], "INVALID")
        self.assertEqual(self.v(snap(), max_age_days=0)["status"],
                         "INVALID")


if __name__ == "__main__":
    unittest.main()
