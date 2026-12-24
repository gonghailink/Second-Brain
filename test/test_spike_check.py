import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from spike_check import check, main  # noqa: E402


def entry(**kw):
    e = {
        "target": "second-brain", "tool": "k6",
        "environment": "staging",
        "baseline_rps": 100, "spike_rps": 500,
        "declared_spike_multiple": 5.0,
        "ramp_seconds": 10, "hold_seconds": 120,
        "requests_total": 60000, "failed_requests": 60,
        "declared_error_rate_pct": 0.1,
        "baseline_p95_ms": 200, "spike_p95_ms": 420,
        "declared_p95_degradation_pct": 110.0,
        "recovery_seconds": 45,
        "max_error_rate_pct": 1.0,
        "max_p95_degradation_pct": 200.0,
        "max_recovery_seconds": 120,
        "baseline_max_error_rate_pct": 1.0,
        "observed_at": "2026-12-25T00:00:00+08:00",
        "declared_age_hours": 2.0, "max_age_hours": 24,
    }
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": entries if entries is not None else [entry()],
        "declared_entry_count": 1, "declared_over_count": 0,
        "synthetic": False, "price": None,
    }
    if entries is not None:
        r["declared_entry_count"] = len(entries)
    r.update(kw)
    return r


class SpikeCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_unreadable(self):
        self.assertEqual(main(["/nonexistent/spike.json"]), 2)

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = receipt()
        r["entries"][0]["spike_token"] = "x"
        out = check(r)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(out["errors"]))

    def test_synthetic_and_price_and_claims(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"ci_green": True}, {"cancel_authorized": True}):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_empty_pending(self):
        r = check(receipt(entries=[]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_spike_entries", r["pending"])

    def test_production_forbidden(self):
        r = check(receipt([entry(environment="production")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_multiple_mismatch_derived(self):
        r = check(receipt([entry(declared_spike_multiple=3.0)]))
        self.assertIn(
            "entry[0]_declared_spike_multiple_mismatch_derived",
            r["errors"])

    def test_multiple_too_small_pending(self):
        r = check(receipt([entry(spike_rps=150,
                                  declared_spike_multiple=1.5)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_multiple_too_small_not_spike",
                      r["pending"])

    def test_exact_double_counts_as_spike(self):
        r = check(receipt([entry(spike_rps=200,
                                  declared_spike_multiple=2.0)]))
        self.assertEqual(r["verdict"], "ok")

    def test_ramp_too_slow_pending(self):
        r = check(receipt([entry(ramp_seconds=61)]))
        self.assertIn("entry[0]_ramp_too_slow_not_sudden", r["pending"])

    def test_hold_too_short_pending(self):
        r = check(receipt([entry(hold_seconds=29)]))
        self.assertIn("entry[0]_hold_too_short_not_spike", r["pending"])

    def test_error_rate_mismatch_derived(self):
        r = check(receipt([entry(declared_error_rate_pct=0.5)]))
        self.assertIn(
            "entry[0]_declared_error_rate_pct_mismatch_derived",
            r["errors"])

    def test_failed_over_total(self):
        r = check(receipt([entry(failed_requests=60001)]))
        self.assertIn("entry[0]_failed_over_total", r["errors"])

    def test_degradation_mismatch_derived(self):
        r = check(receipt(
            [entry(declared_p95_degradation_pct=10.0)]))
        self.assertIn(
            "entry[0]_declared_p95_degradation_pct_mismatch_derived",
            r["errors"])

    def test_error_over_threshold_counts_over(self):
        e = entry(failed_requests=1200,
                  declared_error_rate_pct=2.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_degradation_over_threshold_counts_over(self):
        e = entry(spike_p95_ms=800,
                  declared_p95_degradation_pct=300.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["over_count"], 1)
        self.assertIn(
            "entry[0]_p95_degradation_over_threshold", r["pending"])

    def test_recovery_over_threshold_counts_over(self):
        r = check(receipt([entry(recovery_seconds=121)],
                          declared_over_count=1))
        self.assertEqual(r["over_count"], 1)

    def test_multiple_over_reasons_count_once(self):
        e = entry(failed_requests=1200,
                  declared_error_rate_pct=2.0,
                  recovery_seconds=999)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["over_count"], 1)

    def test_hidden_over_count_mismatch(self):
        e = entry(recovery_seconds=999)
        r = check(receipt([e], declared_over_count=0))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_lax_thresholds_pending(self):
        r = check(receipt([entry(max_error_rate_pct=6.0,
                                  baseline_max_error_rate_pct=6.0)]))
        self.assertIn("entry[0]_max_error_rate_too_lax", r["pending"])
        r = check(receipt([entry(max_p95_degradation_pct=501.0)]))
        self.assertIn("entry[0]_max_p95_degradation_too_lax",
                      r["pending"])
        r = check(receipt([entry(max_recovery_seconds=601,
                                  recovery_seconds=45)]))
        self.assertIn("entry[0]_max_recovery_too_lax", r["pending"])

    def test_ratchet_loosened_pending(self):
        r = check(receipt([entry(max_error_rate_pct=2.0)]))
        self.assertIn("entry[0]_threshold_loosened_ratchet_broken",
                      r["pending"])

    def test_bool_not_int(self):
        r = check(receipt([entry(requests_total=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_target", r["errors"])

    def test_stale_and_future_and_age_mismatch(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertIn("entry[0]_observation_stale", r["pending"])
        r = check(receipt(
            [entry(observed_at="2026-12-25T03:00:00+08:00")]))
        self.assertIn("entry[0]_observed_at_in_future", r["errors"])
        r = check(receipt([entry(declared_age_hours=5.0)]))
        self.assertIn(
            "entry[0]_declared_age_hours_mismatch_derived", r["errors"])

    def test_no_network_calls_in_source(self):
        src = (Path(__file__).parent / "spike_check.py").read_text()
        for bad in ("import urllib", "import requests", "import socket",
                    "import subprocess"):
            self.assertNotIn(bad, src)

    def test_cli_ok_file(self):
        p = Path(__file__).parent / "_spike_tmp.json"
        try:
            p.write_text(json.dumps(receipt()))
            out = subprocess.run(
                [sys.executable, str(Path(__file__).parent
                                     / "spike_check.py"), str(p)],
                capture_output=True, text=True)
            self.assertEqual(out.returncode, 0)
            self.assertEqual(json.loads(out.stdout)["verdict"], "ok")
        finally:
            p.unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
