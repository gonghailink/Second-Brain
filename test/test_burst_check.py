#!/usr/bin/env python3
import copy
import unittest

from burst_check import check

BASE = {
    "checked_at": "2026-12-24T20:22:00+08:00",
    "maximum_peak_queue": 5,
    "maximum_drain_minutes": 30.0,
    "minimum_absorption_pct": 50.0,
    "episodes": [
        {"name": "push-wave", "trigger": "push",
         "started_at": "2026-12-24T19:00:00+08:00",
         "duration_minutes": 20, "burst_jobs": 10,
         "cancelled_superseded_jobs": 2,
         "baseline_running_jobs": 2, "baseline_queued_jobs": 0,
         "effective_slots": 10, "concurrency_limit": None,
         "avg_job_minutes": 10},
        {"name": "tag-wave", "trigger": "tag",
         "started_at": "2026-12-24T19:40:00+08:00",
         "duration_minutes": 30, "burst_jobs": 6,
         "cancelled_superseded_jobs": 0,
         "baseline_running_jobs": 0, "baseline_queued_jobs": 0,
         "effective_slots": 8, "concurrency_limit": None,
         "avg_job_minutes": 10}],
    "declared_episode_count": 2,
    "declared_burst_jobs": 16,
    "declared_net_burst_jobs": 14,
    "declared_max_peak_queue": 0,
    "declared_max_drain_minutes": 0.0,
    "synthetic": False,
    "price": None,
}


def variant(mutator):
    data = copy.deepcopy(BASE)
    mutator(data)
    return check(data)


class BurstCheckTest(unittest.TestCase):
    def test_base_ok(self):
        result = check(copy.deepcopy(BASE))
        self.assertEqual(result["verdict"], "ok")
        self.assertEqual(result["net_burst_jobs"], 14)
        self.assertFalse(result["ci_green"])
        self.assertFalse(result["cancel_authorized"])
        self.assertFalse(result["scaling_authorized"])
        self.assertIsNone(result["price"])

    def test_peak_queue_and_drain_pending(self):
        def mutate(d):
            d["episodes"][0]["burst_jobs"] = 30
            d["declared_burst_jobs"] = 36
            d["declared_net_burst_jobs"] = 34
            d["declared_max_peak_queue"] = 20
            d["declared_max_drain_minutes"] = 20.0
        result = variant(mutate)
        self.assertEqual(result["verdict"], "pending")
        self.assertIn("push-wave_peak_queue_above_maximum",
                      result["pending"])
        self.assertIn("push-wave_burst_rate_above_service_rate",
                      result["pending"])

    def test_drain_above_maximum(self):
        def mutate(d):
            d["maximum_drain_minutes"] = 1.0
            d["episodes"][0]["burst_jobs"] = 14
            d["declared_burst_jobs"] = 20
            d["declared_net_burst_jobs"] = 18
            d["declared_max_peak_queue"] = 4
            d["declared_max_drain_minutes"] = 4.0
        result = variant(mutate)
        self.assertIn("push-wave_drain_above_maximum",
                      result["pending"])

    def test_absorption_below_minimum(self):
        def mutate(d):
            d["minimum_absorption_pct"] = 90.0
            d["episodes"][0]["burst_jobs"] = 18
            d["declared_burst_jobs"] = 24
            d["declared_net_burst_jobs"] = 22
            d["declared_max_peak_queue"] = 8
            d["declared_max_drain_minutes"] = 8.0
        result = variant(mutate)
        self.assertIn("push-wave_absorption_below_minimum",
                      result["pending"])

    def test_concurrency_limit_caps_effective(self):
        def mutate(d):
            d["episodes"][0]["concurrency_limit"] = 4
            d["declared_max_peak_queue"] = 6
            d["declared_max_drain_minutes"] = 15.0
        result = variant(mutate)
        self.assertEqual(result["episodes"][0]["effective_slots"], 4)
        self.assertEqual(result["max_peak_queue"], 6)

    def test_cancelled_exceeds_burst(self):
        result = variant(
            lambda d: d["episodes"][0].update(
                cancelled_superseded_jobs=99))
        self.assertEqual(result["verdict"], "fail")
        self.assertIn("push-wave_cancelled_exceeds_burst",
                      result["errors"])

    def test_baseline_running_contradiction(self):
        result = variant(
            lambda d: d["episodes"][0].update(
                baseline_running_jobs=99))
        self.assertIn(
            "push-wave_baseline_running_exceeds_effective",
            result["errors"])

    def test_no_effective_capacity_pending(self):
        def mutate(d):
            d["episodes"][1]["effective_slots"] = 0
            d["declared_max_peak_queue"] = 6
            d["declared_max_drain_minutes"] = 0.0
        result = variant(mutate)
        self.assertIn("tag-wave_no_effective_capacity",
                      result["pending"])
        self.assertIsNone(result["episodes"][1]["drain_minutes"])

    def test_duplicate_and_trigger(self):
        result = variant(
            lambda d: d["episodes"][1].update(
                name="Push-Wave", trigger="webhook"))
        self.assertIn("Push-Wave_episode_duplicate",
                      result["errors"])

    def test_future_and_out_of_order(self):
        result = variant(
            lambda d: d["episodes"][1].update(
                started_at="2026-12-24T18:00:00+08:00"))
        self.assertIn("tag-wave_episodes_out_of_order",
                      result["errors"])
        result = variant(
            lambda d: d["episodes"][1].update(
                started_at="2026-12-24T21:00:00+08:00"))
        self.assertIn("tag-wave_started_in_future", result["errors"])

    def test_declared_mismatch(self):
        result = variant(
            lambda d: d.update(declared_net_burst_jobs=99))
        self.assertIn("declared_net_burst_jobs_mismatch",
                      result["errors"])

    def test_no_episodes_pending(self):
        def mutate(d):
            d.update(episodes=[], declared_episode_count=0,
                     declared_burst_jobs=0,
                     declared_net_burst_jobs=0,
                     declared_max_peak_queue=0,
                     declared_max_drain_minutes=None)
        result = variant(mutate)
        self.assertEqual(result["verdict"], "pending")
        self.assertIn("no_episodes", result["pending"])

    def test_synthetic_and_price_and_claims(self):
        result = variant(lambda d: d.update(synthetic=True))
        self.assertIn("synthetic_not_counted", result["errors"])
        result = variant(lambda d: d.update(price=1))
        self.assertIn("price_not_null", result["errors"])
        result = variant(
            lambda d: d.update(cancel_authorized=True))
        self.assertIn("cancel_claimed_authorized", result["errors"])
        result = variant(
            lambda d: d.update(scaling_authorized=True))
        self.assertIn("scaling_claimed_authorized", result["errors"])

    def test_credential_rejected_not_echoed(self):
        def mutate(d):
            d["episodes"][0]["token"] = "should-not-appear"
        result = variant(mutate)
        self.assertEqual(result["errors"],
                         ["credential_field_present"])
        self.assertNotIn("should-not-appear", str(result))

    def test_invalid_numbers(self):
        result = variant(
            lambda d: d["episodes"][0].update(duration_minutes=0))
        self.assertIn("push-wave_duration_minutes_invalid",
                      result["errors"])
        result = variant(
            lambda d: d["episodes"][0].update(burst_jobs=True))
        self.assertIn("push-wave_burst_jobs_invalid",
                      result["errors"])


if __name__ == "__main__":
    unittest.main()
