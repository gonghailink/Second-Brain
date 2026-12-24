#!/usr/bin/env python3
import copy
import unittest

from demand_check import check

BASE = {
    "checked_at": "2026-12-24T12:05:00+08:00",
    "window_start": "2026-12-24T08:00:00+08:00",
    "window_end": "2026-12-24T12:00:00+08:00",
    "bucket_minutes": 60,
    "buckets": [
        {"started_at": "2026-12-24T08:00:00+08:00",
         "requested_jobs": 10, "cancelled_jobs": 1,
         "avg_job_minutes": 20, "peak_concurrent_jobs": 4},
        {"started_at": "2026-12-24T09:00:00+08:00",
         "requested_jobs": 12, "cancelled_jobs": 0,
         "avg_job_minutes": 20, "peak_concurrent_jobs": 5},
        {"started_at": "2026-12-24T10:00:00+08:00",
         "requested_jobs": 11, "cancelled_jobs": 1,
         "avg_job_minutes": 10, "peak_concurrent_jobs": 4},
        {"started_at": "2026-12-24T11:00:00+08:00",
         "requested_jobs": 13, "cancelled_jobs": 0,
         "avg_job_minutes": 10, "peak_concurrent_jobs": 6}],
    "sources": [{"name": "ci", "requested_jobs": 26},
                {"name": "release", "requested_jobs": 20}],
    "declared_bucket_count": 4,
    "declared_requested_jobs": 46,
    "declared_cancelled_jobs": 2,
    "declared_runner_minutes": 650.0,
    "declared_peak_concurrent_jobs": 6,
    "synthetic": False,
    "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r.update(kw)
    return r


class DemandCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(BASE)
        self.assertEqual(r["verdict"], "ok", r)
        self.assertEqual(r["net_jobs"], 44)
        self.assertEqual(r["runner_minutes"], 650.0)
        self.assertEqual(r["gross_runner_minutes"], 680.0)
        self.assertEqual(r["arrival_rate_per_hour"], 11.5)
        self.assertEqual(r["burst_ratio"], 1.13)
        self.assertEqual(r["growth_pct"], 9.09)
        self.assertEqual(r["sources"][0]["share_pct"], 56.52)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["scaling_authorized"])

    def test_no_buckets_pending(self):
        r = check(variant(buckets=[], sources=None,
                          declared_bucket_count=0,
                          declared_requested_jobs=0,
                          declared_cancelled_jobs=0,
                          declared_runner_minutes=0.0,
                          declared_peak_concurrent_jobs=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_buckets", r["pending"])

    def test_bucket_gap_pending(self):
        rec = copy.deepcopy(BASE)
        rec["buckets"] = [rec["buckets"][0], rec["buckets"][2],
                          rec["buckets"][3]]
        rec["sources"] = None
        rec["declared_bucket_count"] = 3
        rec["declared_requested_jobs"] = 34
        rec["declared_cancelled_jobs"] = 2
        rec["declared_runner_minutes"] = 410.0
        r = check(rec)
        self.assertIn("bucket_gap", r["pending"])

    def test_bucket_overlap_and_window_edges(self):
        rec = copy.deepcopy(BASE)
        rec["buckets"][1]["started_at"] = \
            "2026-12-24T08:30:00+08:00"
        self.assertIn("bucket_overlap", check(rec)["errors"])
        rec = copy.deepcopy(BASE)
        rec["window_start"] = "2026-12-24T07:00:00+08:00"
        self.assertIn("buckets_do_not_start_at_window_start",
                      check(rec)["errors"])
        rec = copy.deepcopy(BASE)
        rec["window_end"] = "2026-12-24T13:00:00+08:00"
        self.assertIn("buckets_do_not_end_at_window_end",
                      check(rec)["errors"])

    def test_burst_above_maximum(self):
        rec = copy.deepcopy(BASE)
        rec["buckets"][3]["requested_jobs"] = 120
        rec["sources"] = None
        rec["declared_requested_jobs"] = 153
        rec["declared_runner_minutes"] = 1720.0
        r = check(rec)
        self.assertIn("burst_ratio_above_maximum", r["pending"])
        self.assertEqual(r["peak_bucket_jobs"], 120)

    def test_growth_above_maximum(self):
        rec = copy.deepcopy(BASE)
        for b in rec["buckets"][:2]:
            b["requested_jobs"] = 4
            b["cancelled_jobs"] = 0
        rec["sources"] = None
        rec["declared_requested_jobs"] = 32
        rec["declared_cancelled_jobs"] = 1
        rec["declared_runner_minutes"] = 390.0
        r = check(rec)
        self.assertEqual(r["growth_pct"], 200.0)
        self.assertIn("growth_above_maximum", r["pending"])

    def test_growth_from_zero(self):
        rec = copy.deepcopy(BASE)
        for b in rec["buckets"][:2]:
            b["requested_jobs"] = 0
            b["cancelled_jobs"] = 0
            b["avg_job_minutes"] = 0
        rec["sources"] = None
        rec["declared_requested_jobs"] = 24
        rec["declared_cancelled_jobs"] = 1
        rec["declared_runner_minutes"] = 230.0
        self.assertIn("growth_from_zero_demand",
                      check(rec)["pending"])

    def test_cancellation_above_maximum(self):
        rec = copy.deepcopy(BASE)
        rec["buckets"][0]["cancelled_jobs"] = 8
        rec["buckets"][2]["cancelled_jobs"] = 6
        rec["declared_cancelled_jobs"] = 14
        rec["declared_runner_minutes"] = 460.0
        r = check(rec)
        self.assertIn("cancellation_above_maximum", r["pending"])

    def test_cancelled_exceeds_requested(self):
        rec = copy.deepcopy(BASE)
        rec["buckets"][0]["cancelled_jobs"] = 11
        self.assertIn("buckets[0]_cancelled_exceeds_requested",
                      check(rec)["errors"])

    def test_source_share_and_total(self):
        rec = copy.deepcopy(BASE)
        rec["sources"] = [{"name": "ci", "requested_jobs": 42},
                          {"name": "release",
                           "requested_jobs": 4}]
        self.assertIn("ci_source_share_above_maximum",
                      check(rec)["pending"])
        rec["sources"][1]["requested_jobs"] = 3
        self.assertIn("sources_total_mismatch",
                      check(rec)["errors"])

    def test_source_duplicate(self):
        rec = copy.deepcopy(BASE)
        rec["sources"][1]["name"] = "CI"
        self.assertIn("CI_source_duplicate", check(rec)["errors"])

    def test_invalid_numbers(self):
        rec = copy.deepcopy(BASE)
        rec["buckets"][0]["avg_job_minutes"] = 0
        self.assertIn("buckets[0]_avg_job_minutes_invalid",
                      check(rec)["errors"])
        self.assertIn("bucket_minutes_invalid",
                      check(variant(bucket_minutes=0))["errors"])
        self.assertIn("maximum_burst_ratio_invalid",
                      check(variant(maximum_burst_ratio=0))
                      ["errors"])
        self.assertIn("window_invalid", check(variant(
            window_end="2026-12-24T08:00:00+08:00"))["errors"])

    def test_declared_mismatch(self):
        self.assertIn("declared_requested_jobs_mismatch",
                      check(variant(declared_requested_jobs=47))
                      ["errors"])
        self.assertIn("declared_runner_minutes_mismatch",
                      check(variant(declared_runner_minutes=600.0))
                      ["errors"])
        self.assertIn("declared_peak_concurrent_jobs_mismatch",
                      check(variant(
                          declared_peak_concurrent_jobs=7))
                      ["errors"])

    def test_zero_demand_window(self):
        rec = copy.deepcopy(BASE)
        for b in rec["buckets"]:
            b["requested_jobs"] = 0
            b["cancelled_jobs"] = 0
            b["avg_job_minutes"] = 0
            b["peak_concurrent_jobs"] = 0
        rec["sources"] = None
        rec.update(declared_requested_jobs=0,
                   declared_cancelled_jobs=0,
                   declared_runner_minutes=0.0,
                   declared_peak_concurrent_jobs=0)
        r = check(rec)
        self.assertEqual(r["verdict"], "ok", r)
        self.assertIsNone(r["burst_ratio"])

    def test_synthetic_credential_price_claims(self):
        self.assertIn("synthetic_not_counted",
                      check(variant(synthetic=True))["errors"])
        rec = variant()
        rec["buckets"][0]["token"] = "x"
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
