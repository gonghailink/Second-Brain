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
from accept_check import check_accept

ITEMS = ("top1_not_worse", "cross_lang_top1", "refusal_far_zero",
         "timeliness_numeric")


def good_pass():
    return {
        "price": None, "threshold": 0.40, "judge": "deeprhys-chair",
        "collector": "liudi-seat", "seal_holder": "sentinel",
        "scorer": "scorer-seat",
        "blind_result_hash": "a" * 64, "unblind_hash": "b" * 64,
        "gold_hash": "c" * 64,
        "blind_scored_at": "2026-12-24T10:00:00+08:00",
        "unblinded_at": "2026-12-24T11:00:00+08:00",
        "judged_at": "2026-12-24T12:00:00+08:00",
        "mapping": {"A": "ours", "B": "contrast"}, "ours_label": "A",
        "gold_questions": 100, "answerable": 62, "refusal": 10,
        "excluded_missing_corpus": [f"q{i}" for i in range(28)],
        "commander_acceptance": "pending",
        "items": {
            "top1_not_worse": {"ours_top1": 50, "contrast_top1": 52,
                               "answerable": 62, "gap": 2,
                               "tolerance": 2, "verdict": "pass"},
            "cross_lang_top1": {"hits": 12, "total": 20, "rate": 0.6,
                                "min_rate": 0.6, "verdict": "pass"},
            "refusal_far_zero": {"false_accepts": 0, "total": 10,
                                 "far": 0.0, "max_far": 0.0,
                                 "verdict": "pass"},
            "timeliness_numeric": {
                "checked": True, "verdict": "pass",
                "rows": [
                    {"qid": "q90", "kind": "timeliness",
                     "date": "2026-12-01", "unit": "day",
                     "verdict": "pass"},
                    {"qid": "q91", "kind": "numeric",
                     "date": "2026-Q3", "unit": "USD bn",
                     "verdict": "pass"}]},
        },
        "verdict": "pass",
    }


def good():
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
             "note": "亲手复算 gap=2 在容差内"},
            {"item": "refusal_far_zero", "result": "pass",
             "checked_by": "deeprhys-chair",
             "note": "抽看拒答行无误收"}],
        "unblinded_at": "2026-12-24T11:00:00+08:00",
        "judged_at": "2026-12-24T12:00:00+08:00",
        "accepted_at": "2026-12-24T13:00:00+08:00",
    }


class AcceptCheckTest(unittest.TestCase):
    def test_good_acceptance(self):
        r = check_accept(good())
        self.assertEqual(r["verdict"], "acceptance_valid",
                         r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_not_accepted_pending_synthetic(self):
        self.assertEqual(check_accept(None)["verdict"],
                         "not_accepted")
        rec = good()
        rec["decision"] = "pending"
        rec.pop("accepted_at")
        self.assertEqual(check_accept(rec)["verdict"],
                         "not_accepted")
        rec["accepted_at"] = "2026-12-24T13:00:00+08:00"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["synthetic"] = True
        self.assertEqual(check_accept(rec)["verdict"],
                         "synthetic_not_counted")

    def test_only_commander_accepts(self):
        for who in ("liudi-seat", "sentinel", "scorer-seat", None):
            rec = good(); rec["acceptor"] = who
            self.assertEqual(check_accept(rec)["verdict"],
                             "invalid", who)
        rec = good(); rec["collector"] = "deeprhys-chair"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_cannot_accept_non_pass(self):
        rec = good(); rec["pass_verdict"] = "pending"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good()
        rec["pass_items"]["cross_lang_top1"] = "pending"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["pass_items"].pop("refusal_far_zero")
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_rejection_valid_with_reason(self):
        rec = good()
        rec.update(decision="rejected", pass_verdict="fail")
        rec["pass_items"]["top1_not_worse"] = "fail"
        rec.pop("spot_checks")
        r = check_accept(rec)
        self.assertEqual(r["verdict"], "acceptance_valid",
                         r["errors"])
        rec["rationale"] = "TODO"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_spot_checks_required_and_personal(self):
        rec = good(); rec["spot_checks"] = []
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good()
        rec["spot_checks"][0]["checked_by"] = "liudi-seat"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["spot_checks"][0]["result"] = "fail"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good()
        rec["spot_checks"].append(dict(rec["spot_checks"][0]))
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_timing_separate_act(self):
        rec = good()
        rec["accepted_at"] = "2026-12-24T12:00:00+08:00"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good()
        rec["accepted_at"] = "2026-12-24T11:30:00+08:00"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["accepted_at"] = "2026-12-24T13:00:00"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_acceptance_is_not_closure(self):
        for field in ("flips_true_number", "closed",
                      "ledger_closed"):
            rec = good(); rec[field] = True
            self.assertEqual(check_accept(rec)["verdict"],
                             "invalid", field)
        rec = good(); rec["true_number"] = "68/68"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["scope"] = "all_true_numbers"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_hashes_distinct_and_shaped(self):
        rec = good(); rec["pass_table_hash"] = "a" * 64
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["gold_hash"] = "XYZ"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good(); rec["acceptance_id"] = "accept-1"
        self.assertEqual(check_accept(rec)["verdict"], "invalid")
        rec = good()
        rec["supersedes"] = rec["acceptance_id"]
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_credential_fields_rejected_without_echo(self):
        rec = good(); rec["api_key"] = "should-not-echo"
        r = check_accept(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))
        rec = good(); rec["price"] = 9
        self.assertEqual(check_accept(rec)["verdict"], "invalid")

    def test_cross_check_pass_table(self):
        table = good_pass()
        raw = json.dumps(table, ensure_ascii=False).encode()
        sha = hashlib.sha256(raw).hexdigest()
        rec = good(); rec["pass_table_hash"] = sha
        r = check_accept(rec, pass_record=table,
                         pass_table_sha256=sha)
        self.assertEqual(r["verdict"], "acceptance_valid",
                         r["errors"])
        drift = copy.deepcopy(table)
        drift["items"]["top1_not_worse"]["verdict"] = "fail"
        r = check_accept(rec, pass_record=drift,
                         pass_table_sha256=sha)
        self.assertEqual(r["verdict"], "invalid")
        r = check_accept(rec, pass_record=table,
                         pass_table_sha256="e" * 64)
        self.assertEqual(r["verdict"], "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        run = subprocess.run(
            [sys.executable, "-B", str(here / "accept_check.py")],
            capture_output=True, text=True)
        self.assertEqual(run.returncode, 1)
        self.assertIn("not_accepted", run.stdout)
        with tempfile.TemporaryDirectory() as td:
            table = good_pass()
            raw = json.dumps(table, ensure_ascii=False).encode()
            rec = good()
            rec["pass_table_hash"] = hashlib.sha256(
                raw).hexdigest()
            rp = Path(td) / "accept.json"
            tp = Path(td) / "pass.json"
            rp.write_text(json.dumps(rec, ensure_ascii=False))
            tp.write_bytes(raw)
            run = subprocess.run(
                [sys.executable, "-B",
                 str(here / "accept_check.py"), str(rp),
                 "--pass-table", str(tp)],
                capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout)
            self.assertIn("acceptance_valid", run.stdout)
            bad = Path(td) / "bad.json"
            bad.write_text("{nope")
            run = subprocess.run(
                [sys.executable, "-B",
                 str(here / "accept_check.py"), str(bad)],
                capture_output=True, text=True)
            self.assertEqual(run.returncode, 2)


if __name__ == "__main__":
    unittest.main()
