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
from ledger_check import GENESIS_PREV, check_ledger, entry_digest

ITEMS = ("top1_not_worse", "cross_lang_top1", "refusal_far_zero",
         "timeliness_numeric")


def good_closure():
    return {
        "price": None,
        "closure_id": "semantic-contrast100-close-1",
        "decision": "closed", "closed": True,
        "ledger_closed": True, "closer": "deeprhys-chair",
        "collector": "liudi-seat", "seal_holder": "sentinel",
        "scorer": "scorer-seat", "judge": "judge-seat",
        "scope": "semantic_contrast100_only",
        "rationale": "过线四项全过且指挥官已验收，销语义账",
        "true_number_before": "0/68",
        "true_number_after": "closed",
        "contrast_before": "0/100", "contrast_after": "100/100",
        "acceptance_decision": "accepted",
        "pass_verdict": "pass",
        "pass_items": {name: "pass" for name in ITEMS},
        "acceptance_hash": "e" * 64, "pass_table_hash": "d" * 64,
        "blind_result_hash": "a" * 64, "unblind_hash": "b" * 64,
        "gold_hash": "c" * 64,
        "unblinded_at": "2026-12-24T11:00:00+08:00",
        "judged_at": "2026-12-24T12:00:00+08:00",
        "accepted_at": "2026-12-24T13:00:00+08:00",
        "closed_at": "2026-12-24T14:00:00+08:00",
    }


def seal(entry):
    entry["entry_hash"] = entry_digest(entry)
    return entry


def other_entry():
    return seal({
        "seq": 1, "entry_id": "semantic-ledger-entry-1",
        "item": "junshi_blind", "recorded_by": "deeprhys-chair",
        "recorded_at": "2026-12-24T10:00:00+08:00",
        "prev_entry_hash": GENESIS_PREV,
        "rationale": "军师盲测登记入账",
    })


def closing_entry(prev_hash, seq=2):
    return seal({
        "seq": seq, "entry_id": f"semantic-ledger-entry-{seq}",
        "item": "semantic_contrast100",
        "closure_decision": "closed",
        "recorded_by": "deeprhys-chair",
        "collector": "liudi-seat", "seal_holder": "sentinel",
        "scorer": "scorer-seat", "judge": "judge-seat",
        "rationale": "销账登记有效，主席亲手入账翻语义账",
        "true_number_before": "0/68",
        "true_number_after": "closed",
        "contrast_before": "0/100", "contrast_after": "100/100",
        "closure_hash": "f" * 64,
        "closed_at": "2026-12-24T14:00:00+08:00",
        "recorded_at": "2026-12-24T15:00:00+08:00",
        "prev_entry_hash": prev_hash,
    })


def good():
    first = other_entry()
    return {"price": None,
            "entries": [first,
                        closing_entry(first["entry_hash"])]}


