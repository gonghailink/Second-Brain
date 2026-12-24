import copy
import unittest

from map_check import map_hash, validate

H = "a" * 64
H2 = "b" * 64


def run(**kw):
    base = {"run_id": "semantic-map-1", "case_ref": "map-case-1",
            "measured_at": "2026-12-24T22:00:00+08:00",
            "status": "completed", "reason": None, "k": 10,
            "queries_total": 25, "queries_with_relevant": 25,
            "relevant_total": 100, "retrieved_relevant": 80,
            "average_precision_sum": 15.0, "declared_map": 0.6,
            "target_map": 0.5, "meets_target": True,
            "query_set_hash": H}
    base.update(kw)
    return base


def reg(runs, **kw):
    data = {"item": "semantic_contrast100", "price": None,
            "flips_true_number": False, "synthetic": False,
            "runs": runs, "declared_total": len(runs),
            "declared_completed": sum(
                1 for r in runs if r.get("status") == "completed"),
            "declared_failed": sum(
                1 for r in runs if r.get("status") == "failed"),
            "declared_skipped": sum(
                1 for r in runs if r.get("status") == "skipped"),
            "map_hash": map_hash(runs)}
    data.update(kw)
    return data


class MapCheckTest(unittest.TestCase):
    def verdict(self, data):
        return validate(data)[2]

    def test_valid(self):
        self.assertEqual(self.verdict(reg([run()])), "valid")

    def test_no_record(self):
        self.assertEqual(self.verdict(reg([])), "no_map_record")

    def test_declared_map_mismatch(self):
        self.assertEqual(self.verdict(reg([run(declared_map=0.9)])),
                         "invalid")

    def test_sum_too_high(self):
        bad = run(average_precision_sum=26.0, declared_map=1.0)
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_sum_without_retrieved(self):
        bad = run(retrieved_relevant=0)
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_retrieved_too_high(self):
        bad = run(retrieved_relevant=101)
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_relevant_below_queries(self):
        bad = run(relevant_total=10, retrieved_relevant=5)
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_no_relevant_queries(self):
        ok = run(queries_with_relevant=0, relevant_total=0,
                 retrieved_relevant=0, average_precision_sum=0.0,
                 declared_map=0.0, meets_target=False)
        self.assertEqual(self.verdict(reg([ok])), "valid")

    def test_meets_target_small_sample(self):
        bad = run(queries_total=5, queries_with_relevant=5,
                  relevant_total=20, retrieved_relevant=15,
                  average_precision_sum=4.0, declared_map=0.8)
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_meets_target_hides_pass(self):
        self.assertEqual(
            self.verdict(reg([run(meets_target=False)])), "invalid")

    def test_below_target_honest(self):
        ok = run(average_precision_sum=10.0, declared_map=0.4,
                 meets_target=False)
        self.assertEqual(self.verdict(reg([ok])), "valid")

    def test_duplicate_hash_k(self):
        two = run(run_id="semantic-map-2", case_ref="map-case-2",
                  measured_at="2026-12-24T22:05:00+08:00")
        self.assertEqual(self.verdict(reg([run(), two])), "invalid")
        two["k"] = 5
        self.assertEqual(self.verdict(reg([run(), two])), "valid")

    def test_failed_attention(self):
        failed = run(status="failed", reason="index unavailable",
                     k=None, queries_total=None,
                     queries_with_relevant=None, relevant_total=None,
                     retrieved_relevant=None,
                     average_precision_sum=None, declared_map=None,
                     target_map=None, meets_target=None,
                     query_set_hash=None)
        errors, attention, verdict = validate(reg([failed]))
        self.assertEqual(verdict, "map_attention")
        self.assertEqual(attention, ["semantic-map-1"])
        self.assertEqual(errors, [])

    def test_failed_with_metrics(self):
        bad = run(status="failed", reason="index unavailable")
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_bool_not_int_and_forbidden(self):
        self.assertEqual(self.verdict(reg([run(k=True)])), "invalid")
        bad = run()
        bad["query_text"] = "secret query"
        self.assertEqual(self.verdict(reg([bad])), "invalid")

    def test_hash_and_counts_and_synthetic(self):
        data = reg([run()])
        data["map_hash"] = H2
        self.assertEqual(self.verdict(data), "invalid")
        data = reg([run()], declared_total=2)
        self.assertEqual(self.verdict(data), "invalid")
        data = reg([run()], synthetic=True)
        self.assertEqual(self.verdict(data), "invalid")
        data = reg([run()], price=1)
        self.assertEqual(self.verdict(data), "invalid")

    def test_id_order_and_time(self):
        two = run(run_id="semantic-map-1", case_ref="map-case-2",
                  query_set_hash=H2,
                  measured_at="2026-12-24T21:00:00+08:00")
        self.assertEqual(self.verdict(reg([run(), two])), "invalid")


if __name__ == "__main__":
    unittest.main()
