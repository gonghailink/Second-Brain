#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from append_check import check_append, ledger_digest
from ledger_check import GENESIS_PREV
from test_ledger_check import closing_entry, other_entry


def fixtures():
    first = other_entry()
    cand = closing_entry(first["entry_hash"], seq=2)
    before = {"price": None, "entries": [first]}
    after = {"price": None, "entries": [first, cand]}
    receipt = {
        "append_id": "semantic-append-1",
        "item": "semantic_contrast100",
        "entry_id": cand["entry_id"],
        "entry_hash": cand["entry_hash"],
        "before_entries": 1, "after_entries": 2,
        "before_tail_hash": first["entry_hash"],
        "after_tail_hash": cand["entry_hash"],
        "before_ledger_hash": ledger_digest(before["entries"]),
        "after_ledger_hash": ledger_digest(after["entries"]),
        "appended_by": "deeprhys-chair",
        "collector": "liudi-seat", "seal_holder": "sentinel",
        "scorer": "scorer-seat", "judge": "judge-seat",
        "rationale": "主席亲手追加销账条目，历史不改",
        "true_number_before": "0/68",
        "true_number_after": "closed",
        "contrast_before": "0/100", "contrast_after": "100/100",
        "recorded_at": cand["recorded_at"],
        "appended_at": "2026-12-24T16:00:00+08:00",
        "price": None,
    }
    return receipt, before, after, cand


class AppendCheckTest(unittest.TestCase):
    def test_valid_append_receipt_full_cross_check(self):
        receipt, before, after, cand = fixtures()
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "append_valid", r["errors"])
        self.assertFalse(r["append_performed_by_tool"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_none_and_synthetic(self):
        self.assertEqual(check_append(None)["verdict"],
                         "not_appended")
        r = check_append({"synthetic": True})
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_exactly_one_and_tail_rules(self):
        receipt, before, after, cand = fixtures()
        receipt["after_entries"] = 3
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        receipt, before, after, cand = fixtures()
        receipt["after_tail_hash"] = "a" * 64
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("after_tail" in e
                            for e in r["errors"]))

    def test_history_rewrite_rejected(self):
        receipt, before, after, cand = fixtures()
        after = copy.deepcopy(after)
        after["entries"][0]["rationale"] = "篡改历史"
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("rewrites" in e or "after_ledger" in e
                            for e in r["errors"]))

    def test_ledger_digest_drift_rejected(self):
        receipt, before, after, cand = fixtures()
        receipt["before_ledger_hash"] = "b" * 64
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("before_ledger_hash" in e
                            for e in r["errors"]))

    def test_already_appended_idempotent(self):
        receipt, before, after, cand = fixtures()
        r = check_append(receipt, after, after, cand)
        self.assertEqual(r["verdict"], "already_appended")
        r = check_append(receipt, before, after, cand,
                         prior_appends=[copy.deepcopy(receipt)])
        self.assertEqual(r["verdict"], "already_appended")
        other = copy.deepcopy(receipt)
        other["append_id"] = "semantic-append-2"
        r = check_append(receipt, before, after, cand,
                         prior_appends=[other])
        self.assertEqual(r["verdict"], "invalid")

    def test_timing_separate_acts(self):
        receipt, before, after, cand = fixtures()
        receipt["appended_at"] = receipt["recorded_at"]
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        receipt, before, after, cand = fixtures()
        receipt["appended_at"] = "2026-12-24T16:00:00"
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")

    def test_pinned_transition_appender_and_flip_claim(self):
        receipt, before, after, cand = fixtures()
        receipt["true_number_after"] = "68/68"
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        receipt, before, after, cand = fixtures()
        receipt["appended_by"] = "liudi-seat"
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        receipt, before, after, cand = fixtures()
        receipt["flips_true_number"] = True
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")

    def test_genesis_before_tail(self):
        cand = closing_entry(GENESIS_PREV, seq=1)
        before = {"price": None, "entries": []}
        after = {"price": None, "entries": [cand]}
        receipt, _, _, _ = fixtures()
        receipt.update({
            "entry_id": cand["entry_id"],
            "entry_hash": cand["entry_hash"],
            "before_entries": 0, "after_entries": 1,
            "before_tail_hash": GENESIS_PREV,
            "after_tail_hash": cand["entry_hash"],
            "before_ledger_hash": ledger_digest([]),
            "after_ledger_hash": ledger_digest([cand]),
        })
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "append_valid", r["errors"])

    def test_candidate_drift_and_invalid_candidate(self):
        receipt, before, after, cand = fixtures()
        cand = copy.deepcopy(cand)
        cand["rationale"] = "改过没重算"
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")

    def test_forbidden_and_price_no_echo(self):
        receipt, before, after, cand = fixtures()
        receipt["api_key"] = "should-not-echo"
        receipt["price"] = 9
        r = check_append(receipt, before, after, cand)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cli_exit_codes(self):
        receipt, before, after, cand = fixtures()
        here = Path(__file__).parent
        with tempfile.TemporaryDirectory() as td:
            paths = {}
            for name, obj in (("receipt", receipt),
                              ("before", before),
                              ("after", after), ("cand", cand)):
                p = Path(td) / f"{name}.json"
                p.write_text(json.dumps(obj))
                paths[name] = p
            ok = subprocess.run(
                [sys.executable, str(here / "append_check.py"),
                 str(paths["receipt"]),
                 "--before", str(paths["before"]),
                 "--after", str(paths["after"]),
                 "--candidate", str(paths["cand"])],
                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout)
            self.assertIn("append_valid", ok.stdout)
            none = subprocess.run(
                [sys.executable, str(here / "append_check.py")],
                capture_output=True, text=True)
            self.assertEqual(none.returncode, 1)
            self.assertIn("not_appended", none.stdout)
            bad = subprocess.run(
                [sys.executable, str(here / "append_check.py"),
                 str(Path(td) / "missing.json")],
                capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)


if __name__ == "__main__":
    unittest.main()