class LedgerCheckTest(unittest.TestCase):
    def test_good_chain(self):
        r = check_ledger(good())
        self.assertEqual(r["verdict"], "ledger_valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["closing_entries"], 1)

    def test_not_recorded_and_synthetic(self):
        self.assertEqual(check_ledger(None)["verdict"],
                         "not_recorded")
        self.assertEqual(
            check_ledger({"price": None, "entries": []})["verdict"],
            "not_recorded")
        rec = good()
        rec["synthetic"] = True
        self.assertEqual(check_ledger(rec)["verdict"],
                         "synthetic_not_counted")

    def test_tamper_breaks_digest_and_link(self):
        rec = good()
        rec["entries"][0]["rationale"] = "改过的历史"
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")
        rec = good()
        rec["entries"] = rec["entries"][::-1]
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")
        rec = good()
        rec["entries"] = rec["entries"][1:]
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")

    def test_seq_gap_and_duplicate_id(self):
        rec = good()
        rec["entries"][1]["seq"] = 3
        rec["entries"][1] = seal(
            {k: v for k, v in rec["entries"][1].items()
             if k != "entry_hash"})
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")
        rec = good()
        rec["entries"][1]["entry_id"] = "semantic-ledger-entry-1"
        rec["entries"][1] = seal(
            {k: v for k, v in rec["entries"][1].items()
             if k != "entry_hash"})
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")

    def test_exactly_one_closing(self):
        rec = {"price": None, "entries": [other_entry()]}
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")
        rec = good()
        third = closing_entry(rec["entries"][1]["entry_hash"],
                              seq=3)
        third["recorded_at"] = "2026-12-24T16:00:00+08:00"
        rec["entries"].append(seal(
            {k: v for k, v in third.items()
             if k != "entry_hash"}))
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")

    def test_transition_pinned_and_decision(self):
        for field, value in (
                ("true_number_before", "1/68"),
                ("true_number_after", "68/68"),
                ("contrast_before", "50/100"),
                ("contrast_after", "99/100"),
                ("closure_decision", "pending")):
            rec = good()
            entry = dict(rec["entries"][1])
            entry[field] = value
            rec["entries"][1] = seal(
                {k: v for k, v in entry.items()
                 if k != "entry_hash"})
            self.assertEqual(check_ledger(rec)["verdict"],
                             "invalid", field)

    def test_other_item_must_not_claim_transition(self):
        rec = good()
        first = dict(rec["entries"][0])
        first["contrast_after"] = "100/100"
        rec["entries"][0] = seal(
            {k: v for k, v in first.items()
             if k != "entry_hash"})
        rec["entries"][1]["prev_entry_hash"] = \
            rec["entries"][0]["entry_hash"]
        rec["entries"][1] = seal(
            {k: v for k, v in rec["entries"][1].items()
             if k != "entry_hash"})
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")

    def test_recorder_seat_separation(self):
        rec = good()
        entry = dict(rec["entries"][1])
        entry["recorded_by"] = "liudi-seat"
        rec["entries"][1] = seal(
            {k: v for k, v in entry.items()
             if k != "entry_hash"})
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")
        for seat in ("collector", "seal_holder", "scorer",
                     "judge"):
            rec = good()
            entry = dict(rec["entries"][1])
            entry[seat] = "deeprhys-chair"
            rec["entries"][1] = seal(
                {k: v for k, v in entry.items()
                 if k != "entry_hash"})
            self.assertEqual(check_ledger(rec)["verdict"],
                             "invalid", seat)

    def test_timing_strict(self):
        for recorded in ("2026-12-24T14:00:00+08:00",
                         "2026-12-24T13:30:00+08:00",
                         "2026-12-24T15:00:00"):
            rec = good()
            entry = dict(rec["entries"][1])
            entry["recorded_at"] = recorded
            rec["entries"][1] = seal(
                {k: v for k, v in entry.items()
                 if k != "entry_hash"})
            self.assertEqual(check_ledger(rec)["verdict"],
                             "invalid", recorded)
        rec = good()
        entry = dict(rec["entries"][1])
        entry["recorded_at"] = "2026-12-24T09:00:00+08:00"
        rec["entries"][1] = seal(
            {k: v for k, v in entry.items()
             if k != "entry_hash"})
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")

    def test_price_credentials_no_echo(self):
        rec = good()
        rec["price"] = 9
        self.assertEqual(check_ledger(rec)["verdict"], "invalid")
        rec = good()
        rec["nested"] = {"api_key": "should-not-echo"}
        r = check_ledger(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_closure_cross_check(self):
        closure = good_closure()
        r = check_ledger(good(), closure_record=closure)
        self.assertEqual(r["verdict"], "ledger_valid", r["errors"])
        bad = copy.deepcopy(closure)
        bad["decision"] = "pending"
        self.assertEqual(
            check_ledger(good(), closure_record=bad)["verdict"],
            "invalid")
        drift = copy.deepcopy(closure)
        drift["closed_at"] = "2026-12-24T14:30:00+08:00"
        self.assertEqual(
            check_ledger(good(), closure_record=drift)["verdict"],
            "invalid")
        sha = hashlib.sha256(
            json.dumps(closure).encode()).hexdigest()
        rec = good()
        entry = dict(rec["entries"][1])
        entry["closure_hash"] = sha
        rec["entries"][1] = seal(
            {k: v for k, v in entry.items()
             if k != "entry_hash"})
        self.assertEqual(
            check_ledger(rec, closure_record=closure,
                         closure_sha256=sha)["verdict"],
            "ledger_valid")
        self.assertEqual(
            check_ledger(good(), closure_record=closure,
                         closure_sha256=sha)["verdict"],
            "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run(
            [sys.executable, str(here / "ledger_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("not_recorded", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            led_p = Path(td) / "ledger.json"
            clo_p = Path(td) / "close.json"
            clo_raw = json.dumps(good_closure()).encode()
            clo_p.write_bytes(clo_raw)
            rec = good()
            entry = dict(rec["entries"][1])
            entry["closure_hash"] = hashlib.sha256(
                clo_raw).hexdigest()
            rec["entries"][1] = seal(
                {k: v for k, v in entry.items()
                 if k != "entry_hash"})
            led_p.write_text(json.dumps(rec), encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "ledger_check.py"),
                 str(led_p), "--closure", str(clo_p)],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout)
            self.assertIn("ledger_valid", out.stdout)
            bad_p = Path(td) / "bad.json"
            bad_p.write_text("{nope", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "ledger_check.py"),
                 str(bad_p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
