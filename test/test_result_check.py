#!/usr/bin/env python3
import copy
import hashlib
import unittest

from result_check import check_results, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def result(rid, case, outcome="correct", **over):
    row = {
        "result_id": rid, "case_ref": case, "outcome": outcome,
        "score_bp": 9000, "confidence": 0.8,
        "answer_sha256": h(rid), "answer_bytes": 1200,
        "evidence_count": 3, "citation_count": 2,
        "refusal_reason": None, "error_code": None,
        "latency_ms": 5000,
        "started_at": "2026-12-24T10:00:00+08:00",
        "finished_at": "2026-12-24T10:00:05+08:00",
    }
    if outcome == "partial":
        row["score_bp"] = 5000
    elif outcome == "incorrect":
        row["score_bp"] = 1000
    elif outcome == "refusal":
        row.update(score_bp=None, confidence=None,
                   refusal_reason="insufficient_evidence",
                   evidence_count=0, citation_count=0)
    elif outcome in ("error", "timeout"):
        row.update(score_bp=None, confidence=None,
                   answer_sha256=None, answer_bytes=None,
                   evidence_count=0, citation_count=0,
                   error_code="provider_down"
                   if outcome == "error" else "timeout")
    row.update(over)
    return row


def record(rows=None, **over):
    rows = rows if rows is not None else [
        result("r-01", "case-01"),
        result("r-02", "case-02", "partial"),
        result("r-03", "case-03", "refusal"),
        result("r-04", "case-04", "error"),
    ]
    total = len(rows)
    correct = sum(1 for r in rows if r["outcome"] == "correct")
    rec = {
        "result_register_id": "semantic-result-register-1",
        "item": "semantic_contrast100",
        "run_ref": "run-20261224-a",
        "compiled_by": "liudi-seat",
        "compiled_at": "2026-12-24T11:00:00+08:00",
        "verified_by": "deeprhys-chair",
        "verified_at": "2026-12-24T11:30:00+08:00",
        "expected_case_refs": [r["case_ref"] for r in rows],
        "declared_total_results": total,
        "declared_correct": correct,
        "declared_pass_rate_bp": correct * 10000 // total,
        "price": None,
        "results": rows,
    }
    rec.update(over)
    rec["register_hash"] = register_digest(rec)
    return rec


class ResultCheckTest(unittest.TestCase):
    def test_valid_register(self):
        out = check_results(record())
        self.assertEqual(out["verdict"], "results_valid")
        self.assertEqual(out["pass_rate_bp"], 2500)
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")

    def test_no_register_is_honest(self):
        out = check_results(None)
        self.assertEqual(out["verdict"], "no_results")

    def test_synthetic_never_counts(self):
        out = check_results(record(synthetic=True))
        self.assertEqual(out["verdict"], "synthetic_not_counted")

    def test_pass_rate_denominator_includes_refusals(self):
        # 1 correct of 2 answered would be 5000; honest is 2500
        out = check_results(record(declared_pass_rate_bp=5000))
        self.assertEqual(out["verdict"], "invalid_results")
        self.assertTrue(any("pass_rate" in e
                            for e in out["errors"]))

    def test_outcome_score_band_mismatch(self):
        rows = [result("r-01", "case-01", score_bp=3000)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_refusal_with_score_rejected(self):
        rows = [result("r-01", "case-01", "refusal", score_bp=0)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_error_with_answer_rejected(self):
        rows = [result("r-01", "case-01", "error",
                       answer_sha256=h("x"), answer_bytes=10)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_correct_without_citation_rejected(self):
        rows = [result("r-01", "case-01", citation_count=0)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_refusal_without_reason_rejected(self):
        rows = [result("r-01", "case-01", "refusal",
                       refusal_reason=None)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_absolute_confidence_rejected(self):
        rows = [result("r-01", "case-01", confidence=1.0)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_same_case_twice_rejected(self):
        rows = [result("r-01", "case-01"),
                result("r-02", "case-01", "partial")]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")
        self.assertTrue(any("two results" in e
                            for e in out["errors"]))

    def test_duplicate_answer_hash_rejected(self):
        rows = [result("r-01", "case-01"),
                result("r-02", "case-02", "partial",
                       answer_sha256=h("r-01"))]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_missing_expected_case_is_gap(self):
        rec = record(expected_case_refs=[
            "case-01", "case-02", "case-03", "case-04",
            "case-05"])
        out = check_results(rec)
        self.assertEqual(out["verdict"], "result_gaps")
        self.assertEqual(out["missing_expected_cases"],
                         ["case-05"])

    def test_stale_result_is_gap(self):
        rows = [result(
            "r-01", "case-01",
            started_at="2026-11-01T10:00:00+08:00",
            finished_at="2026-11-01T10:00:05+08:00")]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "result_gaps")
        self.assertEqual(out["stale_results"], ["r-01"])

    def test_latency_span_mismatch_rejected(self):
        rows = [result("r-01", "case-01", latency_ms=9000)]
        out = check_results(record(rows))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_forbidden_gold_field_rejected(self):
        rec = record()
        rec["results"][0]["gold_answer"] = "x"
        rec["register_hash"] = register_digest(rec)
        out = check_results(rec)
        self.assertEqual(out["verdict"], "invalid_results")

    def test_price_must_be_null(self):
        out = check_results(record(price=9))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_self_verify_rejected(self):
        out = check_results(record(verified_by="liudi-seat"))
        self.assertEqual(out["verdict"], "invalid_results")

    def test_register_hash_tamper_rejected(self):
        rec = record()
        rec["declared_correct"] = 4
        out = check_results(rec)
        self.assertEqual(out["verdict"], "invalid_results")
        self.assertTrue(any("register_hash" in e
                            for e in out["errors"]))

    def test_cases_cross_check(self):
        rec = record()
        ok = check_results(rec, case_refs=[
            "case-01", "case-02", "case-03", "case-04"])
        self.assertEqual(ok["verdict"], "results_valid")
        bad = check_results(rec, case_refs=["case-01"])
        self.assertEqual(bad["verdict"], "invalid_results")
        missing = check_results(rec, case_refs=[
            "case-01", "case-02", "case-03", "case-04",
            "case-09"])
        self.assertEqual(missing["verdict"], "invalid_results")

    def test_unsorted_results_rejected(self):
        rec = record()
        rec["results"] = list(reversed(rec["results"]))
        rec["register_hash"] = register_digest(rec)
        out = check_results(rec)
        self.assertEqual(out["verdict"], "invalid_results")


if __name__ == "__main__":
    unittest.main()
