import copy
import unittest

from diversity_check import check_diversity, diversity_hash

H = "a" * 64
H2 = "b" * 64


def run(**over):
    base = {
        "run_id": "semantic-diversity-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "k": 10,
        "queries_total": 50,
        "distinct_results": 400,
        "declared_diversity": 0.8,
        "declared_duplicate_rate": 0.2,
        "target_diversity": 0.75,
        "meets_target": True,
        "query_set_hash": H,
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
        "diversity_hash": diversity_hash(runs),
    }
    rec.update(over)
    return rec


class DiversityCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_diversity(rec)["verdict"]

    def test_valid(self):
        self.assertEqual(self.verdict(record([run()])), "diversity_valid")

    def test_none_no_record(self):
        result = check_diversity(None)
        self.assertEqual(result["verdict"], "no_diversity_record")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")

    def test_empty_no_record(self):
        self.assertEqual(self.verdict(record([])), "no_diversity_record")

    def test_declared_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_diversity=0.9)])),
            "diversity_invalid")

    def test_distinct_exceeds_slots(self):
        self.assertEqual(
            self.verdict(record([run(distinct_results=501,
                                      declared_diversity=1.0)])),
            "diversity_invalid")

    def test_zero_distinct_honest_valid(self):
        rec = record([run(distinct_results=0, declared_diversity=0.0,
                          declared_duplicate_rate=1.0,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "diversity_valid")

    def test_small_sample_cannot_claim_target(self):
        rec = record([run(queries_total=10, distinct_results=90,
                          declared_diversity=0.9)])
        self.assertEqual(self.verdict(rec), "diversity_invalid")

    def test_hiding_met_target_rejected(self):
        self.assertEqual(
            self.verdict(record([run(meets_target=False)])),
            "diversity_invalid")

    def test_below_target_honest_valid(self):
        rec = record([run(distinct_results=300, declared_diversity=0.6,
                          declared_duplicate_rate=0.4,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "diversity_valid")

    def test_duplicate_rate_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_duplicate_rate=0.5)])),
            "diversity_invalid")

    def test_bool_int_rejected(self):
        self.assertEqual(
            self.verdict(record([run(distinct_results=True)])),
            "diversity_invalid")

    def test_same_hash_k_twice_rejected(self):
        second = run(run_id="semantic-diversity-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), second])), "diversity_invalid")

    def test_same_hash_different_k_ok(self):
        second = run(run_id="semantic-diversity-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00", k=5,
                     distinct_results=200)
        self.assertEqual(
            self.verdict(record([run(), second])), "diversity_valid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, queries_total=None, distinct_results=None,
                     declared_diversity=None, declared_duplicate_rate=None,
                     target_diversity=None,
                     meets_target=None, query_set_hash=None)
        result = check_diversity(record([failed]))
        self.assertEqual(result["verdict"], "diversity_attention")
        self.assertEqual(result["attention_ids"], ["semantic-diversity-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="boom")
        self.assertEqual(self.verdict(record([failed])),
                         "diversity_invalid")

    def test_forbidden_query_text(self):
        bad = run()
        bad["query_text"] = "secret question"
        self.assertEqual(self.verdict(record([bad])), "diversity_invalid")

    def test_hash_tamper_rejected(self):
        rec = record([run()])
        rec["diversity_hash"] = H2
        self.assertEqual(self.verdict(rec), "diversity_invalid")

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "diversity_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=10)), "diversity_invalid")

    def test_run_id_not_increasing(self):
        second = run(run_id="semantic-diversity-1", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00", k=5,
                     distinct_results=200)
        self.assertEqual(
            self.verdict(record([run(), second])), "diversity_invalid")


if __name__ == "__main__":
    unittest.main()
