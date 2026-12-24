#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from score_check import check_score

H = lambda c: c * 64


def label(submitted=3, missing=(), top1=1, top5=2, cross_hits=1,
          false_accepts=0):
    return {"submitted": submitted, "missing": list(missing),
            "answerable": 2, "top1_hits": top1, "top1_rate": top1 / 2,
            "top5_hits": top5, "top5_rate": top5 / 2,
            "cross_lang_total": 1, "cross_lang_top1_hits": cross_hits,
            "cross_lang_top1_rate": float(cross_hits),
            "refusal_total": 1, "false_accepts": false_accepts,
            "far": float(false_accepts)}


def record():
    return {"scored_at": "2026-12-24T19:00:00+08:00",
            "sealed_at": "2026-12-24T18:00:00+08:00",
            "scorer": "scorer-seat", "collector": "collector-seat",
            "seal_holder": "sentinel", "judge": "judge-seat",
            "blind_package_hash": H("a"), "gold_hash": H("b"),
            "result_hash": H("c"), "threshold": 0.40, "price": None,
            "gold_questions": 4, "answerable": 2, "refusal": 1,
            "excluded_missing_corpus": ["Q04"],
            "per_label": {"A": label(), "B": label(top1=1, top5=1,
                                                   cross_hits=0)},
            "top1_gap": 0,
            "per_question_top1": {"A": 1, "B": 1, "tie": 0, "neither": 0},
            "complete": True, "verdict": "pending_unblind"}


class ScoreCheckTest(unittest.TestCase):
    def check(self, rec, blind=None):
        return check_score(rec, blind, expected=4)

    def test_complete_record_score_ready_never_pass(self):
        r = self.check(record())
        self.assertEqual(r["verdict"], "score_ready", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_no_record_not_scored_and_synthetic(self):
        self.assertEqual(check_score(None)["verdict"], "not_scored")
        rec = record()
        rec["synthetic"] = True
        self.assertEqual(self.check(rec)["verdict"],
                         "synthetic_not_counted")

    def test_threshold_drift_invalid(self):
        rec = record()
        rec["threshold"] = 0.35
        r = self.check(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("frozen 0.40" in e for e in r["errors"]))

    def test_scorer_seat_separation(self):
        for seat in ("collector", "seal_holder", "judge"):
            rec = record()
            rec[seat] = "scorer-seat"
            self.assertEqual(self.check(rec)["verdict"], "invalid", seat)

    def test_identity_and_credential_fields_rejected_no_echo(self):
        rec = record()
        rec["mapping"] = {"A": "ours"}
        rec["api_key"] = "do-not-echo-this"
        r = self.check(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("do-not-echo-this", json.dumps(r))

    def test_timing_and_unblinded_present_invalid(self):
        rec = record()
        rec["scored_at"] = "2026-12-24T17:00:00+08:00"
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        rec = record()
        rec["scored_at"] = "2026-12-24T19:00:00"  # no timezone
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        rec = record()
        rec["unblinded_at"] = "2026-12-24T20:00:00+08:00"
        self.assertEqual(self.check(rec)["verdict"], "invalid")

    def test_hashes_must_be_sha_and_distinct(self):
        rec = record()
        rec["result_hash"] = rec["gold_hash"]
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        rec = record()
        rec["gold_hash"] = "XYZ"
        self.assertEqual(self.check(rec)["verdict"], "invalid")

    def test_arithmetic_rates_gap_wins_recompute(self):
        rec = record()
        rec["per_label"]["A"]["top1_rate"] = 0.9
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        rec = record()
        rec["top1_gap"] = 1
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        rec = record()
        rec["per_question_top1"] = {"A": 2, "B": 0, "tie": 0,
                                    "neither": 0}
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        rec = record()
        rec["per_label"]["B"]["top5_hits"] = 0
        rec["per_label"]["B"]["top5_rate"] = 0.0
        self.assertEqual(self.check(rec)["verdict"], "invalid")

    def test_denominators_and_expected(self):
        rec = record()
        rec["per_label"]["B"]["answerable"] = 3
        self.assertEqual(self.check(rec)["verdict"], "invalid")
        self.assertEqual(check_score(record(), expected=100)["verdict"],
                         "invalid")
        rec = record()
        rec["excluded_missing_corpus"] = []
        self.assertEqual(self.check(rec)["verdict"], "invalid")

    def test_incomplete_missing_never_ready(self):
        rec = record()
        rec["per_label"]["A"] = label(submitted=2, missing=["Q02"])
        rec["complete"] = False
        rec["verdict"] = "incomplete"
        r = self.check(rec)
        self.assertEqual(r["verdict"], "incomplete", r["errors"])
        rec["verdict"] = "pending_unblind"  # claim complete while missing
        self.assertEqual(self.check(rec)["verdict"], "invalid")

    def test_pass_verdict_claim_invalid(self):
        rec = record()
        rec["verdict"] = "pass"
        self.assertEqual(self.check(rec)["verdict"], "invalid")

    def test_blind_result_cross_check_drift(self):
        rec = record()
        blind = {k: copy.deepcopy(rec[k]) for k in
                 ("threshold", "gold_questions", "answerable", "refusal",
                  "top1_gap", "per_question_top1", "per_label",
                  "verdict", "complete")}
        self.assertEqual(self.check(rec, blind)["verdict"], "score_ready")
        blind["top1_gap"] = 2
        r = self.check(rec, blind)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("archive drift" in e for e in r["errors"]))

    def test_cli_exit_codes(self):
        script = str(Path(__file__).parent / "score_check.py")
        out = subprocess.run([sys.executable, script],
                             capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        self.assertIn("not_scored contrast=0/100 true=0/68", out.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "rec.json"
            p.write_text(json.dumps(record()), encoding="utf-8")
            out = subprocess.run([sys.executable, script, str(p),
                                  "--expected", "4"],
                                 capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
            self.assertEqual(json.loads(out.stdout)["verdict"],
                             "score_ready")
            out = subprocess.run([sys.executable, script,
                                  str(Path(td) / "missing.json")],
                                 capture_output=True, text=True)
            self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
