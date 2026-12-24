import copy
import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from benchmark_check import check


def entry(**kw):
    e = {"benchmark": "parse-10mb", "tool": "hyperfine",
         "baseline_ref": "abc1234", "current_ref": "def5678",
         "same_runner": True,
         "baseline_ms": 100.0, "current_ms": 103.0,
         "declared_change_pct": 3.0,
         "stddev_ms": 2.06, "declared_cv_pct": 2.0,
         "iterations": 50, "warmup_iterations": 5,
         "measured_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 24,
         "max_regression_pct": 5, "baseline_max_regression_pct": 5}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": "2026-12-25T02:00:00+08:00",
         "workflow": "ci.yml",
         "entries": [entry()] if entries is None else entries,
         "declared_entry_count": 1,
         "declared_regressed_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class BenchmarkCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_regression_named_and_counted(self):
        e = entry(current_ms=120.0, declared_change_pct=20.0,
                  stddev_ms=2.4, declared_cv_pct=2.0)
        r = check(receipt([e], declared_regressed_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["regressed_count"], 1)
        self.assertTrue(any("regression_over" in x
                            for x in r["pending"]))

    def test_hidden_regression_count_mismatch(self):
        e = entry(current_ms=120.0, declared_change_pct=20.0,
                  stddev_ms=2.4, declared_cv_pct=2.0)
        r = check(receipt([e], declared_regressed_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_change_pct_mismatch(self):
        r = check(receipt([entry(declared_change_pct=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_cv_mismatch(self):
        r = check(receipt([entry(declared_cv_pct=0.1)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_noise_too_high(self):
        e = entry(stddev_ms=20.6, declared_cv_pct=20.0)
        r = check(receipt([e]))
        self.assertTrue(any("noise_too_high" in x
                            for x in r["pending"]))

    def test_iterations_too_few(self):
        r = check(receipt([entry(iterations=5)]))
        self.assertTrue(any("iterations_too_few" in x
                            for x in r["pending"]))

    def test_warmup_too_few(self):
        r = check(receipt([entry(warmup_iterations=0)]))
        self.assertTrue(any("warmup_too_few" in x
                            for x in r["pending"]))

    def test_different_runner(self):
        r = check(receipt([entry(same_runner=False)]))
        self.assertTrue(any("different_runner" in x
                            for x in r["pending"]))

    def test_same_ref(self):
        r = check(receipt([entry(current_ref="abc1234")]))
        self.assertTrue(any("same_ref" in x for x in r["pending"]))

    def test_implausibly_fast(self):
        e = entry(current_ms=40.0, declared_change_pct=-60.0,
                  stddev_ms=0.8, declared_cv_pct=2.0)
        r = check(receipt([e]))
        self.assertTrue(any("implausibly_fast" in x
                            for x in r["pending"]))

    def test_threshold_too_lax(self):
        e = entry(max_regression_pct=50,
                  baseline_max_regression_pct=50)
        r = check(receipt([e]))
        self.assertTrue(any("too_lax" in x for x in r["pending"]))

    def test_threshold_loosened_ratchet(self):
        e = entry(max_regression_pct=10,
                  baseline_max_regression_pct=5)
        r = check(receipt([e]))
        self.assertTrue(any("ratchet_broken" in x
                            for x in r["pending"]))

    def test_stale_measurement(self):
        e = entry(measured_at="2026-12-20T02:00:00+08:00",
                  declared_age_hours=120.0)
        r = check(receipt([e]))
        self.assertTrue(any("measurement_stale" in x
                            for x in r["pending"]))

    def test_age_mismatch(self):
        r = check(receipt([entry(declared_age_hours=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_measured_in_future(self):
        e = entry(measured_at="2026-12-25T03:00:00+08:00")
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_benchmark(self):
        r = check(receipt([entry(), entry()],
                          declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_iterations_invalid(self):
        r = check(receipt([entry(iterations=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_baseline_invalid(self):
        r = check(receipt([entry(baseline_ms=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_unknown_tool(self):
        r = check(receipt([entry(tool="stopwatch")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(receipt([], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_rejected(self):
        r = check(receipt(synthetic=True))
        self.assertEqual(r["verdict"], "invalid")

    def test_price_and_green_claims_rejected(self):
        self.assertEqual(check(receipt(price=1))["verdict"],
                         "invalid")
        r = check(receipt(ci_green=True, cancel_authorized=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        r0 = receipt()
        r0["entries"][0]["benchmark_token"] = "should-not-echo"
        r = check(r0)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_no_network_source(self):
        src = (pathlib.Path(__file__).parent
               / "benchmark_check.py").read_text(encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_dry_run(self):
        out = subprocess.run(
            [sys.executable,
             str(pathlib.Path(__file__).parent
                 / "benchmark_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["mode"], "dry-run-no-network")
        self.assertFalse(data["ci_green"])
        self.assertFalse(data["cancel_authorized"])
        self.assertIsNone(data["price"])


if __name__ == "__main__":
    unittest.main()
