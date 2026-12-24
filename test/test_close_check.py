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
from close_check import check_close

ITEMS = ("top1_not_worse", "cross_lang_top1", "refusal_far_zero",
         "timeliness_numeric")


def good_acceptance():
    return {
        "price": None,
        "acceptance_id": "semantic-contrast100-accept-1",
        "decision": "accepted", "acceptor": "deeprhys-chair",
        "collector": "liudi-seat", "seal_holder": "sentinel",
        "scorer": "scorer-seat",
        "scope": "semantic_contrast100_only",
        "rationale": "四项复算与抽验一致，验收过线判定表",
        "pass_table_hash": "d" * 64,
        "blind_result_hash": "a" * 64, "unblind_hash": "b" * 64,
        "gold_hash": "c" * 64,
        "pass_verdict": "pass",
        "pass_items": {name: "pass" for name in ITEMS},
        "spot_checks": [
            {"item": "top1_not_worse", "result": "pass",
             "checked_by": "deeprhys-chair",
             "note": "亲手复算 gap=2 在容差内"}],
        "unblinded_at": "2026-12-24T11:00:00+08:00",
        "judged_at": "2026-12-24T12:00:00+08:00",
        "accepted_at": "2026-12-24T13:00:00+08:00",
    }


def good():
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


class CloseCheckTest(unittest.TestCase):
    def test_good_closure(self):
        r = check_close(good())
        self.assertEqual(r["verdict"], "closure_valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_not_closed_pending_synthetic(self):
        self.assertEqual(check_close(None)["verdict"], "not_closed")
        rec = {"decision": "pending", "price": None}
        self.assertEqual(check_close(rec)["verdict"], "not_closed")
        rec["closed"] = True
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["synthetic"] = True
        self.assertEqual(check_close(rec)["verdict"],
                         "synthetic_not_counted")

    def test_no_acceptance_no_close(self):
        for decision in ("rejected", "pending", None):
            rec = good()
            rec["acceptance_decision"] = decision
            self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["pass_verdict"] = "fail"
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["pass_items"]["refusal_far_zero"] = "pending"
        self.assertEqual(check_close(rec)["verdict"], "invalid")

    def test_half_claim_and_transition_pinned(self):
        for field in ("closed", "ledger_closed"):
            rec = good()
            rec[field] = False
            self.assertEqual(check_close(rec)["verdict"], "invalid")
        for field, value in (
                ("true_number_before", "1/68"),
                ("true_number_after", "68/68"),
                ("contrast_before", "50/100"),
                ("contrast_after", "99/100")):
            rec = good()
            rec[field] = value
            self.assertEqual(check_close(rec)["verdict"], "invalid",
                             field)

    def test_closer_seat_separation(self):
        rec = good()
        rec["closer"] = "liudi-seat"
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        for seat in ("collector", "seal_holder", "scorer", "judge"):
            rec = good()
            rec[seat] = "deeprhys-chair"
            self.assertEqual(check_close(rec)["verdict"], "invalid",
                             seat)

    def test_timing_strict(self):
        rec = good()
        rec["closed_at"] = rec["accepted_at"]
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["closed_at"] = "2026-12-24T12:30:00+08:00"
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["closed_at"] = "2026-12-24T14:00:00"
        self.assertEqual(check_close(rec)["verdict"], "invalid")

    def test_hashes_distinct_and_shape(self):
        rec = good()
        rec["acceptance_hash"] = rec["pass_table_hash"]
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["gold_hash"] = "XYZ"
        self.assertEqual(check_close(rec)["verdict"], "invalid")

    def test_single_closure(self):
        rec = good()
        rec["other_closure_ids"] = ["semantic-contrast100-close-1"]
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["supersedes"] = rec["closure_id"]
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["closure_id"] = "close-1"
        self.assertEqual(check_close(rec)["verdict"], "invalid")

    def test_scope_rationale_price_credentials(self):
        rec = good()
        rec["scope"] = "everything"
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["rationale"] = "待补"
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["price"] = 9
        self.assertEqual(check_close(rec)["verdict"], "invalid")
        rec = good()
        rec["nested"] = {"api_key": "should-not-echo"}
        r = check_close(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_acceptance_cross_check(self):
        acc = good_acceptance()
        r = check_close(good(), acceptance_record=acc)
        self.assertEqual(r["verdict"], "closure_valid", r["errors"])
        bad = copy.deepcopy(acc)
        bad["decision"] = "rejected"
        self.assertEqual(
            check_close(good(), acceptance_record=bad)["verdict"],
            "invalid")
        drift = copy.deepcopy(acc)
        drift["accepted_at"] = "2026-12-24T13:30:00+08:00"
        self.assertEqual(
            check_close(good(), acceptance_record=drift)["verdict"],
            "invalid")
        sha = hashlib.sha256(
            json.dumps(acc).encode()).hexdigest()
        rec = good()
        rec["acceptance_hash"] = sha
        self.assertEqual(
            check_close(rec, acceptance_record=acc,
                        acceptance_sha256=sha)["verdict"],
            "closure_valid")
        self.assertEqual(
            check_close(good(), acceptance_record=acc,
                        acceptance_sha256=sha)["verdict"],
            "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        out = subprocess.run(
            [sys.executable, str(here / "close_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("not_closed", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            rec_p = Path(td) / "close.json"
            acc_p = Path(td) / "accept.json"
            acc_raw = json.dumps(good_acceptance()).encode()
            acc_p.write_bytes(acc_raw)
            rec = good()
            rec["acceptance_hash"] = hashlib.sha256(
                acc_raw).hexdigest()
            rec_p.write_text(json.dumps(rec), encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "close_check.py"),
                 str(rec_p), "--acceptance", str(acc_p)],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout)
            self.assertIn("closure_valid", out.stdout)
            bad_p = Path(td) / "bad.json"
            bad_p.write_text("{nope", encoding="utf-8")
            out = subprocess.run(
                [sys.executable, str(here / "close_check.py"),
                 str(bad_p)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
