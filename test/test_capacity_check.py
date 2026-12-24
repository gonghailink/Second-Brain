#!/usr/bin/env python3
import copy
import unittest

from capacity_check import check

BASE = {
    "checked_at": "2026-12-24T20:05:00+08:00",
    "horizon_minutes": 60,
    "minimum_headroom_pct": 10.0,
    "maximum_drain_minutes": 30.0,
    "pools": [
        {"name": "mac", "labels": ["macos-14"],
         "online_runners": 2, "slots_per_runner": 1,
         "reserved_slots": 0, "concurrency_limit": None,
         "running_jobs": 1, "queued_jobs": 0,
         "avg_job_minutes": 20, "arrivals_per_hour": 3,
         "target_utilization_pct": 80},
        {"name": "linux", "labels": ["ubuntu-24.04"],
         "online_runners": 4, "slots_per_runner": 2,
         "reserved_slots": 1, "concurrency_limit": 6,
         "running_jobs": 3, "queued_jobs": 1,
         "avg_job_minutes": 15, "arrivals_per_hour": 12,
         "target_utilization_pct": 75}],
    "declared_pool_count": 2,
    "declared_effective_slots": 8,
    "declared_demand_slots": 5,
    "declared_shortfall_slots": 0,
    "declared_max_utilization_pct": 66.67,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


class CapacityCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["effective_slots"], 8)
        self.assertEqual(r["demand_slots"], 5)
        self.assertEqual(r["pools"][0]["required_slots"], 2)
        self.assertEqual(r["pools"][1]["drain_minutes"], 2.5)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["scaling_authorized"])

    def test_no_pools_pending(self):
        r = check(variant(pools=[], declared_pool_count=0,
                          declared_effective_slots=0,
                          declared_demand_slots=0,
                          declared_max_utilization_pct=None))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_pools", r["pending"])

    def test_demand_over_capacity(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["queued_jobs"] = 5
        rec["declared_demand_slots"] = 10
        rec["declared_shortfall_slots"] = 4
        rec["declared_max_utilization_pct"] = 300.0
        r = check(rec)
        self.assertIn("mac_demand_over_capacity", r["pending"])
        self.assertIn("mac_headroom_below_minimum", r["pending"])

    def test_utilization_above_target(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][1]["queued_jobs"] = 2
        rec["declared_demand_slots"] = 6
        rec["declared_max_utilization_pct"] = 83.33
        r = check(rec)
        self.assertIn("linux_utilization_above_target",
                      r["pending"])

    def test_forecast_shortfall(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["arrivals_per_hour"] = 30
        rec["declared_shortfall_slots"] = 11
        r = check(rec)
        self.assertEqual(r["pools"][0]["required_slots"], 13)
        self.assertIn("mac_forecast_shortfall", r["pending"])

    def test_concurrency_cap_below_forecast(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][1]["arrivals_per_hour"] = 36
        rec["declared_shortfall_slots"] = 6
        r = check(rec)
        self.assertIn("linux_concurrency_cap_below_forecast",
                      r["pending"])

    def test_drain_above_maximum(self):
        rec = copy.deepcopy(BASE)
        rec["maximum_drain_minutes"] = 2.0
        r = check(rec)
        self.assertIn("linux_drain_above_maximum", r["pending"])

    def test_no_effective_capacity(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["online_runners"] = 0
        rec["pools"][0]["running_jobs"] = 0
        rec["declared_effective_slots"] = 6
        rec["declared_demand_slots"] = 4
        rec["declared_shortfall_slots"] = 2
        r = check(rec)
        self.assertIn("mac_no_effective_capacity", r["pending"])
        self.assertIsNone(r["pools"][0]["utilization_pct"])

    def test_running_exceeds_effective_is_error(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["running_jobs"] = 3
        rec["declared_demand_slots"] = 7
        rec["declared_shortfall_slots"] = 1
        rec["declared_max_utilization_pct"] = 150.0
        r = check(rec)
        self.assertIn("mac_running_exceeds_effective", r["errors"])

    def test_reserved_exceeds_gross(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["reserved_slots"] = 3
        r = check(rec)
        self.assertIn("mac_reserved_exceeds_gross", r["errors"])

    def test_duplicate_pool_and_labels(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][1]["name"] = "MAC"
        self.assertIn("MAC_pool_duplicate", check(rec)["errors"])
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["labels"] = ["macos-14", "MacOS-14"]
        self.assertIn("mac_labels_duplicate", check(rec)["errors"])

    def test_invalid_numbers(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["target_utilization_pct"] = 0
        self.assertIn("mac_target_utilization_pct_invalid",
                      check(rec)["errors"])
        rec = copy.deepcopy(BASE)
        rec["pools"][0]["avg_job_minutes"] = 0
        self.assertIn("mac_avg_job_minutes_invalid",
                      check(rec)["errors"])
        self.assertIn("horizon_minutes_invalid",
                      check(variant(horizon_minutes=0))["errors"])

    def test_declared_mismatch(self):
        self.assertIn("declared_effective_slots_mismatch",
                      check(variant(declared_effective_slots=9))
                      ["errors"])
        self.assertIn("declared_max_utilization_pct_mismatch",
                      check(variant(
                          declared_max_utilization_pct=50.0))
                      ["errors"])

    def test_required_runners_accounts_reserved(self):
        rec = copy.deepcopy(BASE)
        rec["pools"][1]["arrivals_per_hour"] = 24
        rec["declared_shortfall_slots"] = 2
        r = check(rec)
        self.assertEqual(r["pools"][1]["required_slots"], 8)
        self.assertEqual(r["pools"][1]["required_runners"], 5)

    def test_synthetic_credential_price_claims(self):
        self.assertIn("synthetic_not_counted",
                      check(variant(synthetic=True))["errors"])
        rec = variant()
        rec["pools"][0]["token"] = "x"
        self.assertEqual(check(rec)["errors"],
                         ["credential_field_present"])
        self.assertIn("price_not_null",
                      check(variant(price=1))["errors"])
        self.assertIn("cancel_claimed_authorized",
                      check(variant(cancel_authorized=True))
                      ["errors"])
        self.assertIn("scaling_claimed_authorized",
                      check(variant(scaling_authorized=True))
                      ["errors"])


if __name__ == "__main__":
    unittest.main()
