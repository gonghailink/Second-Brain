import copy
import unittest

from latency_check import check_latency, latency_hash

HASH = "a" * 64


def run(**over):
    base = {
        "run_id": "semantic-latency-1",
        "stage": "rerank",
        "environment": "production_like",
        "query_set_hash": HASH,
        "owner": "liudi-seat",
        "contains_credential": False,
        "contains_sealed_answer": False,
        "measured_at": "2026-12-24T10:00:00+08:00",
        "sample_n": 200,
        "errors": 1,
        "timeouts": 1,
        "declared_error_rate": 0.005,
        "p50_ms": 120,
        "p95_ms": 300,
        "p99_ms": 450,
        "min_ms": 40,
        "max_ms": 900,
        "budget_p95_ms": 500,
        "warmup_excluded": True,
        "warmup_n": 10,
        "status": "within_budget",
    }
    base.update(over)
    return base


def record(runs, **over):
    base = {"item": "semantic_contrast100",
            "latency_runs": runs}
    base.update(over)
    return base


class LatencyCheckTest(unittest.TestCase):
    def test_valid_within_budget(self):
        r = check_latency(record([run()]))
        self.assertEqual(r["verdict"], "latency_valid")
        self.assertEqual(r["within_budget"], 1)
        self.assertEqual(r["total_samples"], 200)
        self.assertIs(r["flips_true_number"], False)
        self.assertEqual(r["true_number"], "0/68")
        self.assertIsNone(r["price"])

    def test_empty_and_synthetic(self):
        self.assertEqual(check_latency(None)["verdict"],
                         "no_latency_record")
        self.assertEqual(
            check_latency({"synthetic": True})["verdict"],
            "synthetic_not_counted")

    def test_percentile_order(self):
        r = check_latency(record([run(p95_ms=100)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("p50 <= p95 <= p99" in e
                            for e in r["errors"]))

    def test_timeouts_subset_of_errors(self):
        r = check_latency(record([run(timeouts=5)]))
        self.assertTrue(any("subset of errors" in e
                            for e in r["errors"]))

    def test_error_rate_mismatch(self):
        r = check_latency(record(
            [run(declared_error_rate=0.5)]))
        self.assertTrue(any("declared_error_rate" in e
                            for e in r["errors"]))

    def test_bool_sample_rejected(self):
        r = check_latency(record([run(sample_n=True)]))
        self.assertTrue(any("bool is not an int" in e
                            for e in r["errors"]))

    def test_claim_needs_samples(self):
        r = check_latency(record([run(sample_n=50, errors=0,
                                      timeouts=0,
                                      declared_error_rate=0)]))
        self.assertTrue(any("too few" in e
                            for e in r["errors"]))

    def test_claim_needs_production_like(self):
        r = check_latency(record([run(environment="local")]))
        self.assertTrue(any("production_like" in e
                            for e in r["errors"]))

    def test_claim_over_p95_rejected(self):
        r = check_latency(record([run(p95_ms=600, p99_ms=700)]))
        self.assertTrue(any("over budget" in e
                            for e in r["errors"]))

    def test_claim_high_error_rate_rejected(self):
        r = check_latency(record([run(errors=10, timeouts=2,
                                      declared_error_rate=0.05)]))
        self.assertTrue(any("over budget" in e
                            for e in r["errors"]))

    def test_over_budget_valid_with_reason(self):
        r = check_latency(record([run(
            status="over_budget", p95_ms=600, p99_ms=700,
            over_reason="rerank queue saturated at peak")]))
        self.assertEqual(r["verdict"], "latency_valid")
        self.assertEqual(r["over_budget"], 1)

    def test_over_label_must_match_numbers(self):
        r = check_latency(record([run(
            status="over_budget",
            over_reason="felt slow")]))
        self.assertTrue(any("label must match" in e
                            for e in r["errors"]))

    def test_over_needs_real_reason(self):
        r = check_latency(record([run(
            status="over_budget", p95_ms=600, p99_ms=700,
            over_reason="todo")]))
        self.assertTrue(any("placeholder" in e
                            for e in r["errors"]))

    def test_warmup_declaration(self):
        r = check_latency(record([run(warmup_n=None)]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_latency(record([run(warmup_excluded=False,
                                      warmup_n=10)]))
        self.assertTrue(any("warmup not excluded" in e
                            for e in r["errors"]))

    def test_min_max_bounds(self):
        r = check_latency(record([run(min_ms=200)]))
        self.assertTrue(any("min_ms exceeds" in e
                            for e in r["errors"]))
        r = check_latency(record([run(max_ms=400)]))
        self.assertTrue(any("max_ms below" in e
                            for e in r["errors"]))

    def test_order_and_duplicate(self):
        a = run()
        b = run(run_id="semantic-latency-1",
                measured_at="2026-12-24T09:00:00+08:00")
        r = check_latency(record([a, b]))
        self.assertTrue(any("duplicates" in e
                            for e in r["errors"]))
        self.assertTrue(any("not strictly increasing" in e
                            for e in r["errors"]))

    def test_credential_field_not_echoed(self):
        bad = run()
        bad["api_key"] = "should-not-appear"
        r = check_latency(record([bad]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-appear",
                         " ".join(r["errors"]))

    def test_declared_counts_and_hash(self):
        runs = [run()]
        ok = record(runs, declared_total=1,
                    declared_within_budget=1,
                    declared_over_budget=0,
                    declared_total_samples=200,
                    latency_hash=latency_hash(runs))
        self.assertEqual(check_latency(ok)["verdict"],
                         "latency_valid")
        bad = copy.deepcopy(ok)
        bad["declared_total_samples"] = 201
        self.assertEqual(check_latency(bad)["verdict"],
                         "invalid")
        bad = copy.deepcopy(ok)
        bad["latency_hash"] = "b" * 64
        self.assertTrue(any("latency_hash mismatch" in e
                            for e in
                            check_latency(bad)["errors"]))

    def test_price_and_flip_claim_rejected(self):
        r = check_latency(record([run()], price=1))
        self.assertTrue(any("price must be null" in e
                            for e in r["errors"]))
        r = check_latency(record([run()],
                                 flips_true_number=True))
        self.assertTrue(any("never flips" in e
                            for e in r["errors"]))

    def test_future_vs_as_of(self):
        r = check_latency(record([run()]),
                          as_of="2026-12-23")
        self.assertTrue(any("future" in e
                            for e in r["errors"]))


if __name__ == "__main__":
    unittest.main()
