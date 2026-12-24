#!/usr/bin/env python3
import copy, hashlib, json, sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import append_check as ac
import ledger_check as lc
import record_check as rc


def make_ledger(entries_cells, recorded_at="2026-12-25T09:00:00+08:00"):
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
            "recorded_at": recorded_at,
            "entries": entries,
            "declared_true_number": f"{seen}/31",
            "entries_hash": hashlib.sha256(lc._canon(entries)).hexdigest(),
            "true_number": "0/31", "price": None, "supersedes": None}


def make_record(ledger, cells):
    entries = ledger["entries"]
    seen = sum(len(e["lit_cells"]) for e in entries)
    seq = len(entries) + 1
    entry = {"seq": seq, "lights_hash": f"{seq + 100:064x}",
             "lit_cells": cells,
             "claimed_before": f"{seen}/31",
             "claimed_after": f"{seen + len(cells)}/31",
             "recorded_by": "deeprhys-chair",
             "recorded_at": "2026-12-25T10:00:00+08:00",
             "prev_entry_hash": (entries[-1]["entry_hash"]
                                 if entries else lc.GENESIS)}
    entry["entry_hash"] = lc.entry_digest(entry)
    return {"set_id": "junshi-blind-v2",
            "record_id": f"junshi-blind-v2-record-{seq}",
            "entry": entry,
            "lights_at": "2026-12-25T09:30:00+08:00",
            "rationale": "lights passed, record newly lit cells",
            "true_number": "0/31", "price": None, "supersedes": None}


def summary(ledger):
    entries = ledger["entries"]
    return {"ledger_id": ledger["ledger_id"],
            "entries_count": len(entries),
            "tail_hash": (entries[-1]["entry_hash"]
                          if entries else lc.GENESIS),
            "entries_hash": hashlib.sha256(
                lc._canon(entries)).hexdigest(),
            "declared_true_number": ledger["declared_true_number"]}


def make_case(before_cells, cells):
    before = make_ledger(before_cells)
    record = make_record(before, cells)
    after_entries = before["entries"] + [record["entry"]]
    seen = sum(len(e["lit_cells"]) for e in after_entries)
    after = copy.deepcopy(before)
    after["entries"] = after_entries
    after["declared_true_number"] = f"{seen}/31"
    after["entries_hash"] = hashlib.sha256(
        lc._canon(after_entries)).hexdigest()
    after["recorded_at"] = "2026-12-25T11:00:00+08:00"
    receipt = {"set_id": "junshi-blind-v2",
               "append_id":
                   f"junshi-blind-v2-append-{record['entry']['seq']}",
               "appended_by": "deeprhys-chair",
               "appended_at": "2026-12-25T10:30:00+08:00",
               "entry": copy.deepcopy(record["entry"]),
               "before": summary(before), "after": summary(after),
               "rationale": "append validated record to ledger",
               "true_number": "0/31", "price": None,
               "supersedes": None}
    return receipt, before, after, record


def rehash(receipt):
    receipt["entry"]["entry_hash"] = lc.entry_digest(receipt["entry"])
    receipt["after"]["tail_hash"] = receipt["entry"]["entry_hash"]
    return receipt


