#!/usr/bin/env python3
import copy, hashlib, json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc
import record_check as rc


def make_ledger(entries_cells):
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


def make_record(ledger, cells, lights_hash=None, recorded_at=None):
    entries = ledger["entries"]
    seen = sum(len(e["lit_cells"]) for e in entries)
    seq = len(entries) + 1
    entry = {"seq": seq,
             "lights_hash": lights_hash or f"{seq + 100:064x}",
             "lit_cells": cells,
             "claimed_before": f"{seen}/31",
             "claimed_after": f"{seen + len(cells)}/31",
             "recorded_by": "deeprhys-chair",
             "recorded_at": recorded_at or "2026-12-25T10:00:00+08:00",
             "prev_entry_hash": (entries[-1]["entry_hash"]
                                 if entries else lc.GENESIS)}
    entry["entry_hash"] = lc.entry_digest(entry)
    return {"set_id": "junshi-blind-v2",
            "record_id": f"junshi-blind-v2-record-{seq}",
            "entry": entry,
            "lights_at": "2026-12-25T09:30:00+08:00",
            "rationale": "lights passed, record newly lit cells",
            "true_number": "0/31", "price": None, "supersedes": None}


def rehash(rec):
    rec["entry"]["entry_hash"] = lc.entry_digest(rec["entry"])
    return rec


class RecordCheck(unittest.TestCase):
    def test_none_hold(self):
        out = rc.validate(None)
        self.assertEqual(out["status"], "HOLD_NOT_PROPOSED")
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["appended"])
        self.assertFalse(out["flips_true_number"])

    def test_no_ledger_hold(self):
        led = make_ledger([])
        out = rc.validate(make_record(led, ["P1"]), None)
        self.assertEqual(out["status"], "HOLD_NO_LEDGER")
        self.assertEqual(out["would_be_after"], "1/31")

    def test_valid_first_on_empty(self):
        led = make_ledger([])
        out = rc.validate(make_record(led, ["P1", "G1"]), led)
        self.assertEqual(out["status"], "VALID_RECORD")
        self.assertEqual(out["recorded_cells"], 0)
        self.assertEqual(out["would_be_after"], "2/31")
        self.assertEqual(out["true_number"], "0/31")

    def test_valid_second_chains_tail(self):
        led = make_ledger([["P1", "G1"]])
        out = rc.validate(make_record(led, ["L1"]), led)
        self.assertEqual(out["status"], "VALID_RECORD")
        self.assertEqual(out["recorded_cells"], 2)

    def test_already_recorded(self):
        led = make_ledger([["P1"]])
        rec = make_record(make_ledger([]), ["P1"],
                          lights_hash=f"{1:064x}",
                          recorded_at="2026-12-25T00:00:00+08:00")
        rec["lights_at"] = "2026-12-24T23:30:00+08:00"
        self.assertEqual(rc.validate(rec, led)["status"],
                         "ALREADY_RECORDED")

    def test_seq_gap_and_wrong_prev(self):
        led = make_ledger([["P1"]])
        rec = make_record(led, ["G1"])
        rec["entry"]["seq"] = 3
        rec["record_id"] = "junshi-blind-v2-record-3"
        self.assertEqual(rc.validate(rehash(rec), led)["status"],
                         "INVALID")
        rec = make_record(led, ["G1"])
        rec["entry"]["prev_entry_hash"] = lc.GENESIS
        self.assertEqual(rc.validate(rehash(rec), led)["status"],
                         "INVALID")

    def test_before_not_tail_and_invented_after(self):
        led = make_ledger([["P1"]])
        rec = make_record(led, ["G1"])
        rec["entry"]["claimed_before"] = "0/31"
        rec["entry"]["claimed_after"] = "1/31"
        self.assertEqual(rc.validate(rehash(rec), led)["status"],
                         "INVALID")
        rec = make_record(led, ["G1"])
        rec["entry"]["claimed_after"] = "31/31"
        self.assertEqual(rc.validate(rehash(rec), led)["status"],
                         "INVALID")

    def test_relight_and_same_lights(self):
        led = make_ledger([["P1"]])
        self.assertEqual(
            rc.validate(make_record(led, ["P1"]), led)["status"],
            "INVALID")
        rec = make_record(led, ["G1"], lights_hash=f"{1:064x}")
        self.assertEqual(rc.validate(rec, led)["status"], "INVALID")

    def test_unknown_unordered_repeat_cells(self):
        led = make_ledger([])
        for cells in (["Z9"], ["G1", "P1"], ["P1", "P1"], []):
            self.assertEqual(
                rc.validate(make_record(led, cells), led)["status"],
                "INVALID", cells)

    def test_time_order(self):
        led = make_ledger([["P1"]])
        rec = make_record(led, ["G1"],
                          recorded_at="2026-12-25T00:00:00+08:00")
        rec["lights_at"] = "2026-12-24T23:00:00+08:00"
        self.assertEqual(rc.validate(rehash(rec), led)["status"],
                         "INVALID")
        rec = make_record(led, ["G1"])
        rec["lights_at"] = rec["entry"]["recorded_at"]
        self.assertEqual(rc.validate(rec, led)["status"], "INVALID")

    def test_broken_ledger_not_appendable(self):
        led = make_ledger([["P1"]])
        rec = make_record(led, ["G1"])
        led["entries"][0]["lit_cells"] = ["P1", "P2"]
        self.assertEqual(rc.validate(rec, led)["status"], "INVALID")

    def test_tampered_entry_hash(self):
        led = make_ledger([])
        rec = make_record(led, ["P1"])
        rec["entry"]["lit_cells"] = ["P1", "P2"]
        rec["entry"]["claimed_after"] = "2/31"
        self.assertEqual(rc.validate(rec, led)["status"], "INVALID")

    def test_chair_price_synthetic_placeholder_id(self):
        led = make_ledger([])
        muts = (lambda r: r["entry"].update(recorded_by="liudi-seat"),
                lambda r: r.update(price=1),
                lambda r: r.update(synthetic=True),
                lambda r: r.update(true_number="1/31"),
                lambda r: r.update(flips_true_number=True),
                lambda r: r.update(rationale="待定"),
                lambda r: r.update(record_id="junshi-blind-v2-record-9"))
        for mut in muts:
            rec = make_record(led, ["P1"])
            mut(rec)
            self.assertEqual(rc.validate(rehash(rec), led)["status"],
                             "INVALID")

    def test_credential_field_rejected_no_echo(self):
        led = make_ledger([])
        rec = make_record(led, ["P1"])
        rec["entry"]["token"] = "x"
        out = rc.validate(rec, led)
        self.assertEqual(out["status"], "INVALID")
        self.assertNotIn('"x"', json.dumps(out))

    def test_universe_reused_from_ledger(self):
        self.assertEqual(rc.CELLS, lc.CELLS)
        self.assertEqual(len(rc.CELLS), 31)


if __name__ == "__main__":
    unittest.main()
