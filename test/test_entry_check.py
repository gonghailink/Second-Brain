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
from entry_check import check_entry
from ledger_check import GENESIS_PREV, entry_digest
from test_ledger_check import closing_entry, good_closure, other_entry


def reseal(entry):
    entry.pop("entry_hash", None)
    entry["entry_hash"] = entry_digest(entry)
    return entry


def ledger_with_other():
    return {"price": None, "entries": [other_entry()]}


def candidate_on_other():
    first = other_entry()
    return closing_entry(first["entry_hash"], seq=2)


class EntryCheckTest(unittest.TestCase):
    def test_valid_append_onto_other_item_chain(self):
        r = check_entry(candidate_on_other(), ledger_with_other())
        self.assertEqual(r["verdict"], "entry_valid", r["errors"])
        self.assertFalse(r["appended"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["would_be_seq"], 2)

    def test_valid_genesis_on_empty_ledger(self):
        cand = closing_entry(GENESIS_PREV, seq=1)
        r = check_entry(cand, {"price": None, "entries": []})
        self.assertEqual(r["verdict"], "entry_valid", r["errors"])
        r2 = check_entry(cand, None)
        self.assertEqual(r2["verdict"], "entry_valid", r2["errors"])

    def test_none_proposed_and_synthetic(self):
        r = check_entry(None)
        self.assertEqual(r["verdict"], "not_proposed")
        self.assertEqual(r["true_number"], "0/68")
        r = check_entry({"synthetic": True})
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_seq_and_prev_must_extend_tail(self):
        cand = candidate_on_other()
        cand["seq"] = 3
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("seq" in e for e in r["errors"]))
        cand = candidate_on_other()
        cand["prev_entry_hash"] = GENESIS_PREV
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("prev_entry_hash" in e
                            for e in r["errors"]))

    def test_hash_must_recompute(self):
        cand = candidate_on_other()
        cand["rationale"] = "改过内容没重算哈希"
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("recomputed" in e for e in r["errors"]))

    def test_broken_existing_chain_stops_append(self):
        ledger = ledger_with_other()
        ledger["entries"][0]["rationale"] = "篡改历史"
        r = check_entry(candidate_on_other(), ledger)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("existing chain broken" in e
                            for e in r["errors"]))

    def test_already_recorded_idempotent(self):
        cand = candidate_on_other()
        ledger = {"price": None,
                  "entries": [other_entry(), cand]}
        r = check_entry(copy.deepcopy(cand), ledger)
        self.assertEqual(r["verdict"], "already_recorded")
        self.assertEqual(r["existing_seq"], 2)
        self.assertFalse(r["appended"])

    def test_no_reclose_when_item_already_recorded(self):
        first = other_entry()
        recorded = closing_entry(first["entry_hash"], seq=2)
        ledger = {"price": None, "entries": [first, recorded]}
        again = closing_entry(recorded["entry_hash"], seq=3)
        again["recorded_at"] = "2026-12-24T16:00:00+08:00"
        reseal(again)
        r = check_entry(again, ledger)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("already has" in e for e in r["errors"]))

    def test_timing_separate_acts_and_after_tail(self):
        cand = candidate_on_other()
        cand["recorded_at"] = cand["closed_at"]
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        cand = candidate_on_other()
        cand["recorded_at"] = "2026-12-24T09:00:00+08:00"
        cand["closed_at"] = "2026-12-24T08:00:00+08:00"
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("tail" in e for e in r["errors"]))

    def test_pinned_transition_recorder_and_seats(self):
        cand = candidate_on_other()
        cand["true_number_after"] = "68/68"
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        cand = candidate_on_other()
        cand["recorded_by"] = "liudi-seat"
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        cand = candidate_on_other()
        cand["collector"] = "deeprhys-chair"
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("collector" in e for e in r["errors"]))

    def test_closure_cross_check_and_drift(self):
        closure = good_closure()
        raw = json.dumps(closure, ensure_ascii=False).encode()
        sha = hashlib.sha256(raw).hexdigest()
        cand = candidate_on_other()
        cand["closure_hash"] = sha
        reseal(cand)
        r = check_entry(cand, ledger_with_other(), closure, sha)
        self.assertEqual(r["verdict"], "entry_valid", r["errors"])
        drift = copy.deepcopy(cand)
        drift["closure_hash"] = "f" * 64
        reseal(drift)
        r = check_entry(drift, ledger_with_other(), closure, sha)
        self.assertEqual(r["verdict"], "invalid")

    def test_forbidden_and_price_no_echo(self):
        cand = candidate_on_other()
        cand["api_key"] = "should-not-echo"
        cand["price"] = 9
        reseal(cand)
        r = check_entry(cand, ledger_with_other())
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        with tempfile.TemporaryDirectory() as td:
            cand_p = Path(td) / "cand.json"
            led_p = Path(td) / "ledger.json"
            cand_p.write_text(json.dumps(candidate_on_other()))
            led_p.write_text(json.dumps(ledger_with_other()))
            ok = subprocess.run(
                [sys.executable, str(here / "entry_check.py"),
                 str(cand_p), "--ledger", str(led_p)],
                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout)
            self.assertIn("entry_valid", ok.stdout)
            none = subprocess.run(
                [sys.executable, str(here / "entry_check.py")],
                capture_output=True, text=True)
            self.assertEqual(none.returncode, 1)
            self.assertIn("not_proposed", none.stdout)
            bad = subprocess.run(
                [sys.executable, str(here / "entry_check.py"),
                 str(Path(td) / "missing.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
