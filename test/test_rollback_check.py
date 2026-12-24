import unittest

from rollback_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "wrangler",
         "environment": "production",
         "current_version": "2026.12.25-2",
         "previous_version": "2026.12.25-1",
         "rollback_artifact_available": True,
         "rollback_tested_at": "2026-12-24T02:00:00+08:00",
         "declared_test_age_days": 1.0, "max_test_age_days": 30,
         "rollback_duration_seconds": 120, "max_rollback_seconds": 600,
         "has_migration": True, "migration_reversible": True,
         "rollback_attempts": 5, "rollback_successes": 5,
         "declared_success_rate_pct": 100.0,
         "min_success_rate_pct": 100,
         "baseline_min_success_rate_pct": 100,
         "rpo_seconds": 60, "max_rpo_seconds": 300,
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


class RollbackCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt(entries=[entry(rollback_token="x")]))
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
            entries=[entry(tool="scp")]))["verdict"], "invalid")
        self.assertEqual(check(receipt(
            entries=[entry(environment="laptop")]))["verdict"],
            "invalid")

    def test_previous_same_as_current(self):
        self.assertEqual(check(receipt(entries=[entry(
            previous_version="2026.12.25-2")]))["verdict"], "invalid")

    def test_artifact_missing_pending(self):
        r = check(receipt(entries=[entry(
            rollback_artifact_available=False)]))
        self.assertEqual(r["verdict"], "pending")

    def test_artifact_bool_required(self):
        self.assertEqual(check(receipt(entries=[entry(
            rollback_artifact_available="yes")]))["verdict"], "invalid")

    def test_test_age_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_test_age_days=2.0)]))["verdict"], "invalid")

    def test_test_stale_pending(self):
        r = check(receipt(entries=[entry(max_test_age_days=1,
                                         declared_test_age_days=1.0)]))
        # age exactly 1 day equals limit: still ok
        self.assertEqual(r["verdict"], "ok")
        r = check(receipt(entries=[entry(
            rollback_tested_at="2026-11-25T02:00:00+08:00",
            declared_test_age_days=30.0, max_test_age_days=7)]))
        self.assertEqual(r["verdict"], "pending")

    def test_tested_in_future(self):
        self.assertEqual(check(receipt(entries=[entry(
            rollback_tested_at="2026-12-26T02:00:00+08:00")]))["verdict"],
            "invalid")

    def test_rollback_too_slow_pending(self):
        r = check(receipt(entries=[entry(
            rollback_duration_seconds=900)]))
        self.assertEqual(r["verdict"], "pending")

    def test_max_rollback_lax_pending(self):
        r = check(receipt(entries=[entry(max_rollback_seconds=7200)]))
        self.assertEqual(r["verdict"], "pending")

    def test_migration_not_reversible_pending(self):
        r = check(receipt(entries=[entry(migration_reversible=False)]))
        self.assertEqual(r["verdict"], "pending")

    def test_reversible_without_migration_invalid(self):
        self.assertEqual(check(receipt(entries=[entry(
            has_migration=False)]))["verdict"], "invalid")
        r = check(receipt(entries=[entry(
            has_migration=False, migration_reversible=False)]))
        self.assertEqual(r["verdict"], "ok")

    def test_bool_not_int(self):
        self.assertEqual(check(receipt(entries=[entry(
            rollback_attempts=True)]))["verdict"], "invalid")

    def test_attempts_too_few_pending(self):
        r = check(receipt(entries=[entry(
            rollback_attempts=2, rollback_successes=2)]))
        self.assertEqual(r["verdict"], "pending")

    def test_successes_over_attempts(self):
        self.assertEqual(check(receipt(entries=[entry(
            rollback_successes=6)]))["verdict"], "invalid")

    def test_success_rate_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_success_rate_pct=99.0)]))["verdict"], "invalid")

    def test_failures_pending_and_over(self):
        r = check(receipt(entries=[entry(
            rollback_successes=4, declared_success_rate_pct=80.0)],
            declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_min_rate_lax_and_ratchet(self):
        r = check(receipt(entries=[entry(
            min_success_rate_pct=80,
            baseline_min_success_rate_pct=100)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("ratchet" in p for p in r["pending"]))

    def test_min_rate_out_of_range(self):
        self.assertEqual(check(receipt(entries=[entry(
            min_success_rate_pct=10)]))["verdict"], "invalid")

    def test_rpo_over_pending_and_lax(self):
        r = check(receipt(entries=[entry(rpo_seconds=900)]))
        self.assertEqual(r["verdict"], "pending")
        r = check(receipt(entries=[entry(max_rpo_seconds=7200)]))
        self.assertEqual(r["verdict"], "pending")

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
            "rollback_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
