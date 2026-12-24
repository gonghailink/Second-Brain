#!/usr/bin/env python3
import copy
import hashlib
import unittest

from verdict_check import check_verdict, derive_verdict, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def counts(correct=80, partial=5, incorrect=5, refusal=5,
           error=3, timeout=2):
    return {"correct": correct, "partial": partial,
            "incorrect": incorrect, "refusal": refusal,
            "error": error, "timeout": timeout}


def record(cnt=None, expected=100, **over):
    cnt = cnt if cnt is not None else counts()
    voided = over.get("voided", False)
    derived, total, missing = derive_verdict(cnt, expected, voided)
    rate = cnt["correct"] * 10000 // total if total else 0
    steps = {"pass": "accept_review", "fail": "rerun_cases",
             "pending": "complete_missing", "void": "void_review"}
    rec = {
        "verdict_id": "semantic-verdict-1",
        "item": "semantic_contrast100",
        "run_ref": "run-20261224-a",
        "declared_by": "liudi-seat",
        "declared_at": "2026-12-24T12:00:00+08:00",
        "verified_by": "deeprhys-chair",
        "verified_at": "2026-12-24T12:30:00+08:00",
        "expected_total_cases": expected,
        "counts": cnt,
        "declared_total": total,
        "declared_correct": cnt["correct"],
        "declared_missing": missing,
        "declared_pass_rate_bp": rate,
        "declared_pass_threshold_bp": 7000,
        "verdict": derived,
        "public_claim_level": "public" if derived == "pass"
        else "internal",
        "claim_blind_passed": derived == "pass",
        "claim_lit": False,
        "claim_true_number_flipped": False,
        "claim_sellable": False,
        "next_step": steps[derived],
        "reason_sha256": None if derived == "pass" else h("reason"),
        "voided": voided,
        "void_reason_sha256": h("void") if voided else None,
        "confidence": 0.8,
        "results_sha256": h("results"),
        "scores_sha256": h("scores"),
        "judgement_sha256": h("judgement"),
        "price": None,
    }
    rec.update(over)
    rec["register_hash"] = register_digest(rec)
    return rec


