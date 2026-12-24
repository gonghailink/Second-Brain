import copy
import unittest

from hit_rate_check import check_hit_rate, hit_rate_hash

H = "a" * 64
H2 = "b" * 64


def run(**over):
    base = {
        "run_id": "semantic-hit-1",
        "case_ref": "case-alpha",
        "measured_at": "2026-12-24T10:00:00+08:00",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "status": "completed",
        "reason": None,
        "k": 10,
        "queries_total": 50,
        "queries_with_hit": 40,
        "declared_hit_rate": 0.8,
        "target_hit_rate": 0.75,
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
        "hit_rate_hash": hit_rate_hash(runs),
    }
    rec.update(over)
    return rec


class HitRateCheckTest(unittest.TestCase):
    def verdict(self, rec):
        return check_hit_rate(rec)["verdict"]

    def test_valid(self):
        self.assertEqual(self.verdict(record([run()])), "hit_rate_valid")

    def test_none_no_record(self):
        result = check_hit_rate(None)
        self.assertEqual(result["verdict"], "no_hit_rate_record")
        self.assertFalse(result["flips_true_number"])
        self.assertEqual(result["true_number"], "0/68")

    def test_empty_no_record(self):
        self.assertEqual(self.verdict(record([])), "no_hit_rate_record")

    def test_declared_mismatch(self):
        self.assertEqual(
            self.verdict(record([run(declared_hit_rate=0.9)])),
            "hit_rate_invalid")

    def test_hits_exceed_total(self):
        self.assertEqual(
            self.verdict(record([run(queries_with_hit=51,
                                      declared_hit_rate=1.0)])),
            "hit_rate_invalid")

    def test_zero_hits_honest_valid(self):
        rec = record([run(queries_with_hit=0, declared_hit_rate=0.0,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "hit_rate_valid")

    def test_small_sample_cannot_claim_target(self):
        rec = record([run(queries_total=10, queries_with_hit=9,
                          declared_hit_rate=0.9)])
        self.assertEqual(self.verdict(rec), "hit_rate_invalid")

    def test_hiding_met_target_rejected(self):
        self.assertEqual(
            self.verdict(record([run(meets_target=False)])),
            "hit_rate_invalid")

    def test_below_target_honest_valid(self):
        rec = record([run(queries_with_hit=30, declared_hit_rate=0.6,
                          meets_target=False)])
        self.assertEqual(self.verdict(rec), "hit_rate_valid")

    def test_bool_int_rejected(self):
        self.assertEqual(
            self.verdict(record([run(queries_with_hit=True)])),
            "hit_rate_invalid")

    def test_same_hash_k_twice_rejected(self):
        second = run(run_id="semantic-hit-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(
            self.verdict(record([run(), second])), "hit_rate_invalid")

    def test_same_hash_different_k_ok(self):
        second = run(run_id="semantic-hit-2", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00", k=5)
        self.assertEqual(
            self.verdict(record([run(), second])), "hit_rate_valid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, queries_total=None, queries_with_hit=None,
                     declared_hit_rate=None, target_hit_rate=None,
                     meets_target=None, query_set_hash=None)
        result = check_hit_rate(record([failed]))
        self.assertEqual(result["verdict"], "hit_rate_attention")
        self.assertEqual(result["attention_ids"], ["semantic-hit-1"])

    def test_failed_with_metrics_rejected(self):
        failed = run(status="failed", reason="boom")
        self.assertEqual(self.verdict(record([failed])),
                         "hit_rate_invalid")

    def test_forbidden_query_text(self):
        bad = run()
        bad["query_text"] = "secret question"
        self.assertEqual(self.verdict(record([bad])), "hit_rate_invalid")

    def test_hash_tamper_rejected(self):
        rec = record([run()])
        rec["hit_rate_hash"] = H2
        self.assertEqual(self.verdict(rec), "hit_rate_invalid")

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(
            self.verdict(record([run()], synthetic=True)),
            "hit_rate_invalid")
        self.assertEqual(
            self.verdict(record([run()], price=10)), "hit_rate_invalid")

    def test_run_id_not_increasing(self):
        second = run(run_id="semantic-hit-1", case_ref="case-beta",
                     measured_at="2026-12-24T11:00:00+08:00", k=5)
        self.assertEqual(
            self.verdict(record([run(), second])), "hit_rate_invalid")


if __name__ == "__main__":
    unittest.main()
