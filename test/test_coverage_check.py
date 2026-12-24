import copy
import unittest

from coverage_check import check_coverage, coverage_hash

H = "a" * 64
H2 = "b" * 64


def run(**over):
    base = {
        "run_id": "semantic-coverage-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "sources_total": 50,
        "sources_covered": 40,
        "declared_coverage": 0.8,
        "target_coverage": 0.75,
        "meets_target": True,
        "corpus_hash": H,
    }
    base.update(over)
    return base


def record(runs, **over):
    rec = {
        "item": "semantic_contrast100",
        "price": None,
        "synthetic": False,
        "flips_true_number": False,
        "runs": runs,
        "declared_total": len(runs),
        "declared_completed": sum(
            1 for r in runs if r.get("status") == "completed"),
        "declared_failed": sum(
            1 for r in runs if r.get("status") == "failed"),
        "declared_skipped": sum(
            1 for r in runs if r.get("status") == "skipped"),
        "coverage_hash": coverage_hash(runs),
    }
    rec.update(over)
    return rec


class CoverageCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_coverage(rec)["verdict"]

    def test_valid(self):
        self.assertEqual(self.verdict(record([run()])), "coverage_valid")

    def test_none_no_record(self):
        result = check_coverage(None)
        self.assertEqual(result["verdict"], "no_coverage_record")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")

    def test_empty_no_record(self):
        self.assertEqual(self.verdict(record([])), "no_coverage_record")

    def test_declared_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_coverage=0.9)])),
            "coverage_invalid")

    def test_covered_exceeds_total(self):
        self.assertEqual(
            self.verdict(record([run(sources_covered=51,
                                      declared_coverage=1.0)])),
            "coverage_invalid")

    def test_zero_coverage_honest_valid(self):
        rec = record([run(sources_covered=0, declared_coverage=0.0,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "coverage_valid")

    def test_small_sample_cannot_claim_target(self):
        rec = record([run(sources_total=10, sources_covered=9,
                          declared_coverage=0.9)])
        self.assertEqual(self.verdict(rec), "coverage_invalid")

    def test_hiding_met_target_rejected(self):
        self.assertEqual(
            self.verdict(record([run(meets_target=False)])),
            "coverage_invalid")

    def test_below_target_honest_valid(self):
        rec = record([run(sources_covered=30, declared_coverage=0.6,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "coverage_valid")

    def test_bool_int_rejected(self):
        self.assertEqual(
            self.verdict(record([run(sources_covered=True)])),
            "coverage_invalid")

    def test_same_corpus_twice_rejected(self):
        second = run(run_id="semantic-coverage-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), second])), "coverage_invalid")

    def test_different_corpus_ok(self):
        second = run(run_id="semantic-coverage-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00",
                     corpus_hash=H2)
        self.assertEqual(
            self.verdict(record([run(), second])), "coverage_valid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="index unavailable",
                     sources_total=None, sources_covered=None,
                     declared_coverage=None, target_coverage=None,
                     meets_target=None, corpus_hash=None)
        result = check_coverage(record([failed]))
        self.assertEqual(result["verdict"], "coverage_attention")
        self.assertEqual(result["attention_ids"], ["semantic-coverage-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="boom")
        self.assertEqual(self.verdict(record([failed])),
                         "coverage_invalid")

    def test_forbidden_query_text(self):
        bad = run()
        bad["query_text"] = "secret question"
        self.assertEqual(self.verdict(record([bad])), "coverage_invalid")

    def test_hash_tamper_rejected(self):
        rec = record([run()])
        rec["coverage_hash"] = H2
        self.assertEqual(self.verdict(rec), "coverage_invalid")

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "coverage_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=10)), "coverage_invalid")

    def test_run_id_not_increasing(self):
        second = run(run_id="semantic-coverage-1", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00" , corpus_hash=H2)
        self.assertEqual(
            self.verdict(record([run(), second])), "coverage_invalid")


if __name__ == "__main__":
    unittest.main()
