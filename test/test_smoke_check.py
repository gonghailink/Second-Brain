import copy
import unittest

from smoke_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "playwright",
         "environment": "staging", "read_only": True,
         "checks_total": 10, "passed": 10, "skipped": 0,
         "declared_failed": 0, "declared_pass_rate_pct": 100.0,
         "critical_checks": 4, "critical_passed": 4,
         "duration_seconds": 45, "max_duration_seconds": 300,
         "passed_after_retry": 0, "min_pass_rate_pct": 100,
         "baseline_min_pass_rate_pct": 100,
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


class SmokeCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt(entries=[entry(smoke_token="x")]))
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

    def test_tool_and_env_invalid(self):
        self.assertEqual(check(receipt(
            entries=[entry(tool="wget")]))["verdict"], "invalid")
        self.assertEqual(check(receipt(
            entries=[entry(environment="laptop")]))["verdict"],
            "invalid")

    def test_production_must_be_read_only(self):
        self.assertEqual(check(receipt(entries=[entry(
            environment="production", read_only=False)]))["verdict"],
            "invalid")
        self.assertEqual(check(receipt(entries=[entry(
            environment="production", read_only=True)]))["verdict"],
            "ok")

    def test_bool_not_int(self):
        self.assertEqual(check(receipt(
            entries=[entry(passed=True)]))["verdict"], "invalid")

    def test_too_few_checks_pending(self):
        r = check(receipt(entries=[entry(
            checks_total=2, passed=2, critical_checks=1,
            critical_passed=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_passed_plus_skipped_over_total(self):
        self.assertEqual(check(receipt(entries=[entry(
            passed=9, skipped=2)]))["verdict"], "invalid")

    def test_declared_failed_mismatch(self):
        self.assertEqual(check(receipt(entries=[entry(
            passed=9, declared_failed=0,
            declared_pass_rate_pct=90.0)]))["verdict"], "invalid")

    def test_failed_pending_and_over(self):
        r = check(receipt(entries=[entry(
            passed=9, declared_failed=1,
            declared_pass_rate_pct=90.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_skipped_pending_not_pass(self):
        r = check(receipt(entries=[entry(
            passed=9, skipped=1, declared_failed=0,
            declared_pass_rate_pct=90.0)], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")

    def test_pass_rate_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_pass_rate_pct=99.0)]))["verdict"], "invalid")

    def test_critical_over_total(self):
        self.assertEqual(check(receipt(entries=[entry(
            critical_checks=11, critical_passed=11)]))["verdict"],
            "invalid")

    def test_critical_not_all_passed_pending(self):
        r = check(receipt(entries=[entry(critical_passed=3)]))
        self.assertEqual(r["verdict"], "pending")

    def test_critical_passed_over(self):
        self.assertEqual(check(receipt(entries=[entry(
            critical_passed=5)]))["verdict"], "invalid")

    def test_smoke_too_slow_pending(self):
        r = check(receipt(entries=[entry(duration_seconds=400)]))
        self.assertEqual(r["verdict"], "pending")

    def test_max_duration_lax_pending(self):
        r = check(receipt(entries=[entry(
            max_duration_seconds=900)]))
        self.assertEqual(r["verdict"], "pending")

    def test_retry_masking_pending(self):
        r = check(receipt(entries=[entry(passed_after_retry=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_retry_over_passed_invalid(self):
        self.assertEqual(check(receipt(entries=[entry(
            passed_after_retry=11)]))["verdict"], "invalid")

    def test_min_rate_lax_and_ratchet(self):
        r = check(receipt(entries=[entry(
            min_pass_rate_pct=80, baseline_min_pass_rate_pct=100)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("ratchet" in p for p in r["pending"]))

    def test_min_rate_out_of_range(self):
        self.assertEqual(check(receipt(entries=[entry(
            min_pass_rate_pct=10)]))["verdict"], "invalid")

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
            "smoke_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
