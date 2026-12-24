import unittest

from soak_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "k6",
         "environment": "staging",
         "duration_hours": 12, "min_duration_hours": 8,
         "requests_total": 100000, "requests_failed": 50,
         "declared_error_rate_pct": 0.05,
         "max_error_rate_pct": 1.0,
         "baseline_max_error_rate_pct": 1.0,
         "memory_start_mb": 512, "memory_end_mb": 548,
         "declared_memory_growth_mb_per_hour": 3.0,
         "max_memory_growth_mb_per_hour": 10,
         "baseline_max_memory_growth_mb_per_hour": 10,
         "p95_start_ms": 200, "p95_end_ms": 220,
         "declared_p95_drift_pct": 10.0,
         "max_p95_drift_pct": 25,
         "baseline_max_p95_drift_pct": 25,
         "restarts": 0, "max_restarts": 0,
         "observed_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": "2026-12-25T02:00:00+08:00",
         "workflow": "ci.yml",
         "entries": [entry()] if entries is None else entries,
         "declared_entry_count": 1, "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class SoakCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt(entries=[entry(soak_token="x-secret")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x-secret", str(r))

    def test_synthetic_price_claims(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"ci_green": True}, {"cancel_authorized": True}):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_empty_pending(self):
        r = check(receipt(entries=[], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_duplicate_target(self):
        r = check(receipt(entries=[entry(), entry()],
                          declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_env_invalid_and_production_forbidden(self):
        for kw in ({"tool": "ab"}, {"environment": "laptop"},
                   {"environment": "production"}):
            self.assertEqual(check(receipt(entries=[entry(**kw)]))
                             ["verdict"], "invalid")

    def test_bool_not_int(self):
        self.assertEqual(check(receipt(
            entries=[entry(requests_failed=True)]))["verdict"],
            "invalid")
        self.assertEqual(check(receipt(
            entries=[entry(restarts=True)]))["verdict"], "invalid")

    def test_too_short_not_soak_pending(self):
        r = check(receipt(entries=[entry(duration_hours=2,
                                         memory_end_mb=518,
                                         declared_memory_growth_mb_per_hour=3.0)]))
        self.assertEqual(r["verdict"], "pending")
        r = check(receipt(entries=[entry(min_duration_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_failed_over_total(self):
        self.assertEqual(check(receipt(entries=[entry(
            requests_failed=100001,
            declared_error_rate_pct=100.0)]))["verdict"], "invalid")

    def test_declared_error_rate_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_error_rate_pct=0.0)]))["verdict"], "invalid")

    def test_error_rate_over_counts_over(self):
        r = check(receipt(entries=[entry(
            requests_failed=2000, declared_error_rate_pct=2.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_hidden_over_count_invalid(self):
        r = check(receipt(entries=[entry(
            requests_failed=2000, declared_error_rate_pct=2.0)],
            declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_memory_growth_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_memory_growth_mb_per_hour=0.0)]))["verdict"],
            "invalid")

    def test_memory_leak_over_counts_over_once(self):
        # 512 -> 800 over 12h = 24 MB/h > 10, plus error over: once.
        r = check(receipt(entries=[entry(
            memory_end_mb=800,
            declared_memory_growth_mb_per_hour=24.0,
            requests_failed=2000, declared_error_rate_pct=2.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_memory_shrink_negative_growth_ok(self):
        r = check(receipt(entries=[entry(
            memory_end_mb=500,
            declared_memory_growth_mb_per_hour=-1.0)]))
        self.assertEqual(r["verdict"], "ok")

    def test_p95_drift_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_p95_drift_pct=0.0)]))["verdict"], "invalid")

    def test_p95_drift_over_pending(self):
        r = check(receipt(entries=[entry(
            p95_end_ms=300, declared_p95_drift_pct=50.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_p95_start_zero_invalid(self):
        self.assertEqual(check(receipt(entries=[entry(
            p95_start_ms=0)]))["verdict"], "invalid")

    def test_thresholds_too_lax_and_ratchet(self):
        for kw in ({"max_error_rate_pct": 10,
                    "baseline_max_error_rate_pct": 10},
                   {"max_memory_growth_mb_per_hour": 200,
                    "baseline_max_memory_growth_mb_per_hour": 200},
                   {"max_p95_drift_pct": 80,
                    "baseline_max_p95_drift_pct": 80},
                   {"max_error_rate_pct": 2.0,
                    "baseline_max_error_rate_pct": 1.0},
                   {"max_memory_growth_mb_per_hour": 20,
                    "baseline_max_memory_growth_mb_per_hour": 10},
                   {"max_p95_drift_pct": 40,
                    "baseline_max_p95_drift_pct": 25}):
            r = check(receipt(entries=[entry(**kw)]))
            self.assertEqual(r["verdict"], "pending", kw)

    def test_restarts_over_pending_not_hidden(self):
        r = check(receipt(entries=[entry(restarts=3)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 0)

    def test_exact_limits_ok(self):
        r = check(receipt(entries=[entry(
            duration_hours=8, memory_end_mb=592,
            declared_memory_growth_mb_per_hour=10.0,
            requests_failed=1000, declared_error_rate_pct=1.0,
            p95_end_ms=250, declared_p95_drift_pct=25.0)]))
        self.assertEqual(r["verdict"], "ok")

    def test_age_mismatch_and_stale(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_age_hours=1.0)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(max_age_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_future_observed_invalid(self):
        self.assertEqual(check(receipt(entries=[entry(
            observed_at="2026-12-25T03:00:00+08:00")]))["verdict"],
            "invalid")

    def test_declared_counts_mismatch(self):
        self.assertEqual(check(receipt(declared_entry_count=2))
                         ["verdict"], "invalid")
        self.assertEqual(check(receipt(declared_over_count=1))
                         ["verdict"], "invalid")

    def test_no_network_calls_in_source(self):
        src = open("soak_check.py", encoding="utf-8").read()
        for bad in ("urllib", "import requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
