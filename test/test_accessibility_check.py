import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from accessibility_check import check


def entry(**kw):
    e = {"page": "cockpit-home", "tool": "axe", "wcag_level": "AA",
         "nodes_checked": 500, "critical": 0, "serious": 0,
         "moderate": 2, "minor": 3, "declared_total_violations": 5,
         "declared_critical_serious_count": 0,
         "declared_violation_rate_pct": 1.0, "triaged_count": 5,
         "waivers": 1, "expired_waivers": 0, "keyboard_traps": 0,
         "max_critical_serious": 0, "baseline_max_critical_serious": 0,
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


def crit_entry(**kw):
    base = dict(critical=1, serious=1, declared_total_violations=7,
                declared_critical_serious_count=2,
                declared_violation_rate_pct=1.4, triaged_count=7)
    base.update(kw)
    return entry(**base)


class AccessibilityCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_critical_serious_named_and_over(self):
        r = check(receipt([crit_entry()], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("critical_serious_violations" in x
                            for x in r["pending"]))
        self.assertTrue(any("over_threshold" in x for x in r["pending"]))

    def test_hidden_over_count_mismatch(self):
        r = check(receipt([crit_entry()], declared_over_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_total_mismatch_derived(self):
        r = check(receipt([entry(declared_total_violations=4)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_critical_serious_count_mismatch(self):
        r = check(receipt([crit_entry(
            declared_critical_serious_count=0)], declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_rate_mismatch_derived(self):
        r = check(receipt([entry(declared_violation_rate_pct=0.1)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_age_mismatch_derived(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_wcag_a_only_pending(self):
        r = check(receipt([entry(wcag_level="A")]))
        self.assertEqual(r["verdict"], "pending")

    def test_wcag_level_invalid(self):
        r = check(receipt([entry(wcag_level="AAAA")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_invalid(self):
        r = check(receipt([entry(tool="eyeball")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_page(self):
        r = check(receipt([entry(), entry()], declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_nodes_too_few(self):
        e = entry(nodes_checked=40, declared_violation_rate_pct=12.5)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_bool_nodes_invalid(self):
        r = check(receipt([entry(nodes_checked=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_untriaged_pending(self):
        r = check(receipt([entry(triaged_count=3)]))
        self.assertEqual(r["verdict"], "pending")

    def test_triaged_over_total_invalid(self):
        r = check(receipt([entry(triaged_count=9)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_expired_waiver_pending(self):
        r = check(receipt([entry(expired_waivers=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_expired_over_waivers_invalid(self):
        r = check(receipt([entry(expired_waivers=2)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_keyboard_trap_pending(self):
        r = check(receipt([entry(keyboard_traps=1)]))
        self.assertEqual(r["verdict"], "pending")

    def test_threshold_too_lax(self):
        e = entry(max_critical_serious=20,
                  baseline_max_critical_serious=20)
        self.assertEqual(check(receipt([e]))["verdict"], "pending")

    def test_ratchet_loosened(self):
        e = entry(max_critical_serious=2,
                  baseline_max_critical_serious=0)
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
        r = check(receipt([entry(a11y_token="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))

    def test_dry_run_no_network(self):
        here = pathlib.Path(__file__).parent
        src = (here / "accessibility_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)
        out = subprocess.run(
            [sys.executable, str(here / "accessibility_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["mode"], "dry-run-no-network")
        self.assertFalse(data["ci_green"])
        self.assertFalse(data["cancel_authorized"])
        self.assertIsNone(data["price"])


if __name__ == "__main__":
    unittest.main()
