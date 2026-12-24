#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import signing_check as sc

CHECKED = "2026-12-25T02:00:00+08:00"
OBSERVED = "2026-12-25T00:00:00+08:00"


def entry(**kw):
    e = {"target": "second-brain", "kind": "release",
         "method": "cosign",
         "artifacts_total": 10, "artifacts_signed": 10,
         "artifacts_verified": 10,
         "declared_signed_rate_pct": 100.0,
         "declared_verified_rate_pct": 100.0,
         "max_unsigned": 0,
         "min_verified_rate_pct": 100,
         "baseline_min_verified_rate_pct": 100,
         "long_lived_key_used": False,
         "verify_skipped": False,
         "key_days_remaining": 90,
         "min_key_days_remaining": 30,
         "observed_at": OBSERVED,
         "declared_age_hours": 2.0, "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": CHECKED, "workflow": "release.yml",
         "entries": entries,
         "declared_entry_count": len(entries),
         "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class SigningCheckTest(unittest.TestCase):
    def test_valid(self):
        r = sc.check(receipt())
        self.assertEqual(r["verdict"], "valid", r)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_unsigned_present_over(self):
        e = entry(artifacts_signed=9, artifacts_verified=9,
                  declared_signed_rate_pct=90.0)
        r = sc.check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_unsigned_artifacts_present", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_max_unsigned_lax(self):
        r = sc.check(receipt([entry(max_unsigned=1)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_max_unsigned_too_lax", r["pending"])

    def test_signed_rate_mismatch(self):
        r = sc.check(receipt([entry(declared_signed_rate_pct=99.0)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_declared_signed_rate_mismatch", r["errors"])

    def test_verified_rate_mismatch(self):
        r = sc.check(receipt([entry(declared_verified_rate_pct=50.0)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_declared_verified_rate_mismatch",
                      r["errors"])

    def test_verified_exceeds_signed(self):
        e = entry(artifacts_signed=5, artifacts_verified=6,
                  declared_signed_rate_pct=50.0,
                  declared_verified_rate_pct=120.0)
        r = sc.check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_verified_exceeds_signed", r["errors"])

    def test_signed_exceeds_total(self):
        e = entry(artifacts_signed=11, artifacts_verified=10,
                  declared_signed_rate_pct=110.0,
                  declared_verified_rate_pct=90.91)
        r = sc.check(receipt([e]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_signed_exceeds_total", r["errors"])

    def test_verified_rate_below_min_over(self):
        e = entry(artifacts_verified=9,
                  declared_verified_rate_pct=90.0)
        r = sc.check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_verified_rate_below_min", r["pending"])

    def test_verified_rate_at_min_ok(self):
        e = entry(artifacts_verified=9,
                  declared_verified_rate_pct=90.0,
                  min_verified_rate_pct=90,
                  baseline_min_verified_rate_pct=90)
        r = sc.check(receipt([e]))
        self.assertEqual(r["verdict"], "valid", r)

    def test_min_verified_too_lax(self):
        e = entry(min_verified_rate_pct=50,
                  baseline_min_verified_rate_pct=None)
        r = sc.check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_min_verified_rate_too_lax", r["pending"])

    def test_min_verified_loosened_ratchet(self):
        e = entry(min_verified_rate_pct=95,
                  baseline_min_verified_rate_pct=100)
        r = sc.check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn(
            "entry0_min_verified_rate_loosened_ratchet_broken",
            r["pending"])

    def test_long_lived_key_over(self):
        r = sc.check(receipt([entry(long_lived_key_used=True)],
                             declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_long_lived_key_used", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_verify_skipped_over(self):
        r = sc.check(receipt([entry(verify_skipped=True)],
                             declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_verify_skipped_enabled", r["pending"])

    def test_bool_gates_non_bool_invalid(self):
        r = sc.check(receipt([entry(long_lived_key_used="no")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_long_lived_key_used_invalid", r["errors"])
        r = sc.check(receipt([entry(verify_skipped=0)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_verify_skipped_invalid", r["errors"])

    def test_key_days_below_min_over(self):
        r = sc.check(receipt([entry(key_days_remaining=10)],
                             declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_key_days_below_min", r["pending"])

    def test_key_days_at_min_ok(self):
        r = sc.check(receipt([entry(key_days_remaining=30)]))
        self.assertEqual(r["verdict"], "valid", r)

    def test_min_key_days_too_lax(self):
        r = sc.check(receipt([entry(min_key_days_remaining=1)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_min_key_days_too_lax", r["pending"])

    def test_kind_method_whitelist(self):
        r = sc.check(receipt([entry(kind="binary")]))
        self.assertIn("entry0_kind_not_whitelisted", r["errors"])
        r = sc.check(receipt([entry(method="md5sum")]))
        self.assertIn("entry0_method_not_whitelisted", r["errors"])

    def test_bool_count_invalid(self):
        r = sc.check(receipt([entry(artifacts_signed=True)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_artifacts_signed_invalid", r["errors"])

    def test_total_zero_invalid(self):
        e = entry(artifacts_total=0, artifacts_signed=0,
                  artifacts_verified=0,
                  declared_signed_rate_pct=0.0,
                  declared_verified_rate_pct=0.0)
        r = sc.check(receipt([e]))
        self.assertIn("entry0_artifacts_total_zero", r["errors"])

    def test_zero_signed_verified_rate_zero(self):
        e = entry(artifacts_signed=0, artifacts_verified=0,
                  declared_signed_rate_pct=0.0,
                  declared_verified_rate_pct=0.0)
        r = sc.check(receipt([e], declared_over_count=1))
        self.assertNotIn("entry0_declared_verified_rate_mismatch",
                         r["errors"])
        self.assertIn("entry0_unsigned_artifacts_present", r["pending"])

    def test_duplicate_target(self):
        r = sc.check(receipt([entry(), entry()],
                             declared_entry_count=2))
        self.assertIn("entry1_target_duplicate", r["errors"])

    def test_empty_entries_pending(self):
        r = sc.check(receipt([], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_declared_counts_mismatch(self):
        r = sc.check(receipt(declared_entry_count=5))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = sc.check(receipt(declared_over_count=3))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_synthetic_price_claims(self):
        self.assertIn("synthetic_not_false",
                      sc.check(receipt(synthetic=True))["errors"])
        self.assertIn("price_not_null",
                      sc.check(receipt(price=1))["errors"])
        r = sc.check(receipt(ci_green=True, cancel_authorized=True))
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_no_echo(self):
        bad = receipt()
        bad["entries"][0]["signing_key"] = "should-not-echo"
        r = sc.check(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_stale_and_future_and_age_mismatch(self):
        e = entry(observed_at="2026-12-20T00:00:00+08:00",
                  declared_age_hours=122.0)
        r = sc.check(receipt([e]))
        self.assertIn("entry0_observation_stale", r["pending"])
        e = entry(observed_at="2026-12-26T00:00:00+08:00",
                  declared_age_hours=-22.0)
        r = sc.check(receipt([e]))
        self.assertIn("entry0_observed_in_future", r["errors"])
        r = sc.check(receipt([entry(declared_age_hours=9.0)]))
        self.assertIn("entry0_declared_age_mismatch", r["errors"])

    def test_workflow_invalid(self):
        r = sc.check(receipt(workflow="release.txt"))
        self.assertIn("workflow_invalid", r["errors"])

    def test_no_network_imports(self):
        src = Path(sc.__file__).read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_cli_dry_run(self):
        out = subprocess.run(
            [sys.executable, str(Path(sc.__file__))],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["note"], "dry-run-no-network")
        self.assertFalse(data["ci_green"])
        self.assertFalse(data["cancel_authorized"])
        self.assertIsNone(data["price"])

    def test_cli_unreadable(self):
        out = subprocess.run(
            [sys.executable, str(Path(sc.__file__)),
             "/nonexistent/receipt.json"],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 2)


if __name__ == "__main__":
    unittest.main()
