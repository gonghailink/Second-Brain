#!/usr/bin/env python3
import copy, hashlib, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import result_check as rc

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
TS = lambda d: (NOW - timedelta(days=d)).isoformat()


def make(**over):
    d = {"set_id": "junshi-blind-v2", "result_id": "junshi-blind-v2-result-1",
         "declared_at": TS(0), "declared_by": "deeprhys-chair",
         "verdict": "过", "verdict_reason_hash": None, "void_reason": None,
         "counts": {"pass": 8, "fail": 2, "pending": 0, "missing": 0},
         "total_score": 82.5, "threshold": 70, "per_question_pass": 70,
         "set_pass_min": 7, "scores_hash": H("scores"),
         "judgement_hash": H("judgement"), "outputs_hash": H("outputs"),
         "scored_at": TS(2), "judged_at": TS(1),
         "wording_level": "team_report",
         "claims": {"blind_test_passed": True, "lit": False,
                    "true_number_flipped": False, "sellable": False},
         "next_step": "lights_review", "true_number": "0/31", "price": None,
         "synthetic": False, "flips_true_number": False}
    d.update(over)
    d["result_hash"] = bk.canon_hash(d, "result_hash")
    return d


def check(d, **kw):
    return rc.check_result(d, as_of=NOW, **kw)


class ResultCheckTest(unittest.TestCase):
    def test_valid_pass(self):
        r = check(make())
        self.assertEqual(r["status"], "valid_result", r)
        self.assertEqual(r["true_number"], "0/31")
        self.assertEqual(r["lit_cells"], 0)

    def test_public_claim_ok_only_when_pass(self):
        self.assertEqual(check(make(wording_level="public_claim"))["status"],
                         "valid_result")
        d = make(verdict="不过", verdict_reason_hash=H("r"),
                 counts={"pass": 5, "fail": 5, "pending": 0, "missing": 0},
                 wording_level="public_claim", next_step="rerun_questions",
                 claims={"blind_test_passed": False, "lit": False,
                         "true_number_flipped": False, "sellable": False})
        self.assertIn("public_claim_without_pass", check(d)["errors"])

    def test_verdict_derived_from_counts(self):
        d = make(counts={"pass": 6, "fail": 4, "pending": 0, "missing": 0})
        self.assertTrue(any(e.startswith("verdict_mismatch")
                            for e in check(d)["errors"]))

    def test_missing_means_pending_verdict(self):
        d = make(verdict="待补", verdict_reason_hash=H("r"),
                 counts={"pass": 8, "fail": 1, "pending": 0, "missing": 1},
                 next_step="complete_missing", total_score=None,
                 claims={"blind_test_passed": False, "lit": False,
                         "true_number_flipped": False, "sellable": False})
        self.assertEqual(check(d)["status"], "valid_result", check(d))

    def test_counts_must_sum_10(self):
        d = make(counts={"pass": 8, "fail": 1, "pending": 0, "missing": 0})
        self.assertIn("counts_not_10_questions", check(d)["errors"])

    def test_void_forces_fail_and_void_review(self):
        d = make(void_reason="hash_mismatch")
        errs = check(d)["errors"]
        self.assertTrue(any(e.startswith("verdict_mismatch") for e in errs))
        self.assertTrue(any(e.startswith("next_step_mismatch") for e in errs))

    def test_overclaims_rejected(self):
        for k in ("lit", "true_number_flipped", "sellable"):
            claims = {"blind_test_passed": True, "lit": False,
                      "true_number_flipped": False, "sellable": False}
            claims[k] = True
            self.assertIn(f"overclaim:{k}", check(make(claims=claims))["errors"])

    def test_blind_passed_claim_mismatch(self):
        claims = {"blind_test_passed": False, "lit": False,
                  "true_number_flipped": False, "sellable": False}
        self.assertIn("blind_test_passed_claim_mismatch",
                      check(make(claims=claims))["errors"])

    def test_hash_reuse_rejected(self):
        self.assertIn("artifact_hash_reused",
                      check(make(outputs_hash=H("scores")))["errors"])

    def test_next_step_mismatch(self):
        self.assertTrue(any(e.startswith("next_step_mismatch")
                            for e in check(make(next_step="rerun_questions"))["errors"]))

    def test_reason_required_for_fail(self):
        d = make(verdict="不过",
                 counts={"pass": 5, "fail": 5, "pending": 0, "missing": 0},
                 next_step="rerun_questions",
                 claims={"blind_test_passed": False, "lit": False,
                         "true_number_flipped": False, "sellable": False})
        self.assertIn("verdict_reason_hash_missing", check(d)["errors"])

    def test_pass_below_threshold(self):
        self.assertIn("pass_total_below_threshold",
                      check(make(total_score=60))["errors"])

    def test_time_order_and_stale(self):
        self.assertIn("declared_before_judged",
                      check(make(declared_at=TS(3)))["errors"])
        r = check(make(declared_at=TS(40), scored_at=TS(42), judged_at=TS(41)))
        self.assertEqual(r["status"], "pending")
        self.assertIn("stale_result_declaration", r["pending"])

    def test_credential_and_synthetic_and_price(self):
        d = make(); d["api_key"] = "x"
        d["result_hash"] = bk.canon_hash(d, "result_hash")
        self.assertTrue(any(e.startswith("credential_or_content_fields")
                            for e in check(d)["errors"]))
        self.assertIn("synthetic_not_counted",
                      check(make(synthetic=True))["errors"])
        self.assertIn("price_not_null", check(make(price=10))["errors"])
        self.assertIn("flips_claimed",
                      check(make(flips_true_number=True))["errors"])

    def test_result_hash_tamper(self):
        d = make(); d["total_score"] = 99
        self.assertIn("result_hash_mismatch", check(d)["errors"])

    def test_judgement_cross_check_drift(self):
        j = {"set_id": "junshi-blind-v2", "judge": "deeprhys-chair",
             "judged_at": TS(1), "scores_hash": H("scores"),
             "per_question_pass": 70, "set_pass_min": 7,
             "per_question": {f"Q{i}": {"total": 80, "result": "过"}
                              for i in range(1, 9)} |
             {f"Q{i}": {"total": 50, "result": "不过"} for i in (9, 10)},
             "counts": {"pass": 8, "fail": 2, "pending": 0},
             "verdict": "过", "void_reason": None, "lights": False}
        d = make(judgement_hash=bk.canon_hash(j, "judgement_hash"))
        self.assertEqual(check(d, judgement=j)["status"], "valid_result",
                         check(d, judgement=j))
        j2 = copy.deepcopy(j); j2["verdict"] = "不过"
        errs = check(d, judgement=j2)["errors"]
        self.assertIn("verdict_drift_from_judgement", errs)


if __name__ == "__main__":
    unittest.main()
