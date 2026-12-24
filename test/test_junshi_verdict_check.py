#!/usr/bin/env python3
import hashlib, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import verdict_check as vc

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
TS = lambda d: (NOW - timedelta(days=d)).isoformat()
CLAIMS = lambda passed: {"blind_test_passed": passed, "lit": False,
                         "true_number_flipped": False, "sellable": False}


def make(**over):
    d = {"set_id": "junshi-blind-v2",
         "verdict_id": "junshi-blind-v2-verdict-1", "verdict": "过",
         "counts": {"pass": 8, "fail": 2, "pending": 0, "missing": 0},
         "void_reason": None, "adjudicated_by": "deeprhys-chair",
         "adjudicated_at": TS(3), "reviewed_by": "sentinel",
         "reviewed_at": TS(2), "dissent_hash": None, "confidence": 0.85,
         "falsification_hash": H("falsify"), "reason_hash": H("reason"),
         "evidence_hashes": [H("scores"), H("judgement")],
         "appeal_until": TS(1), "effective_at": TS(1),
         "supersedes": None, "wording_level": "team_report",
         "claims": CLAIMS(True), "true_number": "0/31", "price": None,
         "synthetic": False, "flips_true_number": False}
    d.update(over)
    d["verdict_hash"] = bk.canon_hash(d, "verdict_hash")
    return d


def check(d, **kw):
    return vc.check_verdict(d, as_of=NOW, **kw)