class VerdictCheckTest(unittest.TestCase):
    def test_valid_pass(self):
        out = check_verdict(record())
        self.assertEqual(out["verdict"], "verdict_valid")
        self.assertEqual(out["derived_verdict"], "pass")
        self.assertEqual(out["pass_rate_bp"], 8000)
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")
        self.assertEqual(out["contrast"], "0/100")

    def test_no_verdict_is_honest(self):
        out = check_verdict(None)
        self.assertEqual(out["verdict"], "no_verdict")

    def test_pending_when_cases_missing(self):
        rec = record(counts(correct=40, partial=0, incorrect=0,
                            refusal=0, error=0, timeout=0))
        out = check_verdict(rec)
        self.assertEqual(out["verdict"], "verdict_valid")
        self.assertEqual(out["derived_verdict"], "pending")
        self.assertTrue(any("verdict_pending" in g
                            for g in out["gaps"]))

    def test_declared_pass_over_pending_rejected(self):
        rec = record(counts(correct=40, partial=0, incorrect=0,
                            refusal=0, error=0, timeout=0),
                     verdict="pass", claim_blind_passed=True,
                     public_claim_level="public",
                     next_step="accept_review", reason_sha256=None)
        out = check_verdict(rec)
        self.assertEqual(out["verdict"], "verdict_invalid")
        self.assertTrue(any("derived" in e for e in out["errors"]))

    def test_fail_below_threshold(self):
        rec = record(counts(correct=60, partial=10, incorrect=10,
                            refusal=10, error=5, timeout=5))
        out = check_verdict(rec)
        self.assertEqual(out["derived_verdict"], "fail")
        self.assertEqual(out["verdict"], "verdict_valid")

    def test_denominator_includes_refusals_and_errors(self):
        # 70 correct of 80 answered looks like 8750bp, but over
        # all 100 cases it is exactly the 7000bp bar.
        rec = record(counts(correct=70, partial=0, incorrect=10,
                            refusal=10, error=5, timeout=5))
        out = check_verdict(rec)
        self.assertEqual(out["pass_rate_bp"], 7000)
        self.assertEqual(out["derived_verdict"], "pass")
        bad = record(counts(correct=70, partial=0, incorrect=10,
                            refusal=10, error=5, timeout=5),
                     declared_pass_rate_bp=8750)
        self.assertEqual(check_verdict(bad)["verdict"],
                         "verdict_invalid")

    def test_threshold_cannot_be_lowered(self):
        rec = record(declared_pass_threshold_bp=5000)
        out = check_verdict(rec)
        self.assertEqual(out["verdict"], "verdict_invalid")
        self.assertTrue(any("pinned" in e for e in out["errors"]))

    def test_public_claim_on_fail_rejected(self):
        rec = record(counts(correct=10, partial=0, incorrect=90,
                            refusal=0, error=0, timeout=0),
                     public_claim_level="public")
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")

    def test_overclaim_rejected(self):
        for field in ("claim_lit", "claim_true_number_flipped",
                      "claim_sellable"):
            rec = record(**{field: True})
            self.assertEqual(check_verdict(rec)["verdict"],
                             "verdict_invalid", field)

    def test_next_step_must_match(self):
        rec = record(next_step="rerun_cases")
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")

    def test_fail_needs_reason_hash(self):
        rec = record(counts(correct=10, partial=0, incorrect=90,
                            refusal=0, error=0, timeout=0),
                     reason_sha256=None)
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")

    def test_void_run(self):
        rec = record(voided=True)
        out = check_verdict(rec)
        self.assertEqual(out["derived_verdict"], "void")
        self.assertEqual(out["verdict"], "verdict_valid")
        bad = record(voided=True, public_claim_level="public")
        self.assertEqual(check_verdict(bad)["verdict"],
                         "verdict_invalid")

    def test_hashes_must_be_distinct(self):
        rec = record(scores_sha256=h("results"))
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")

    def test_declarer_must_not_self_verify(self):
        rec = record(verified_by="liudi-seat")
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")

    def test_confidence_bounds(self):
        self.assertEqual(check_verdict(record(confidence=1.0))
                         ["verdict"], "verdict_invalid")
        self.assertEqual(check_verdict(record(confidence=0.99))
                         ["verdict"], "verdict_invalid")

    def test_stale_declaration(self):
        out = check_verdict(record(),
                            as_of="2027-02-01T12:00:00+08:00")
        self.assertEqual(out["verdict"], "verdict_stale")

    def test_synthetic_never_counts(self):
        out = check_verdict(record(synthetic=True))
        self.assertEqual(out["verdict"], "synthetic_not_counted")

    def test_forbidden_and_price(self):
        rec = record()
        rec["api_key"] = "x"
        rec["register_hash"] = register_digest(rec)
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")
        self.assertEqual(check_verdict(record(price=10))["verdict"],
                         "verdict_invalid")

    def test_register_hash_tamper(self):
        rec = record()
        rec["declared_correct"] = 99
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")

    def test_results_cross_check(self):
        rows = ([{"outcome": "correct"}] * 80 +
                [{"outcome": "partial"}] * 20)
        reg = {"results": rows, "register_hash": h("results")}
        out = check_verdict(record(), results=reg)
        self.assertEqual(out["verdict"], "verdict_valid")
        drift = {"results": rows[:90],
                 "register_hash": h("results")}
        self.assertEqual(check_verdict(record(), results=drift)
                         ["verdict"], "verdict_invalid")
        wrong_hash = {"results": rows, "register_hash": h("other")}
        self.assertEqual(check_verdict(record(),
                                       results=wrong_hash)
                         ["verdict"], "verdict_invalid")

    def test_counts_total_over_expected(self):
        rec = record(counts(correct=101, partial=0, incorrect=0,
                            refusal=0, error=0, timeout=0))
        self.assertEqual(check_verdict(rec)["verdict"],
                         "verdict_invalid")


if __name__ == "__main__":
    unittest.main()
