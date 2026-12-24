import unittest

from chaos_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "chaos-mesh",
         "environment": "staging", "fault_type": "pod-kill",
         "steady_state_defined": True,
         "instances_total": 10, "instances_affected": 1,
         "declared_affected_pct": 10.0,
         "blast_radius_pct": 10, "max_blast_radius_pct": 20,
         "baseline_max_blast_radius_pct": 20,
         "baseline_success_rate_pct": 99.9,
         "during_success_rate_pct": 99.5,
         "declared_drop_pct": 0.4, "max_drop_pct": 1.0,
         "baseline_max_drop_pct": 1.0,
         "steady_state_held": True,
         "auto_rollback": True, "rollback_triggered": False,
         "recovery_seconds": 30, "max_recovery_seconds": 300,
         "experiment_minutes": 15, "max_experiment_minutes": 60,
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


class ChaosCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt(entries=[entry(chaos_token="x-secret")]))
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

    def test_tool_env_fault_invalid(self):
        for kw in ({"tool": "killall"}, {"environment": "laptop"},
                   {"fault_type": "meteor"}):
            self.assertEqual(check(receipt(entries=[entry(**kw)]))
                             ["verdict"], "invalid")

    def test_production_requires_auto_rollback(self):
        self.assertEqual(check(receipt(entries=[entry(
            environment="production", auto_rollback=False)]))["verdict"],
            "invalid")
        self.assertEqual(check(receipt(entries=[entry(
            environment="production", auto_rollback=True)]))["verdict"],
            "ok")

    def test_no_steady_state_hypothesis_pending(self):
        r = check(receipt(entries=[entry(steady_state_defined=False)]))
        self.assertEqual(r["verdict"], "pending")

    def test_bool_not_int(self):
        self.assertEqual(check(receipt(
            entries=[entry(instances_affected=True)]))["verdict"],
            "invalid")

    def test_affected_over_total(self):
        self.assertEqual(check(receipt(entries=[entry(
            instances_affected=11, declared_affected_pct=100.0)]))
            ["verdict"], "invalid")

    def test_no_fault_injected_pending(self):
        r = check(receipt(entries=[entry(instances_affected=0,
                                         declared_affected_pct=0.0)]))
        self.assertEqual(r["verdict"], "pending")

    def test_declared_affected_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_affected_pct=5.0)]))["verdict"], "invalid")

    def test_blast_over_limit_counts_over(self):
        r = check(receipt(entries=[entry(blast_radius_pct=30)],
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_hidden_over_count_invalid(self):
        r = check(receipt(entries=[entry(blast_radius_pct=30)],
                          declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_blast_limit_too_lax_and_ratchet(self):
        r = check(receipt(entries=[entry(max_blast_radius_pct=80,
                                         baseline_max_blast_radius_pct=80)]))
        self.assertEqual(r["verdict"], "pending")
        r = check(receipt(entries=[entry(max_blast_radius_pct=30,
                                         baseline_max_blast_radius_pct=20)]))
        self.assertEqual(r["verdict"], "pending")

    def test_declared_drop_mismatch_derived(self):
        self.assertEqual(check(receipt(entries=[entry(
            declared_drop_pct=0.0)]))["verdict"], "invalid")

    def test_drop_over_limit_counts_over_once(self):
        r = check(receipt(entries=[entry(
            blast_radius_pct=30, during_success_rate_pct=97.9,
            declared_drop_pct=2.0)], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_drop_limit_too_lax_and_ratchet(self):
        r = check(receipt(entries=[entry(max_drop_pct=10,
                                         baseline_max_drop_pct=10)]))
        self.assertEqual(r["verdict"], "pending")
        r = check(receipt(entries=[entry(max_drop_pct=2.0,
                                         baseline_max_drop_pct=1.0)]))
        self.assertEqual(r["verdict"], "pending")

    def test_steady_state_not_held_and_rollback_pending(self):
        for kw in ({"steady_state_held": False},
                   {"rollback_triggered": True}):
            r = check(receipt(entries=[entry(**kw)]))
            self.assertEqual(r["verdict"], "pending")

    def test_recovery_too_slow_pending(self):
        r = check(receipt(entries=[entry(recovery_seconds=600)]))
        self.assertEqual(r["verdict"], "pending")

    def test_experiment_overrun_and_too_long_pending(self):
        r = check(receipt(entries=[entry(experiment_minutes=90)]))
        self.assertEqual(r["verdict"], "pending")
        r = check(receipt(entries=[entry(max_experiment_minutes=600,
                                         experiment_minutes=15)]))
        self.assertEqual(r["verdict"], "pending")

    def test_too_few_instances_pending(self):
        r = check(receipt(entries=[entry(instances_total=2,
                                         instances_affected=1,
                                         declared_affected_pct=50.0)]))
        self.assertEqual(r["verdict"], "pending")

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
        src = open("chaos_check.py", encoding="utf-8").read()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
