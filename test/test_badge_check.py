#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from badge_check import check  # noqa: E402

CHECKED = "2026-12-25T01:44:00+08:00"
OBSERVED = "2026-12-24T23:44:00+08:00"


def entry(**kw):
    e = {"target": "second-brain", "surface": "readme",
         "badges_total": 2, "badges_dynamic": 2, "badges_static": 0,
         "declared_dynamic_rate_pct": 100.0,
         "mismatched_badges": 0, "max_mismatched": 0,
         "wrong_branch_badges": 0, "max_wrong_branch": 0,
         "stale_badges": 0, "max_stale": 0,
         "hardcoded_green": False,
         "observed_at": OBSERVED, "declared_age_hours": 2.0,
         "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": CHECKED, "workflow": "ci.yml",
         "entries": entries,
         "declared_entry_count": len(entries),
         "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class BadgeCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_credential_rejected_no_echo(self):
        r = check(receipt(badge_token="x"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))

    def test_synthetic_rejected(self):
        self.assertIn("synthetic_not_false",
                      check(receipt(synthetic=True))["errors"])

    def test_price_rejected(self):
        self.assertIn("price_not_null",
                      check(receipt(price=1))["errors"])

    def test_ci_green_claim_rejected(self):
        r = check(receipt(ci_green=True))
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])

    def test_cancel_claim_rejected(self):
        r = check(receipt(cancel_authorized=True))
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["cancel_authorized"])

    def test_workflow_invalid(self):
        self.assertIn("workflow_invalid",
                      check(receipt(workflow="ci.txt"))["errors"])

    def test_entries_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry1_target_duplicate", r["errors"])

    def test_surface_whitelist(self):
        r = check(receipt([entry(surface="chat")]))
        self.assertIn("entry0_surface_not_whitelisted", r["errors"])

    def test_bool_count_invalid(self):
        r = check(receipt([entry(badges_total=True)]))
        self.assertIn("entry0_badges_total_invalid", r["errors"])

    def test_total_zero(self):
        r = check(receipt([entry(badges_total=0, badges_dynamic=0)]))
        self.assertIn("entry0_badges_total_zero", r["errors"])

    def test_kind_mismatch(self):
        r = check(receipt([entry(badges_dynamic=1)]))
        self.assertIn("entry0_badge_kind_mismatch", r["errors"])

    def test_mismatched_exceeds_total(self):
        r = check(receipt([entry(mismatched_badges=3)],
                          declared_over_count=1))
        self.assertIn("entry0_mismatched_badges_exceeds_total",
                      r["errors"])

    def test_dynamic_rate_mismatch(self):
        r = check(receipt([entry(declared_dynamic_rate_pct=50.0)]))
        self.assertIn("entry0_declared_dynamic_rate_mismatch",
                      r["errors"])

    def test_static_badge_over(self):
        e = entry(badges_dynamic=1, badges_static=1,
                  declared_dynamic_rate_pct=50.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_static_badges_present", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_mismatched_over(self):
        r = check(receipt([entry(mismatched_badges=1)],
                          declared_over_count=1))
        self.assertIn("entry0_mismatched_present", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_wrong_branch_over(self):
        r = check(receipt([entry(wrong_branch_badges=1)],
                          declared_over_count=1))
        self.assertIn("entry0_wrong_branch_present", r["pending"])

    def test_stale_over(self):
        r = check(receipt([entry(stale_badges=1)],
                          declared_over_count=1))
        self.assertIn("entry0_stale_present", r["pending"])

    def test_cap_too_lax(self):
        r = check(receipt([entry(max_mismatched=1)]))
        self.assertIn("entry0_max_mismatched_too_lax", r["pending"])
        self.assertEqual(r["over_count"], 0)

    def test_cap_invalid(self):
        r = check(receipt([entry(max_stale=-1)]))
        self.assertIn("entry0_max_stale_invalid", r["errors"])

    def test_hardcoded_green_over(self):
        r = check(receipt([entry(hardcoded_green=True)],
                          declared_over_count=1))
        self.assertIn("entry0_hardcoded_green_enabled", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_hardcoded_green_non_bool(self):
        r = check(receipt([entry(hardcoded_green="no")]))
        self.assertIn("entry0_hardcoded_green_invalid", r["errors"])

    def test_over_count_mismatch_hidden(self):
        r = check(receipt([entry(mismatched_badges=1)],
                          declared_over_count=0))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=5))
        self.assertIn("declared_entry_count_mismatch", r["errors"])

    def test_observed_future(self):
        e = entry(observed_at="2026-12-25T02:44:00+08:00",
                  declared_age_hours=-1.0)
        self.assertIn("entry0_observed_in_future",
                      check(receipt([e]))["errors"])

    def test_age_mismatch(self):
        r = check(receipt([entry(declared_age_hours=9.0)]))
        self.assertIn("entry0_declared_age_mismatch", r["errors"])

    def test_observation_stale(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertIn("entry0_observation_stale", r["pending"])

    def test_max_age_invalid(self):
        r = check(receipt([entry(max_age_hours=721)]))
        self.assertIn("entry0_max_age_hours_invalid", r["errors"])

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "badge_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_dry_run_exit_1(self):
        out = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "badge_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        body = json.loads(out.stdout)
        self.assertEqual(body["note"], "dry-run-no-network")
        self.assertFalse(body["ci_green"])
        self.assertFalse(body["cancel_authorized"])
        self.assertIsNone(body["price"])


if __name__ == "__main__":
    unittest.main()
