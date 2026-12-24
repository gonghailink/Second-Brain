#!/usr/bin/env python3
import copy, hashlib, json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc


def make(entries_cells):
    entries, prev, seen = [], lc.GENESIS, 0
    for i, cells in enumerate(entries_cells):
        before = f"{seen}/31"
        seen += len(cells)
        e = {"seq": i + 1, "lights_hash": f"{i + 1:064x}",
             "lit_cells": cells, "claimed_before": before,
             "claimed_after": f"{seen}/31",
             "recorded_by": "deeprhys-chair",
             "recorded_at": f"2026-12-25T0{i}:00:00+08:00",
             "prev_entry_hash": prev}
        e["entry_hash"] = lc.entry_digest(e)
        prev = e["entry_hash"]
        entries.append(e)
    return {"set_id": "junshi-blind-v2",
            "ledger_id": "junshi-blind-v2-ledger-1",
            "recorded_by": "deeprhys-chair",
            "recorded_at": "2026-12-25T09:00:00+08:00",
            "entries": entries,
            "declared_true_number": f"{seen}/31",
            "entries_hash": hashlib.sha256(lc._canon(entries)).hexdigest(),
            "true_number": "0/31", "price": None, "supersedes": None}


class LedgerCheck(unittest.TestCase):
    def test_none_hold(self):
        out = lc.validate(None)
        self.assertEqual(out["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["flips_true_number"])

    def test_empty_hold(self):
        led = make([])
        self.assertEqual(lc.validate(led)["status"], "HOLD_EMPTY")

    def test_valid_two_entries(self):
        out = lc.validate(make([["P1", "G1"], ["L1"]]))
        self.assertEqual(out["status"], "VALID_LEDGER")
        self.assertEqual(out["recorded_cells"], 3)
        self.assertEqual(out["declared_true_number"], "3/31")
        self.assertEqual(out["true_number"], "0/31")

    def test_relight_recorded_cell(self):
        out = lc.validate(make([["P1"], ["P1"]]))
        self.assertEqual(out["status"], "INVALID")

    def test_unknown_cell(self):
        self.assertEqual(lc.validate(make([["Z9"]]))["status"], "INVALID")

    def test_invented_after(self):
        led = make([["P1"]])
        led["entries"][0]["claimed_after"] = "31/31"
        led["entries"][0]["entry_hash"] = lc.entry_digest(led["entries"][0])
        led["entries_hash"] = hashlib.sha256(
            lc._canon(led["entries"])).hexdigest()
        led["declared_true_number"] = "31/31"
        self.assertEqual(lc.validate(led)["status"], "INVALID")

    def test_before_not_chained(self):
        led = make([["P1"], ["G1"]])
        led["entries"][1]["claimed_before"] = "0/31"
        led["entries"][1]["entry_hash"] = lc.entry_digest(led["entries"][1])
        led["entries_hash"] = hashlib.sha256(
            lc._canon(led["entries"])).hexdigest()
        self.assertEqual(lc.validate(led)["status"], "INVALID")

    def test_tampered_entry_hash(self):
        led = make([["P1"]])
        led["entries"][0]["lit_cells"] = ["P1", "P2"]
        self.assertEqual(lc.validate(led)["status"], "INVALID")

    def test_broken_prev_chain(self):
        led = make([["P1"], ["G1"]])
        led["entries"][1]["prev_entry_hash"] = lc.GENESIS
        led["entries"][1]["entry_hash"] = lc.entry_digest(led["entries"][1])
        led["entries_hash"] = hashlib.sha256(
            lc._canon(led["entries"])).hexdigest()
        self.assertEqual(lc.validate(led)["status"], "INVALID")

    def test_same_lights_twice(self):
        led = make([["P1"], ["G1"]])
        led["entries"][1]["lights_hash"] = led["entries"][0]["lights_hash"]
        led["entries"][1]["entry_hash"] = lc.entry_digest(led["entries"][1])
        led["entries_hash"] = hashlib.sha256(
            lc._canon(led["entries"])).hexdigest()
        self.assertEqual(lc.validate(led)["status"], "INVALID")

    def test_non_chair_and_price_and_synthetic(self):
        for mut in (lambda l: l.update(recorded_by="liudi-seat"),
                    lambda l: l.update(price=1),
                    lambda l: l.update(synthetic=True),
                    lambda l: l.update(true_number="1/31")):
            led = make([["P1"]])
            mut(led)
            self.assertEqual(lc.validate(led)["status"], "INVALID")

    def test_credential_field_rejected_no_echo(self):
        led = make([["P1"]])
        led["entries"][0]["token"] = "x"
        out = lc.validate(led)
        self.assertEqual(out["status"], "INVALID")
        self.assertNotIn('"x"', json.dumps(out))

    def test_cells_universe_31(self):
        self.assertEqual(len(lc.CELLS), 31)
        import lights_check
        self.assertEqual(lc.CELLS, lights_check.CELLS)


if __name__ == "__main__":
    unittest.main()
