#!/usr/bin/env python3
import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from affected_check import check

BASE = {
    "checked_at": "2026-12-25T02:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "tool": "nx",
        "base_sha": "a" * 40, "head_sha": "b" * 40,
        "changed_files": 20, "mapped_files": 20,
        "declared_unmapped_files": 0, "declared_missed_pct": 0.0,
        "total_tests": 500, "selected_tests": 80,
        "declared_selection_pct": 16.0,
        "full_suite_fallback": False,
        "max_missed_pct": 0, "baseline_max_missed_pct": 0,
        "observed_at": "2026-12-25T00:00:00+08:00",
        "declared_age_hours": 2.0, "max_age_hours": 24,
    }],
    "declared_entry_count": 1, "declared_over_count": 0,
    "synthetic": False, "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    r["entries"][0].update(kw)
    return r


class AffectedCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "ok")
        self.assertIs(r["ci_green"], False)
        self.assertIs(r["cancel_authorized"], False)
        self.assertIsNone(r["price"])

    def test_unmapped_no_fallback_pending_and_over(self):
        r = variant(mapped_files=15, declared_unmapped_files=5,
                    declared_missed_pct=25.0)
        r["declared_over_count"] = 1
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertEqual(out["over_count"], 1)
        self.assertTrue(any("unmapped" in x for x in out["pending"]))

    def test_unmapped_with_full_fallback_ok(self):
        r = variant(mapped_files=15, declared_unmapped_files=5,
                    declared_missed_pct=25.0,
                    full_suite_fallback=True,
                    selected_tests=500, declared_selection_pct=100.0)
        self.assertEqual(check(r)["verdict"], "ok")

    def test_fallback_claimed_not_full_suite_invalid(self):
        r = variant(mapped_files=15, declared_unmapped_files=5,
                    declared_missed_pct=25.0,
                    full_suite_fallback=True)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_declared_unmapped_mismatch(self):
        r = variant(declared_unmapped_files=3)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_declared_missed_pct_mismatch(self):
        r = variant(mapped_files=10, declared_unmapped_files=10,
                    declared_missed_pct=10.0)
        r["declared_over_count"] = 1
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_declared_selection_pct_mismatch(self):
        r = variant(declared_selection_pct=50.0)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_mapped_exceeds_changed(self):
        r = variant(mapped_files=21)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_selected_exceeds_total(self):
        r = variant(selected_tests=501)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_changed_but_no_tests_selected_pending(self):
        r = variant(selected_tests=0, declared_selection_pct=0.0)
        out = check(r)
        self.assertEqual(out["verdict"], "pending")

    def test_no_change_but_tests_selected_pending(self):
        r = variant(changed_files=0, mapped_files=0)
        self.assertEqual(check(r)["verdict"], "pending")

    def test_base_equals_head_invalid(self):
        r = variant(head_sha="a" * 40)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_bad_sha_invalid(self):
        r = variant(base_sha="xyz")
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_bool_counts_invalid(self):
        r = variant(changed_files=True)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_tool_not_whitelisted(self):
        r = variant(tool="custom-script")
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_threshold_loosened_ratchet_pending(self):
        r = variant(max_missed_pct=10, baseline_max_missed_pct=0)
        out = check(r)
        self.assertEqual(out["verdict"], "pending")
        self.assertTrue(any("ratchet" in x for x in out["pending"]))

    def test_max_missed_too_lax_pending(self):
        r = variant(max_missed_pct=80, baseline_max_missed_pct=80)
        self.assertEqual(check(r)["verdict"], "pending")

    def test_hidden_over_count_invalid(self):
        r = variant(mapped_files=15, declared_unmapped_files=5,
                    declared_missed_pct=25.0)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_duplicate_target_invalid(self):
        r = copy.deepcopy(BASE)
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = copy.deepcopy(BASE)
        r["entries"] = []
        r["declared_entry_count"] = 0
        self.assertEqual(check(r)["verdict"], "pending")

    def test_synthetic_and_price_and_claims_invalid(self):
        for kw in ({"synthetic": True}, {"price": 1},
                   {"ci_green": True}, {"cancel_authorized": True}):
            r = copy.deepcopy(BASE)
            r.update(kw)
            out = check(r)
            self.assertEqual(out["verdict"], "invalid", kw)
            self.assertIs(out["ci_green"], False)
            self.assertIs(out["cancel_authorized"], False)

    def test_credential_field_rejected_not_echoed(self):
        r = variant(affected_token="should-not-echo")
        out = check(r)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(out))

    def test_observation_stale_pending(self):
        r = variant(observed_at="2026-12-20T00:00:00+08:00",
                    declared_age_hours=122.0)
        self.assertEqual(check(r)["verdict"], "pending")

    def test_observed_in_future_invalid(self):
        r = variant(observed_at="2026-12-25T03:00:00+08:00",
                    declared_age_hours=0.0)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_declared_age_mismatch_invalid(self):
        r = variant(declared_age_hours=9.0)
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_no_network_calls_in_source(self):
        src = (Path(__file__).parent / "affected_check.py").read_text()
        for word in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(word, src)

    def test_dry_run_exit_1(self):
        p = subprocess.run(
            [sys.executable, "-B",
             str(Path(__file__).parent / "affected_check.py")],
            capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["mode"], "dry-run-no-network")
        self.assertIs(out["ci_green"], False)
        self.assertIs(out["cancel_authorized"], False)


if __name__ == "__main__":
    unittest.main()
