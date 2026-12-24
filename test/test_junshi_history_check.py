#!/usr/bin/env python3
"""Tests for history_check (synthetic snapshots verify logic only)."""
import copy, hashlib, json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import history_check as hc
import ledger_check as lc


def H(n):
    return hashlib.sha256(f"src-{n}".encode()).hexdigest()


def snap(seq, at, stage, cells, prev):
    s = {"seq": seq, "snapshot_id": f"junshi-blind-v2-snapshot-{seq}",
         "observed_at": at, "observed_by": "deeprhys-chair",
         "stage": stage, "lit_cells": list(cells),
         "true_number": f"{len(cells)}/31", "source_hash": H(seq),
         "prev_snapshot_hash": prev}
    s["snapshot_hash"] = hc.snapshot_digest(s)
    return s


def history(snaps=None):
    if snaps is None:
        s1 = snap(1, "2026-12-24T10:00:00+08:00", None, [], hc.GENESIS)
        s2 = snap(2, "2026-12-24T11:00:00+08:00", "roles", [],
                  s1["snapshot_hash"])
        snaps = [s1, s2]
    return {"set_id": "junshi-blind-v2",
            "history_id": "junshi-blind-v2-history-1",
            "recorded_by": "deeprhys-chair",
            "recorded_at": "2026-12-24T12:00:00+08:00",
            "snapshots": snaps,
            "declared_latest_stage": snaps[-1]["stage"] if snaps else None,
            "declared_latest_true_number":
                snaps[-1]["true_number"] if snaps else "0/31",
            "declared_snapshot_count": len(snaps),
            "snapshots_hash": hashlib.sha256(
                hc._canon(snaps)).hexdigest(),
            "true_number": "0/31", "price": None, "supersedes": None}


def rehash(h):
    prev = hc.GENESIS
    for s in h["snapshots"]:
        s["prev_snapshot_hash"] = prev
        s["snapshot_hash"] = hc.snapshot_digest(s)
        prev = s["snapshot_hash"]
    h["snapshots_hash"] = hashlib.sha256(
        hc._canon(h["snapshots"])).hexdigest()
    if h["snapshots"]:
        h["declared_latest_stage"] = h["snapshots"][-1]["stage"]
        h["declared_latest_true_number"] = \
            h["snapshots"][-1]["true_number"]
        h["declared_snapshot_count"] = len(h["snapshots"])
    return h


class HistoryCheckTest(unittest.TestCase):
    def test_none_holds_not_recorded(self):
        out = hc.validate(None)
        self.assertEqual(out["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])

    def test_valid_history(self):
        out = hc.validate(history())
        self.assertEqual(out["status"], "VALID_HISTORY", out)
        self.assertEqual(out["latest_stage"], "roles")
        self.assertEqual(out["snapshot_count"], 2)

    def test_empty_holds(self):
        h = history([])
        self.assertEqual(hc.validate(h)["status"], "HOLD_EMPTY")

    def test_stage_backwards_invalid(self):
        h = history()
        h["snapshots"][1]["stage"] = "seal"
        s3 = snap(3, "2026-12-24T11:30:00+08:00", "roles", [], "")
        h["snapshots"].append(s3)
        out = hc.validate(rehash(h))
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("backwards" in e for e in out["errors"]))

    def test_lit_before_lights_invalid(self):
        h = history()
        h["snapshots"][1]["lit_cells"] = ["P1"]
        h["snapshots"][1]["true_number"] = "1/31"
        out = hc.validate(rehash(h))
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("before lights" in e for e in out["errors"]))

    def test_lit_cells_never_lost(self):
        s1 = snap(1, "2026-12-24T10:00:00+08:00", "lights", ["P1", "P2"],
                  hc.GENESIS)
        s2 = snap(2, "2026-12-24T11:00:00+08:00", "lights", ["P1"],
                  s1["snapshot_hash"])
        out = hc.validate(history([s1, s2]))
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("loses lit" in e for e in out["errors"]))

    def test_true_number_must_match_cells(self):
        s1 = snap(1, "2026-12-24T10:00:00+08:00", "lights", ["P1"],
                  hc.GENESIS)
        h = history([s1])
        h["snapshots"][0]["true_number"] = "31/31"
        out = hc.validate(rehash(h))
        # rehash fixes declared to the lying value; cell count still wins
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("true_number must be 1/31" in e
                            for e in out["errors"]))

    def test_tampered_snapshot_hash_invalid(self):
        h = history()
        h["snapshots"][0]["stage"] = "lights"
        out = hc.validate(h)
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("does not recompute" in e
                            for e in out["errors"]))

    def test_time_must_strictly_increase(self):
        h = history()
        h["snapshots"][1]["observed_at"] = \
            h["snapshots"][0]["observed_at"]
        out = hc.validate(rehash(h))
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("strictly increase" in e
                            for e in out["errors"]))

    def test_source_hash_repeat_invalid(self):
        h = history()
        h["snapshots"][1]["source_hash"] = h["snapshots"][0]["source_hash"]
        out = hc.validate(rehash(h))
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("source_hash repeats" in e
                            for e in out["errors"]))

    def test_declared_latest_drift_invalid(self):
        h = history()
        h["declared_latest_true_number"] = "5/31"
        out = hc.validate(h)
        self.assertEqual(out["status"], "INVALID")

    def test_synthetic_and_credential_rejected(self):
        h = history()
        h["synthetic"] = True
        self.assertEqual(hc.validate(h)["status"], "INVALID")
        h2 = history()
        h2["snapshots"][0]["api_key"] = "x"
        out = hc.validate(h2)
        self.assertEqual(out["status"], "INVALID")
        self.assertNotIn('"x"', json.dumps(out))

    def test_ledger_cross_check(self):
        s1 = snap(1, "2026-12-24T10:00:00+08:00", "lights", ["P1"],
                  hc.GENESIS)
        h = history([s1])
        empty_ledger = {"set_id": "junshi-blind-v2",
                        "ledger_id": "junshi-blind-v2-ledger-1",
                        "recorded_by": "deeprhys-chair",
                        "recorded_at": "2026-12-24T12:00:00+08:00",
                        "entries": [], "declared_true_number": "0/31",
                        "entries_hash": hashlib.sha256(
                            lc._canon([])).hexdigest(),
                        "true_number": "0/31", "price": None,
                        "supersedes": None}
        # history claims lit, ledger recorded none -> drift
        out = hc.validate(h, empty_ledger)
        self.assertEqual(out["status"], "INVALID")
        self.assertTrue(any("ledger" in e for e in out["errors"]))
        # no lit claimed + empty ledger -> consistent
        self.assertEqual(hc.validate(history(), empty_ledger)["status"],
                         "VALID_HISTORY")

    def test_stages_match_stage_check(self):
        import stage_check as sc
        self.assertEqual(hc.STAGES, sc.STAGE_NAMES)
        self.assertEqual(hc.CELLS, lc.CELLS)


if __name__ == "__main__":
    unittest.main()
