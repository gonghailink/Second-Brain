import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from flaky_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "buildpulse",
         "total_tests": 500, "flaky_tests": 0,
         "declared_flaky_rate_pct": 0.0, "runs_observed": 50,
         "triaged_count": 0, "quarantined_tests": 0,
         "expired_quarantine": 0, "max_flaky": 0,
         "baseline_max_flaky": 0,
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


def flaky_entry(**kw):
    # 5/500 = 1.0% flaky, triaged all, over max 0
    base = dict(flaky_tests=5, declared_flaky_rate_pct=1.0,
                triaged_count=5)
    base.update(kw)
    return entry(**base)


class FlakyCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_flaky_named_and_over(self):
        r = check(receipt([flaky_entry()], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("flaky_tests_present" in x
                            for x in r["pending"]))
        self.assertTrue(any("over_threshold" in x for x in r["pending"]))

    def test_hidden_over_count_mismatch(self):
        r = check(receipt([flaky_entry()], declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_rate_mismatch_derived(self):
        e = flaky_entry(declared_flaky_rate_pct=0.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_age_mismatch_derived(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_flaky_over_total_invalid(self):
        e = entry(flaky_tests=501, declared_flaky_rate_pct=100.2,
                  triaged_count=501)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_invalid(self):
        r = check(receipt([entry(tool="eyeball")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()], declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_tests_too_few(self):
        r = check(receipt([entry(total_tests=20)]))
        self.assertEqual(r["verdict"], "pending")

    def test_runs_too_few(self):
        r = check(receipt([entry(runs_observed=3)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("runs_too_few" in x for x in r["pending"]))

    def test_bool_count_invalid(self):
        r = check(receipt([entry(flaky_tests=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_untriaged_pending(self):
        e = flaky_entry(triaged_count=2)
        self.assertEqual(
            check(receipt([e], declared_over_count=1))["verdict"],
            "pending")

    def test_triaged_over_flaky_invalid(self):
        e = flaky_entry(triaged_count=9)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_expired_quarantine_pending(self):
        e = flaky_entry(quarantined_tests=2, expired_quarantine=1)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")

    def test_quarantined_over_flaky_invalid(self):
        e = flaky_entry(quarantined_tests=9)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_expired_over_quarantined_invalid(self):
        e = flaky_entry(quarantined_tests=1, expired_quarantine=2)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_threshold_too_lax(self):
        e = entry(max_flaky=20, baseline_max_flaky=20)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_ratchet_loosened(self):
        e = entry(max_flaky=2, baseline_max_flaky=0)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("ratchet" in x for x in r["pending"]))

    def test_observation_stale(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_observed_in_future_invalid(self):
        e = entry(observed_at="2026-12-25T03:00:00+08:00")
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_max_age_out_of_bounds_invalid(self):
        r = check(receipt([entry(max_age_hours=9999)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(receipt([], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_price_green_cancel_claims(self):
        for kw in (dict(synthetic=True), dict(price=1),
                   dict(ci_green=True), dict(cancel_authorized=True)):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt([entry(flaky_token="sekrit-value")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekrit-value", json.dumps(r))

    def test_dry_run_no_network(self):
        here = pathlib.Path(__file__).parent
        src = (here / "flaky_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        out = subprocess.run(
            [sys.executable, str(here / "flaky_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        body = json.loads(out.stdout)
        self.assertEqual(body["mode"], "dry-run-no-network")
        self.assertFalse(body["ci_green"])
        self.assertFalse(body["cancel_authorized"])
        self.assertIsNone(body["price"])


if __name__ == "__main__":
    unittest.main()
