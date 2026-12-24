import unittest

from canary_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "flagger",
         "environment": "production", "traffic_pct": 5,
         "requests_total": 2000, "errors": 10,
         "declared_error_rate_pct": 0.5,
         "baseline_error_rate_pct": 0.4,
         "declared_delta_pct": 0.1,
         "max_error_delta_pct": 0.5,
         "baseline_max_error_delta_pct": 0.5,
         "min_requests": 1000, "bake_minutes": 30,
         "min_bake_minutes": 15, "rollback_armed": True,
         "decision": "promote",
         "observed_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 24}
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


class CanaryCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt(entries=[entry(canary_token="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", str(r["errors"]))

    def test_synthetic_and_price_and_claims(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"ci_green": True}, {"cancel_authorized": True}):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(receipt(entries=[], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_duplicate_target(self):
        r = check(receipt(entries=[entry(), entry()],
                          declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_env_decision_invalid(self):
        self.assertEqual(check(receipt(
            entries=[entry(tool="wget")]))["verdict"], "invalid")
        self.assertEqual(check(receipt(
            entries=[entry(environment="laptop")]))["verdict"],
            "invalid")
        self.assertEqual(check(receipt(
            entries=[entry(decision="ship-it")]))["verdict"],
            "invalid")

    def test_traffic_bounds(self):
        self.assertEqual(check(receipt(
            entries=[entry(traffic_pct=0)]))["verdict"], "invalid")
        self.assertEqual(check(receipt(
            entries=[entry(traffic_pct=100)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(traffic_pct=60)]))
        self.assertEqual(r["verdict"], "pending")

    def test_bool_not_int(self):
        self.assertEqual(check(receipt(
            entries=[entry(errors=True)]))["verdict"], "invalid")

    def test_errors_over_total(self):
        self.assertEqual(check(receipt(
            entries=[entry(errors=2001)]))["verdict"], "invalid")

    def test_error_rate_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_error_rate_pct=0.1)]))["verdict"], "invalid")

    def test_delta_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_delta_pct=0.0)]))["verdict"], "invalid")

    def test_breach_hold_pending_and_over(self):
        r = check(receipt(entries=[entry(
            errors=40, declared_error_rate_pct=2.0,
            declared_delta_pct=1.6, decision="hold")],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_breach_promote_invalid(self):
        r = check(receipt(entries=[entry(
            errors=40, declared_error_rate_pct=2.0,
            declared_delta_pct=1.6)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_breach_rollback_pending_not_invalid(self):
        r = check(receipt(entries=[entry(
            errors=40, declared_error_rate_pct=2.0,
            declared_delta_pct=1.6, decision="rollback")],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")

    def test_sample_below_min_promote_invalid_hold_pending(self):
        self.assertEqual(check(receipt(entries=[entry(
            requests_total=500, errors=2,
            declared_error_rate_pct=0.4,
            declared_delta_pct=0.0)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(
            requests_total=500, errors=2,
            declared_error_rate_pct=0.4,
            declared_delta_pct=0.0, decision="hold")]))
        self.assertEqual(r["verdict"], "pending")

    def test_min_requests_too_small_pending(self):
        r = check(receipt(entries=[entry(min_requests=50)]))
        self.assertEqual(r["verdict"], "pending")

    def test_bake_below_min_promote_invalid(self):
        self.assertEqual(check(receipt(entries=[entry(
            bake_minutes=10)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(
            bake_minutes=10, decision="hold")]))
        self.assertEqual(r["verdict"], "pending")

    def test_min_bake_too_short_pending(self):
        r = check(receipt(entries=[entry(
            min_bake_minutes=2, bake_minutes=30)]))
        self.assertEqual(r["verdict"], "pending")

    def test_rollback_not_armed_promote_invalid(self):
        self.assertEqual(check(receipt(entries=[entry(
            rollback_armed=False)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(
            rollback_armed=False, decision="hold")]))
        self.assertEqual(r["verdict"], "pending")

    def test_max_delta_lax_and_ratchet(self):
        r = check(receipt(entries=[entry(
            max_error_delta_pct=3.0,
            baseline_max_error_delta_pct=0.5)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("ratchet" in p for p in r["pending"]))

    def test_max_delta_out_of_range(self):
        self.assertEqual(check(receipt(entries=[entry(
            max_error_delta_pct=20)]))["verdict"], "invalid")

    def test_observed_future_and_age_mismatch_and_stale(self):
        self.assertEqual(check(receipt(entries=[entry(
            observed_at="2026-12-25T03:00:00+08:00")]))["verdict"],
            "invalid")
        self.assertEqual(check(receipt(entries=[entry(
            declared_age_hours=1.0)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(max_age_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_declared_counts_mismatch(self):
        self.assertEqual(check(receipt(
            declared_entry_count=2))["verdict"], "invalid")
        self.assertEqual(check(receipt(
            declared_over_count=1))["verdict"], "invalid")

    def test_no_network_calls_in_source(self):
        import pathlib
        src = pathlib.Path(__file__).with_name(
            "canary_check.py").read_text()
        for bad in ("urllib", "import requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