class VerdictCheckTest(unittest.TestCase):
    def test_valid_pass(self):
        r = check(make())
        self.assertEqual(r["status"], "valid_verdict", r)
        self.assertEqual((r["true_number"], r["lit_cells"]), ("0/31", 0))

    def test_verdict_derived_not_self_reported(self):
        d = make(counts={"pass": 6, "fail": 4, "pending": 0, "missing": 0})
        self.assertTrue(any(e.startswith("verdict_mismatch")
                            for e in check(d)["errors"]))

    def test_missing_means_pending(self):
        d = make(verdict="待补", confidence=0.6,
                 counts={"pass": 8, "fail": 1, "pending": 0, "missing": 1},
                 claims=CLAIMS(False), effective_at=None,
                 appeal_until=(NOW + timedelta(days=2)).isoformat())
        r = check(d)
        self.assertEqual(r["status"], "pending", r)
        self.assertIn("appeal_window_open", r["pending"])

    def test_pending_overconfident_rejected(self):
        d = make(verdict="待补", confidence=0.95,
                 counts={"pass": 8, "fail": 1, "pending": 1, "missing": 0},
                 claims=CLAIMS(False))
        self.assertIn("pending_verdict_overconfident", check(d)["errors"])

    def test_void_forces_fail(self):
        d = make(void_reason="role_overlap")
        self.assertTrue(any(e.startswith("verdict_mismatch")
                            for e in check(d)["errors"]))

    def test_counts_sum_10(self):
        d = make(counts={"pass": 8, "fail": 1, "pending": 0, "missing": 0})
        self.assertIn("counts_not_10_questions", check(d)["errors"])

    def test_independent_reviewer(self):
        self.assertIn("reviewed_by_not_independent_reviewer",
                      check(make(reviewed_by="junshi-pipeline"))["errors"])
        self.assertIn("adjudicated_by_not_chair",
                      check(make(adjudicated_by="liudi-seat"))["errors"])

    def test_confidence_strict(self):
        for bad in (1.0, 0, 1.5, "high"):
            self.assertIn("confidence_not_strictly_between_0_1",
                          check(make(confidence=bad))["errors"])

    def test_reason_and_falsification_required(self):
        self.assertIn("reason_hash_missing",
                      check(make(reason_hash=None))["errors"])
        self.assertIn("falsification_hash_missing",
                      check(make(falsification_hash=None))["errors"])

    def test_dissent_registered_not_hidden(self):
        self.assertEqual(check(make(dissent_hash=H("dissent")))["status"],
                         "valid_verdict")
        self.assertIn("dissent_same_as_reason",
                      check(make(dissent_hash=H("reason")))["errors"])

    def test_evidence_at_least_two_distinct(self):
        self.assertIn("evidence_hashes_bad_or_too_few",
                      check(make(evidence_hashes=[H("only")]))["errors"])
        self.assertIn("evidence_hash_reused",
                      check(make(evidence_hashes=[H("x"), H("x")]))["errors"])

    def test_appeal_window_before_effective(self):
        d = make(effective_at=TS(2))
        self.assertIn("effective_before_appeal_window_closes",
                      check(d)["errors"])

    def test_public_claim_gates(self):
        self.assertEqual(check(make(wording_level="public_claim"))["status"],
                         "valid_verdict")
        self.assertIn("public_claim_before_effective",
                      check(make(wording_level="public_claim",
                                 effective_at=None))["errors"])
        d = make(verdict="不过", wording_level="public_claim",
                 counts={"pass": 5, "fail": 5, "pending": 0, "missing": 0},
                 claims=CLAIMS(False))
        self.assertIn("public_claim_without_pass", check(d)["errors"])

    def test_overclaims_rejected(self):
        for k in ("lit", "true_number_flipped", "sellable"):
            claims = CLAIMS(True); claims[k] = True
            self.assertIn(f"overclaim:{k}", check(make(claims=claims))["errors"])

    def test_supersedes_chain(self):
        self.assertEqual(
            check(make(verdict_id="junshi-blind-v2-verdict-2",
                       supersedes="junshi-blind-v2-verdict-1"))["status"],
            "valid_verdict")
        self.assertIn("supersedes_self",
                      check(make(supersedes="junshi-blind-v2-verdict-1"))
                      ["errors"])

    def test_time_order(self):
        self.assertIn("reviewed_before_adjudicated",
                      check(make(reviewed_at=TS(4)))["errors"])

    def test_credential_synthetic_price_hash(self):
        d = make(); d["api_key"] = "x"
        d["verdict_hash"] = bk.canon_hash(d, "verdict_hash")
        self.assertTrue(any(e.startswith("credential_or_content_fields")
                            for e in check(d)["errors"]))
        self.assertIn("synthetic_not_counted",
                      check(make(synthetic=True))["errors"])
        self.assertIn("price_not_null", check(make(price=10))["errors"])
        d = make(); d["confidence"] = 0.5
        self.assertIn("verdict_hash_mismatch", check(d)["errors"])

    def test_result_cross_check(self):
        result = {"set_id": "junshi-blind-v2",
                  "result_id": "junshi-blind-v2-result-1",
                  "declared_at": TS(0), "declared_by": "deeprhys-chair",
                  "verdict": "过", "verdict_reason_hash": None,
                  "void_reason": None,
                  "counts": {"pass": 8, "fail": 2, "pending": 0,
                             "missing": 0},
                  "total_score": 82.5, "threshold": 70,
                  "per_question_pass": 70, "set_pass_min": 7,
                  "scores_hash": H("scores"),
                  "judgement_hash": H("judgement"),
                  "outputs_hash": H("outputs"), "scored_at": TS(4),
                  "judged_at": TS(3), "wording_level": "team_report",
                  "claims": CLAIMS(True), "next_step": "lights_review",
                  "true_number": "0/31", "price": None, "synthetic": False,
                  "flips_true_number": False}
        result["result_hash"] = bk.canon_hash(result, "result_hash")
        self.assertEqual(check(make(), result=result)["status"],
                         "valid_verdict", check(make(), result=result))
        result["verdict"] = "不过"
        result["result_hash"] = bk.canon_hash(result, "result_hash")
        self.assertIn("verdict_drift_from_result",
                      check(make(), result=result)["errors"])


if __name__ == "__main__":
    unittest.main()