class AppendCheck(unittest.TestCase):
    def test_none_hold(self):
        out = ac.validate(None)
        self.assertEqual(out["status"], "HOLD_NOT_APPENDED")
        self.assertEqual(out["true_number"], "0/31")
        self.assertFalse(out["appended"])
        self.assertFalse(out["flips_true_number"])

    def test_valid_first_full_cross(self):
        r, b, a, rec = make_case([], ["P1", "G1"])
        out = ac.validate(r, b, a, rec)
        self.assertEqual(out["status"], "VALID_APPEND")
        self.assertEqual(out["appended_cells"], 2)
        self.assertEqual(out["would_be_after"], "2/31")
        self.assertEqual(out["true_number"], "0/31")

    def test_valid_second_and_receipt_only(self):
        r, b, a, rec = make_case([["P1"]], ["L1"])
        self.assertEqual(ac.validate(r, b, a, rec)["status"],
                         "VALID_APPEND")
        self.assertEqual(ac.validate(r)["status"], "VALID_APPEND")
        self.assertEqual(ac.validate(r, None, a)["status"],
                         "VALID_APPEND")

    def test_exactly_one_not_batch_or_delete(self):
        r, b, a, rec = make_case([], ["P1"])
        r["after"]["entries_count"] = 2
        self.assertEqual(ac.validate(r)["status"], "INVALID")
        r, b, a, rec = make_case([["P1"]], ["G1"])
        r["after"]["entries_count"] = 1
        self.assertEqual(ac.validate(r)["status"], "INVALID")

    def test_history_rewrite_rejected(self):
        r, b, a, rec = make_case([["P1"]], ["G1"])
        a["entries"][0]["recorded_at"] = "2026-12-25T00:30:00+08:00"
        a["entries"][0]["entry_hash"] = lc.entry_digest(a["entries"][0])
        self.assertEqual(ac.validate(r, b, a)["status"], "INVALID")

    def test_tail_and_entry_mismatch(self):
        r, b, a, rec = make_case([], ["P1"])
        a["entries"][-1] = copy.deepcopy(a["entries"][-1])
        a["entries"][-1]["lit_cells"] = ["P2"]
        a["entries"][-1]["entry_hash"] = lc.entry_digest(
            a["entries"][-1])
        a["entries_hash"] = hashlib.sha256(
            lc._canon(a["entries"])).hexdigest()
        self.assertEqual(ac.validate(r, b, a)["status"], "INVALID")
        r["after"]["tail_hash"] = lc.GENESIS
        self.assertEqual(ac.validate(r)["status"], "INVALID")

    def test_already_appended_and_prior_idempotent(self):
        r, b, a, rec = make_case([["P1"]], ["G1"])
        # 同一条目已在 before: 用 after 当 before 冒充重追加
        self.assertEqual(ac.validate(r, a)["status"],
                         "ALREADY_APPENDED")
        prior = [{"append_id": r["append_id"],
                  "entry_hash": r["entry"]["entry_hash"]}]
        self.assertEqual(
            ac.validate(r, prior_appends=prior)["status"],
            "ALREADY_APPENDED")
        prior[0]["entry_hash"] = f"{7:064x}"
        self.assertEqual(
            ac.validate(r, prior_appends=prior)["status"], "INVALID")

    def test_summary_drift(self):
        r, b, a, rec = make_case([], ["P1"])
        r["before"]["entries_hash"] = f"{9:064x}"
        self.assertEqual(ac.validate(r, b, a)["status"], "INVALID")
        r, b, a, rec = make_case([], ["P1"])
        r["after"]["declared_true_number"] = "31/31"
        self.assertEqual(ac.validate(r)["status"], "INVALID")

    def test_invented_claimed_and_relight(self):
        r, b, a, rec = make_case([["P1"]], ["G1"])
        r["entry"]["claimed_after"] = "31/31"
        r["after"]["declared_true_number"] = "31/31"
        self.assertEqual(ac.validate(rehash(r))["status"], "INVALID")
        r, b, a, rec = make_case([["P1"]], ["P1"])
        self.assertEqual(ac.validate(r, b, a)["status"], "INVALID")

    def test_time_actor_id(self):
        r, b, a, rec = make_case([], ["P1"])
        r["appended_at"] = r["entry"]["recorded_at"]
        self.assertEqual(ac.validate(r)["status"], "INVALID")
        r, b, a, rec = make_case([], ["P1"])
        r["appended_by"] = "liudi-seat"
        self.assertEqual(ac.validate(r)["status"], "INVALID")
        r, b, a, rec = make_case([], ["P1"])
        r["append_id"] = "junshi-blind-v2-append-9"
        self.assertEqual(ac.validate(r)["status"], "INVALID")

    def test_record_mismatch(self):
        r, b, a, rec = make_case([], ["P1"])
        rec2 = make_record(b, ["P2"])
        self.assertEqual(ac.validate(r, b, a, rec2)["status"],
                         "INVALID")

    def test_cells_universe_order(self):
        for cells in (["Z9"], ["G1", "P1"], ["P1", "P1"], []):
            r, b, a, rec = make_case([], cells)
            self.assertEqual(ac.validate(r)["status"], "INVALID", cells)

    def test_price_synthetic_flips_placeholder(self):
        muts = (lambda r: r.update(price=1),
                lambda r: r.update(synthetic=True),
                lambda r: r.update(true_number="1/31"),
                lambda r: r.update(flips_true_number=True),
                lambda r: r.update(rationale="待定"))
        for mut in muts:
            r, b, a, rec = make_case([], ["P1"])
            mut(r)
            self.assertEqual(ac.validate(r)["status"], "INVALID")

    def test_credential_rejected_no_echo_and_no_network(self):
        r, b, a, rec = make_case([], ["P1"])
        r["entry"]["token"] = "x"
        out = ac.validate(r)
        self.assertEqual(out["status"], "INVALID")
        self.assertNotIn('"x"', json.dumps(out))
        src = Path(ac.__file__).read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        self.assertEqual(ac.CELLS, lc.CELLS)
        self.assertEqual(len(ac.CELLS), 31)


if __name__ == "__main__":
    unittest.main()
