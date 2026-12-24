import copy
import unittest
from pathlib import Path

import stress_check


def good():
    return {
        "checked_at": "2026-12-25T03:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "target": "second-brain", "tool": "k6",
            "environment": "staging",
            "expected_peak_rps": 1000, "breaking_point_rps": 1600,
            "declared_headroom_pct": 60.0,
            "min_headroom_pct": 50, "baseline_min_headroom_pct": 50,
            "peak_requests_total": 10000, "peak_requests_failed": 300,
            "declared_peak_error_rate_pct": 3.0,
            "max_peak_error_rate_pct": 10,
            "baseline_max_peak_error_rate_pct": 10,
            "ramp_steps": 8,
            "recovered": True, "recovery_seconds": 45,
            "max_recovery_seconds": 120,
            "baseline_max_recovery_seconds": 120,
            "observed_at": "2026-12-25T01:00:00+08:00",
            "declared_age_hours": 2.0, "max_age_hours": 72}],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None}


class StressCheckTest(unittest.TestCase):
    def verdict(self, mutate):
        r = copy.deepcopy(good())
        mutate(r)
        return stress_check.check(r)

    def test_good_valid(self):
        res = stress_check.check(good())
        self.assertEqual(res["verdict"], "valid")
        self.assertFalse(res["ci_green"])
        self.assertFalse(res["cancel_authorized"])
        self.assertIsNone(res["price"])

    def test_headroom_mismatch(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            declared_headroom_pct=90.0))
        self.assertEqual(res["verdict"], "invalid")

    def test_headroom_below_min_over(self):
        def m(r):
            e = r["entries"][0]
            e["breaking_point_rps"] = 1200
            e["declared_headroom_pct"] = 20.0
            r["declared_over_count"] = 1
        res = self.verdict(m)
        self.assertEqual(res["over_count"], 1)
        self.assertEqual(res["verdict"], "pending")

    def test_headroom_exact_min_passes(self):
        def m(r):
            e = r["entries"][0]
            e["breaking_point_rps"] = 1500
            e["declared_headroom_pct"] = 50.0
        self.assertEqual(self.verdict(m)["verdict"], "valid")

    def test_breaking_not_above_peak(self):
        def m(r):
            e = r["entries"][0]
            e["breaking_point_rps"] = 1000
            e["declared_headroom_pct"] = 0.0
            r["declared_over_count"] = 1
        res = self.verdict(m)
        self.assertTrue(any("not_above_peak" in x
                            for x in res["pending"]))

    def test_peak_error_rate_mismatch(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            declared_peak_error_rate_pct=0.1))
        self.assertEqual(res["verdict"], "invalid")

    def test_peak_error_over(self):
        def m(r):
            e = r["entries"][0]
            e["peak_requests_failed"] = 2000
            e["declared_peak_error_rate_pct"] = 20.0
            r["declared_over_count"] = 1
        self.assertEqual(self.verdict(m)["over_count"], 1)

    def test_failed_exceeds_total(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            peak_requests_failed=20000))
        self.assertEqual(res["verdict"], "invalid")

    def test_bool_not_int(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            peak_requests_total=True))
        self.assertEqual(res["verdict"], "invalid")

    def test_production_forbidden(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            environment="production"))
        self.assertEqual(res["verdict"], "invalid")

    def test_ramp_steps_too_few(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            ramp_steps=2))
        self.assertEqual(res["verdict"], "pending")

    def test_not_recovered(self):
        def m(r):
            r["entries"][0]["recovered"] = False
            r["declared_over_count"] = 1
        res = self.verdict(m)
        self.assertEqual(res["over_count"], 1)
        self.assertTrue(any("not_recovered" in x
                            for x in res["pending"]))

    def test_recovery_too_slow_over(self):
        def m(r):
            r["entries"][0]["recovery_seconds"] = 600
            r["declared_over_count"] = 1
        self.assertEqual(self.verdict(m)["over_count"], 1)

    def test_hidden_over_count_mismatch(self):
        def m(r):
            r["entries"][0]["recovery_seconds"] = 600
        res = self.verdict(m)
        self.assertEqual(res["verdict"], "invalid")

    def test_min_headroom_loosened_ratchet(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            min_headroom_pct=20))
        self.assertTrue(any("loosened" in x for x in res["pending"]))

    def test_max_rate_loosened_ratchet(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            max_peak_error_rate_pct=20))
        self.assertTrue(any("loosened" in x for x in res["pending"]))

    def test_too_lax_thresholds(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            min_headroom_pct=5, baseline_min_headroom_pct=5))
        self.assertTrue(any("too_lax" in x for x in res["pending"]))

    def test_stale_observation(self):
        def m(r):
            e = r["entries"][0]
            e["observed_at"] = "2026-12-20T01:00:00+08:00"
            e["declared_age_hours"] = 122.0
        res = self.verdict(m)
        self.assertTrue(any("stale" in x for x in res["pending"]))

    def test_future_observation(self):
        def m(r):
            e = r["entries"][0]
            e["observed_at"] = "2026-12-25T05:00:00+08:00"
            e["declared_age_hours"] = -2.0
        self.assertEqual(self.verdict(m)["verdict"], "invalid")

    def test_age_mismatch(self):
        res = self.verdict(lambda r: r["entries"][0].update(
            declared_age_hours=0.5))
        self.assertEqual(res["verdict"], "invalid")

    def test_duplicate_target(self):
        def m(r):
            r["entries"].append(copy.deepcopy(r["entries"][0]))
            r["declared_entry_count"] = 2
        self.assertEqual(self.verdict(m)["verdict"], "invalid")

    def test_empty_entries(self):
        def m(r):
            r["entries"] = []
            r["declared_entry_count"] = 0
        self.assertEqual(self.verdict(m)["verdict"], "invalid")

    def test_synthetic_rejected(self):
        res = self.verdict(lambda r: r.update(synthetic=True))
        self.assertEqual(res["verdict"], "invalid")

    def test_ci_green_claimed(self):
        res = self.verdict(lambda r: r.update(ci_green=True))
        self.assertEqual(res["verdict"], "invalid")
        self.assertFalse(res["ci_green"])

    def test_cancel_claimed(self):
        res = self.verdict(lambda r: r.update(cancel_authorized=True))
        self.assertEqual(res["verdict"], "invalid")
        self.assertFalse(res["cancel_authorized"])

    def test_price_not_null(self):
        res = self.verdict(lambda r: r.update(price=15))
        self.assertEqual(res["verdict"], "invalid")

    def test_credential_field_rejected(self):
        def m(r):
            r["entries"][0]["stress_token"] = "x"
        res = self.verdict(m)
        self.assertEqual(res["verdict"], "invalid")
        self.assertNotIn("x", str(res["errors"]))

    def test_no_network_source(self):
        src = Path(stress_check.__file__).read_text(encoding="utf-8")
        for bad in ("import urllib", "import requests", "import socket",
                    "import subprocess"):
            self.assertNotIn(bad, src)

    def test_dry_run(self):
        self.assertEqual(stress_check.main([]), 1)

    def test_unreadable(self):
        self.assertEqual(stress_check.main(["/nonexistent/x.json"]), 2)


if __name__ == "__main__":
    unittest.main()
