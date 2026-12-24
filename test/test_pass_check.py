#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from pass_check import check_pass

H = "a" * 64


def good():
    return {
        "price": None, "threshold": 0.40, "judge": "deeprhys-chair",
        "collector": "liudi-seat", "seal_holder": "sentinel",
        "scorer": "scorer-seat",
        "blind_result_hash": H, "unblind_hash": "b" * 64,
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


class PassCheckTest(unittest.TestCase):
    def test_good_pass_table(self):
        r = check_pass(good())
        self.assertEqual(r["verdict"], "pass_table_valid", r["errors"])
        self.assertEqual(r["pass_verdict"], "pass")
        self.assertFalse(r["flips_true_number"])

    def test_not_judged_and_synthetic(self):
        self.assertEqual(check_pass(None)["verdict"], "not_judged")
        rec = good(); rec["synthetic"] = True
        self.assertEqual(check_pass(rec)["verdict"],
                         "synthetic_not_counted")

    def test_each_item_fail_recomputes(self):
        rec = good()
        rec["items"]["top1_not_worse"].update(
            ours_top1=49, gap=3, verdict="fail")
        rec["verdict"] = "fail"
        r = check_pass(rec)
        self.assertEqual(r["pass_verdict"], "fail", r["errors"])
        rec = good()
        rec["items"]["cross_lang_top1"].update(
            hits=11, rate=0.55, verdict="fail")
        rec["verdict"] = "fail"
        self.assertEqual(check_pass(rec)["pass_verdict"], "fail")
        rec = good()
        rec["items"]["refusal_far_zero"].update(
            false_accepts=1, far=0.1, verdict="fail")
        rec["verdict"] = "fail"
        self.assertEqual(check_pass(rec)["pass_verdict"], "fail")

    def test_pending_never_pass(self):
        rec = good()
        rec["items"]["cross_lang_top1"].update(
            hits=0, total=0, rate=None, verdict="pending")
        rec["verdict"] = "pending"
        r = check_pass(rec)
        self.assertEqual(r["pass_verdict"], "pending", r["errors"])
        rec["verdict"] = "pass"
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good()
        rec["items"]["timeliness_numeric"].update(
            checked=False, rows=[], verdict="pending")
        rec["verdict"] = "pending"
        self.assertEqual(check_pass(rec)["pass_verdict"], "pending")

    def test_claim_and_arithmetic_drift_invalid(self):
        rec = good(); rec["items"]["top1_not_worse"]["gap"] = 0
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["items"]["cross_lang_top1"]["rate"] = 0.9
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["verdict"] = "fail"
        self.assertEqual(check_pass(rec)["verdict"], "invalid")

    def test_frozen_thresholds_cannot_drift(self):
        for mutate in (
                lambda r: r.update(threshold=0.30),
                lambda r: r["items"]["top1_not_worse"].update(tolerance=5),
                lambda r: r["items"]["cross_lang_top1"].update(
                    min_rate=0.5),
                lambda r: r["items"]["refusal_far_zero"].update(
                    max_far=0.1)):
            rec = good(); mutate(rec)
            self.assertEqual(check_pass(rec)["verdict"], "invalid")

    def test_denominators_and_excluded(self):
        rec = good(); rec["excluded_missing_corpus"] = []
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["items"]["refusal_far_zero"]["total"] = 9
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["gold_questions"] = 99
        rec["excluded_missing_corpus"] = rec[
            "excluded_missing_corpus"][:27]
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        self.assertEqual(check_pass(rec, expected=99)["verdict"],
                         "pass_table_valid")

    def test_timeliness_rows_need_date_unit_evidence(self):
        rec = good()
        rec["items"]["timeliness_numeric"]["rows"][0].pop("date")
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good()
        rec["items"]["timeliness_numeric"]["rows"] = []
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good()
        rec["items"]["timeliness_numeric"]["rows"][1]["verdict"] = "fail"
        rec["items"]["timeliness_numeric"]["verdict"] = "fail"
        rec["verdict"] = "fail"
        self.assertEqual(check_pass(rec)["pass_verdict"], "fail")

    def test_timing_seats_mapping(self):
        rec = good(); rec["judged_at"] = "2026-12-24T10:30:00+08:00"
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["judge"] = "liudi-seat"
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["mapping"] = {"A": "ours", "B": "ours"}
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["ours_label"] = "B"
        self.assertEqual(check_pass(rec)["verdict"], "invalid")

    def test_pass_is_not_closure_and_no_credentials(self):
        rec = good(); rec["flips_true_number"] = True
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["commander_acceptance"] = "accepted"
        self.assertEqual(check_pass(rec)["verdict"], "invalid")
        rec = good(); rec["api_key"] = "should-not-echo"
        r = check_pass(rec)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_cross_check_unblind_and_blind(self):
        unblind = {"mapping": {"A": "ours", "B": "contrast"},
                   "unblinded_at": "2026-12-24T11:00:00+08:00",
                   "blind_result_hash": H, "pass_verdict": "pass"}
        blind = {"verdict": "pending_unblind", "complete": True,
                 "threshold": 0.40,
                 "per_label": {
                     "A": {"top1_hits": 50, "cross_lang_top1_hits": 12,
                           "cross_lang_total": 20, "refusal_total": 10,
                           "false_accepts": 0},
                     "B": {"top1_hits": 52}}}
        r = check_pass(good(), unblind=unblind, blind=blind)
        self.assertEqual(r["verdict"], "pass_table_valid", r["errors"])
        bad = copy.deepcopy(blind)
        bad["per_label"]["A"]["top1_hits"] = 51
        self.assertEqual(check_pass(good(), blind=bad)["verdict"],
                         "invalid")
        bad_u = dict(unblind, pass_verdict="fail")
        self.assertEqual(check_pass(good(), unblind=bad_u)["verdict"],
                         "invalid")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        run = subprocess.run([sys.executable, str(here / "pass_check.py")],
                             capture_output=True, text=True)
        self.assertEqual(run.returncode, 1)
        self.assertIn("not_judged", run.stdout)
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "pass.json"
            p.write_text(json.dumps(good()), encoding="utf-8")
            run = subprocess.run(
                [sys.executable, str(here / "pass_check.py"), str(p)],
                capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
            p.write_text("{bad", encoding="utf-8")
            run = subprocess.run(
                [sys.executable, str(here / "pass_check.py"), str(p)],
                capture_output=True, text=True)
            self.assertEqual(run.returncode, 2)


if __name__ == "__main__":
    unittest.main()
