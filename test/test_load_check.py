import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from load_check import check, main

CHECKED = "2026-12-25T01:00:00+08:00"
OBSERVED = "2026-12-24T23:00:00+08:00"


def entry(**kw):
    e = {"target": "second-brain", "tool": "k6",
         "environment": "staging", "virtual_users": 50,
         "duration_seconds": 300, "requests_total": 30000,
         "failed_requests": 30, "declared_error_rate_pct": 0.1,
         "declared_throughput_rps": 100.0,
         "p95_ms": 420, "p99_ms": 800, "max_p95_ms": 500,
         "max_error_rate_pct": 1.0,
         "baseline_max_error_rate_pct": 1.0,
         "observed_at": OBSERVED, "declared_age_hours": 2.0,
         "max_age_hours": 24}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": CHECKED, "workflow": "ci.yml",
         "entries": entries if entries is not None else [entry()],
         "synthetic": False, "price": None}
    r["declared_entry_count"] = len(r["entries"])
    r["declared_over_count"] = kw.pop("over", 0)
    r.update(kw)
    return r


class LoadCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        self.assertIn("no_load_entries", check(receipt([]))["pending"])

    def test_production_forbidden(self):
        r = check(receipt([entry(environment="production")]))
        self.assertIn("entry[0]_load_on_production_forbidden", r["errors"])

    def test_bad_tool_env(self):
        r = check(receipt([entry(tool="ab", environment="dev")]))
        self.assertIn("entry[0]_tool_invalid", r["errors"])
        self.assertIn("entry[0]_environment_invalid", r["errors"])

    def test_too_few_vus_short(self):
        r = check(receipt([entry(virtual_users=5, duration_seconds=30,
                                 declared_throughput_rps=1000.0)]))
        self.assertIn("entry[0]_too_few_virtual_users_not_load",
                      r["pending"])
        self.assertIn("entry[0]_duration_too_short_not_load", r["pending"])

    def test_bool_vus(self):
        r = check(receipt([entry(virtual_users=True)]))
        self.assertIn("entry[0]_virtual_users_invalid", r["errors"])

    def test_failed_over_total(self):
        r = check(receipt([entry(failed_requests=30001)]))
        self.assertIn("entry[0]_failed_over_total", r["errors"])

    def test_error_rate_mismatch(self):
        r = check(receipt([entry(declared_error_rate_pct=0.0)]))
        self.assertIn(
            "entry[0]_declared_error_rate_pct_mismatch_derived",
            r["errors"])

    def test_throughput_mismatch(self):
        r = check(receipt([entry(declared_throughput_rps=200.0)]))
        self.assertIn(
            "entry[0]_declared_throughput_rps_mismatch_derived",
            r["errors"])

    def test_p99_below_p95(self):
        r = check(receipt([entry(p99_ms=100)]))
        self.assertIn("entry[0]_p99_below_p95_inconsistent", r["errors"])

    def test_p95_over_counts_over(self):
        r = check(receipt([entry(p95_ms=600, p99_ms=900)], over=1))
        self.assertEqual(r["over_count"], 1)
        self.assertIn("entry[0]_p95_over_threshold", r["pending"])

    def test_error_rate_over_counts_once(self):
        r = check(receipt([entry(failed_requests=600,
                                 declared_error_rate_pct=2.0,
                                 p95_ms=600, p99_ms=900)], over=1))
        self.assertEqual(r["over_count"], 1)

    def test_hidden_over_mismatch(self):
        r = check(receipt([entry(p95_ms=600, p99_ms=900)], over=0))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_lax_thresholds(self):
        r = check(receipt([entry(max_p95_ms=9000,
                                 max_error_rate_pct=10.0,
                                 baseline_max_error_rate_pct=10.0)]))
        self.assertIn("entry[0]_max_p95_too_lax", r["pending"])
        self.assertIn("entry[0]_max_error_rate_too_lax", r["pending"])

    def test_ratchet_loosened(self):
        r = check(receipt([entry(max_error_rate_pct=2.0)]))
        self.assertIn("entry[0]_threshold_loosened_ratchet_broken",
                      r["pending"])

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_target", r["errors"])

    def test_future_and_stale(self):
        r = check(receipt([entry(observed_at="2026-12-25T02:00:00+08:00")]))
        self.assertIn("entry[0]_observed_at_in_future", r["errors"])
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertIn("entry[0]_observation_stale", r["pending"])

    def test_age_mismatch(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertIn("entry[0]_declared_age_hours_mismatch_derived",
                      r["errors"])

    def test_synthetic_price_claims(self):
        r = check(receipt(synthetic=True, price=1, ci_green=True,
                          cancel_authorized=True))
        for e in ("synthetic_not_false", "price_not_null",
                  "ci_green_claimed", "cancel_authorized_claimed"):
            self.assertIn(e, r["errors"])

    def test_credential_rejected(self):
        bad = receipt()
        bad["entries"][0]["load_token"] = "x"
        r = check(bad)
        self.assertEqual(r["errors"], ["credential_field_present"])

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])

    def test_no_network_source(self):
        src = (Path(__file__).parent / "load_check.py").read_text()
        for w in ("import urllib", "import requests", "import socket",
                  "import subprocess"):
            self.assertNotIn(w, src)

    def test_main_dry_and_file(self):
        self.assertEqual(main([]), 1)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "r.json"
            p.write_text(json.dumps(receipt()))
            self.assertEqual(main([str(p)]), 0)
            p.write_text("{bad")
            self.assertEqual(main([str(p)]), 2)


if __name__ == "__main__":
    unittest.main()
