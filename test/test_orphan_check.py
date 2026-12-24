import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from orphan_check import check, main


def good():
    return {
        "checked_at": "2026-12-25T02:00:00+08:00",
        "workflow": "ci.yml",
        "entries": [{
            "job": "build",
            "processes_total": 8,
            "processes_reaped": 8,
            "processes_orphaned": 0,
            "declared_reaped_rate_pct": 100.0,
            "declared_orphaned_rate_pct": 0.0,
            "max_orphaned_processes": 0,
            "min_reaped_rate_pct": 100,
            "baseline_min_reaped_rate_pct": 100,
            "children_total": 5,
            "children_waited": 5,
            "children_zombie": 0,
            "declared_waited_rate_pct": 100.0,
            "max_zombie_children": 0,
            "sigkill_without_grace": 0,
            "max_sigkill_without_grace": 0,
            "cleanup_phases_present": ["term", "grace", "kill",
                                       "wait", "verify"],
            "observed_at": "2026-12-25T00:00:00+08:00",
            "declared_age_hours": 2.0,
            "max_age_hours": 72,
        }],
        "declared_entry_count": 1,
        "declared_over_count": 0,
        "synthetic": False,
        "price": None,
    }


def mut(fn):
    r = good()
    fn(r)
    return check(r)


class OrphanCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(good())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_orphan_hidden_accounting(self):
        r = mut(lambda x: x["entries"][0].update(processes_orphaned=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_process_accounting_mismatch", r["errors"])

    def test_orphan_over_cap(self):
        def f(x):
            e = x["entries"][0]
            e.update(processes_reaped=7, processes_orphaned=1,
                     declared_reaped_rate_pct=87.5,
                     declared_orphaned_rate_pct=12.5,
                     min_reaped_rate_pct=90,
                     baseline_min_reaped_rate_pct=90)
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_orphaned_over_cap", r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_zombie_over_cap(self):
        def f(x):
            e = x["entries"][0]
            e.update(children_waited=4, children_zombie=1,
                     declared_waited_rate_pct=80.0)
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertIn("entry0_zombie_over_cap", r["pending"])

    def test_sigkill_without_grace_over(self):
        def f(x):
            x["entries"][0]["sigkill_without_grace"] = 2
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertIn("entry0_sigkill_without_grace_over_cap",
                      r["pending"])

    def test_sigkill_exceeds_total(self):
        r = mut(lambda x: x["entries"][0].update(
            sigkill_without_grace=99))
        self.assertIn("entry0_sigkill_exceeds_total", r["errors"])

    def test_cap_too_lax(self):
        r = mut(lambda x: x["entries"][0].update(
            max_orphaned_processes=3))
        self.assertIn("entry0_max_orphaned_too_lax", r["pending"])
        self.assertEqual(r["verdict"], "pending")

    def test_zero_processes_no_evidence(self):
        def f(x):
            x["entries"][0].update(processes_total=0,
                                   processes_reaped=0)
        r = mut(f)
        self.assertIn("entry0_zero_processes_no_evidence",
                      r["pending"])

    def test_zero_children_no_evidence(self):
        def f(x):
            x["entries"][0].update(children_total=0,
                                   children_waited=0)
        r = mut(f)
        self.assertIn("entry0_zero_children_no_evidence",
                      r["pending"])

    def test_derived_rate_mismatch(self):
        r = mut(lambda x: x["entries"][0].update(
            declared_reaped_rate_pct=99.0))
        self.assertIn("entry0_declared_reaped_rate_pct_mismatch",
                      r["errors"])

    def test_bool_not_int(self):
        r = mut(lambda x: x["entries"][0].update(
            processes_orphaned=False))
        self.assertIn("entry0_processes_orphaned_invalid",
                      r["errors"])

    def test_floor_too_lax_and_ratchet(self):
        r = mut(lambda x: x["entries"][0].update(
            min_reaped_rate_pct=80,
            baseline_min_reaped_rate_pct=100))
        self.assertIn("entry0_min_reaped_too_lax", r["pending"])
        self.assertIn("entry0_reaped_ratchet_loosened",
                      r["pending"])

    def test_required_phase_missing(self):
        def f(x):
            x["entries"][0]["cleanup_phases_present"] = [
                "term", "kill"]
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertTrue(any("required_phases_missing" in p
                            for p in r["pending"]))

    def test_phase_unknown_and_duplicate(self):
        r = mut(lambda x: x["entries"][0].update(
            cleanup_phases_present=["term", "grace", "wait",
                                    "verify", "magic", "term"]))
        self.assertIn("entry0_cleanup_phases_present_unknown",
                      r["errors"])
        self.assertIn("entry0_cleanup_phases_present_duplicate",
                      r["errors"])

    def test_empty_phases_over(self):
        def f(x):
            x["entries"][0]["cleanup_phases_present"] = []
            x["declared_over_count"] = 1
        r = mut(f)
        self.assertIn("entry0_cleanup_phases_present_empty",
                      r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_duplicate_job(self):
        def f(x):
            x["entries"].append(copy.deepcopy(x["entries"][0]))
            x["declared_entry_count"] = 2
        r = mut(f)
        self.assertIn("entry1_job_duplicate", r["errors"])

    def test_synthetic_and_price_and_claims(self):
        r = mut(lambda x: x.update(synthetic=True, price=1,
                                   ci_green=True,
                                   cancel_authorized=True))
        for e in ("synthetic_not_false", "price_not_null",
                  "ci_green_claimed", "cancel_authorized_claimed"):
            self.assertIn(e, r["errors"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_credential_rejected_no_echo(self):
        r = mut(lambda x: x["entries"][0].update(
            orphan_token="sekret"))
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("sekret", json.dumps(r))

    def test_stale_and_future_and_age_mismatch(self):
        r = mut(lambda x: x["entries"][0].update(max_age_hours=1))
        self.assertIn("entry0_observation_stale", r["pending"])
        r = mut(lambda x: x["entries"][0].update(
            observed_at="2026-12-25T03:00:00+08:00",
            declared_age_hours=-1.0))
        self.assertIn("entry0_observed_in_future", r["errors"])
        r = mut(lambda x: x["entries"][0].update(
            declared_age_hours=9.0))
        self.assertIn("entry0_declared_age_mismatch", r["errors"])

    def test_declared_counts_mismatch(self):
        r = mut(lambda x: x.update(declared_entry_count=9,
                                   declared_over_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_empty_entries_pending(self):
        r = mut(lambda x: x.update(entries=[],
                                   declared_entry_count=0))
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_dry_run_and_unreadable(self):
        self.assertEqual(main([]), 1)
        self.assertEqual(main(["/nonexistent/x.json"]), 2)

    def test_no_network_imports(self):
        src = (Path(__file__).parent
               / "orphan_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)


if __name__ == "__main__":
    unittest.main()
