import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from license_check import check


def entry(**kw):
    e = {"target": "second-brain", "tool": "scancode",
         "permissive": 90, "weak_copyleft": 0, "strong_copyleft": 0,
         "unknown": 0, "proprietary": 0,
         "declared_total_packages": 90, "declared_denied_count": 0,
         "declared_unknown_rate_pct": 0.0, "triaged_count": 0,
         "waivers": 0, "expired_waivers": 0, "attribution_missing": 0,
         "max_denied": 0, "baseline_max_denied": 0,
         "scanned_at": "2026-12-25T00:00:00+08:00",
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


def denied_entry(**kw):
    # total 92, denied 2 (1 strong + 1 unknown), unknown rate 100/92
    base = dict(strong_copyleft=1, unknown=1,
                declared_total_packages=92, declared_denied_count=2,
                declared_unknown_rate_pct=1.09, triaged_count=2)
    base.update(kw)
    return entry(**base)


class LicenseCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_denied_named_and_over(self):
        r = check(receipt([denied_entry()], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("denied_licenses" in x for x in r["pending"]))
        self.assertTrue(any("unknown_licenses" in x for x in r["pending"]))
        self.assertTrue(any("over_threshold" in x for x in r["pending"]))

    def test_hidden_over_count_mismatch(self):
        r = check(receipt([denied_entry()], declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_total_mismatch_derived(self):
        r = check(receipt([entry(declared_total_packages=89)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_denied_count_mismatch_derived(self):
        r = check(receipt([denied_entry(declared_denied_count=0)],
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_unknown_rate_mismatch_derived(self):
        r = check(receipt([denied_entry(declared_unknown_rate_pct=0.0)],
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_age_mismatch_derived(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_weak_copyleft_review_pending(self):
        e = entry(weak_copyleft=3, declared_total_packages=93)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("weak_copyleft" in x for x in r["pending"]))

    def test_proprietary_is_denied(self):
        e = entry(proprietary=1, declared_total_packages=91,
                  declared_denied_count=1, triaged_count=1)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_tool_invalid(self):
        r = check(receipt([entry(tool="eyeball")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()], declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_packages_too_few(self):
        e = entry(permissive=5, declared_total_packages=5)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_bool_count_invalid(self):
        r = check(receipt([entry(permissive=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_untriaged_pending(self):
        e = denied_entry(triaged_count=1)
        self.assertEqual(
            check(receipt([e], declared_over_count=1))["verdict"],
            "pending")

    def test_triaged_over_denied_invalid(self):
        e = denied_entry(triaged_count=9)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_expired_waiver_pending(self):
        e = denied_entry(waivers=1, expired_waivers=1)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")

    def test_waivers_over_denied_invalid(self):
        e = denied_entry(waivers=3)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_attribution_missing_pending(self):
        r = check(receipt([entry(attribution_missing=2)]))
        self.assertEqual(r["verdict"], "pending")

    def test_attribution_over_total_invalid(self):
        r = check(receipt([entry(attribution_missing=999)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_threshold_too_lax(self):
        e = entry(max_denied=20, baseline_max_denied=20)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_ratchet_loosened(self):
        e = entry(max_denied=2, baseline_max_denied=0)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("ratchet" in x for x in r["pending"]))

    def test_scan_stale(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_scan_in_future_invalid(self):
        e = entry(scanned_at="2026-12-25T03:00:00+08:00")
        self.assertEqual(check(receipt([e]))["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(receipt([], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_synthetic_price_green_cancel_claims(self):
        for kw in (dict(synthetic=True), dict(price=1),
                   dict(ci_green=True), dict(cancel_authorized=True)):
            self.assertEqual(check(receipt(**kw))["verdict"], "invalid")

    def test_credential_rejected_not_echoed(self):
        r = check(receipt([entry(license_token="sekrit-value")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("sekrit-value", json.dumps(r))

    def test_dry_run_no_network(self):
        here = pathlib.Path(__file__).parent
        src = (here / "license_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        out = subprocess.run(
            [sys.executable, str(here / "license_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        body = json.loads(out.stdout)
        self.assertEqual(body["mode"], "dry-run-no-network")
        self.assertFalse(body["ci_green"])
        self.assertFalse(body["cancel_authorized"])
        self.assertIsNone(body["price"])


if __name__ == "__main__":
    unittest.main()
