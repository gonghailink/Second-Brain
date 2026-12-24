import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from auto_merge_check import check  # noqa: E402

CHECKED = "2026-12-25T01:38:00+08:00"
ENABLED = "2026-12-25T00:38:00+08:00"


def entry(**kw):
    e = {"pr_number": 12, "head_sha": "a" * 40, "base_branch": "main",
         "draft": False, "auto_merge_enabled": True,
         "merge_method": "squash", "allowed_methods": ["squash", "merge"],
         "required_checks_total": 4, "required_checks_passed": 4,
         "required_checks_failed": 0, "required_checks_pending": 0,
         "declared_pass_rate_pct": 100.0,
         "reviews_required": 1, "reviews_approved": 1,
         "changes_requested": 0, "unresolved_threads": 0,
         "mergeable_state": "clean", "behind_by": 0,
         "strict_up_to_date": True, "declared_ready": True,
         "enabled_by": "maintainer", "enabled_at": ENABLED,
         "declared_age_hours": 1.0, "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": CHECKED, "entries": entries,
         "declared_entry_count": len(entries),
         "declared_enabled_count": sum(
             1 for e in entries if e.get("auto_merge_enabled") is True),
         "declared_ready_count": 1, "declared_over_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class AutoMergeCheckTest(unittest.TestCase):
    def test_ok_ready(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["ready_count"], 1)
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_waiting_pending_checks_not_ready_but_ok(self):
        e = entry(required_checks_passed=3, required_checks_pending=1,
                  declared_pass_rate_pct=75.0, declared_ready=False,
                  mergeable_state="blocked")
        r = check(receipt([e], declared_ready_count=0))
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["over_count"], 0)

    def test_disabled_entry_ok(self):
        e = entry(auto_merge_enabled=False, declared_ready=False,
                  enabled_by=None, enabled_at=None)
        r = check(receipt([e], declared_ready_count=0))
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["enabled_count"], 0)

    def test_draft_enabled_over(self):
        e = entry(draft=True, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("draft", r["pending"][0])

    def test_failed_checks_enabled_over(self):
        e = entry(required_checks_passed=3, required_checks_failed=1,
                  declared_pass_rate_pct=75.0, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertEqual(r["over_count"], 1)
        self.assertIn("required_checks_failed", r["pending"][0])

    def test_changes_requested_over(self):
        e = entry(changes_requested=1, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertIn("changes_requested", r["pending"][0])

    def test_unresolved_threads_over(self):
        e = entry(unresolved_threads=2, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertIn("unresolved_threads", r["pending"][0])

    def test_dirty_state_over(self):
        e = entry(mergeable_state="dirty", declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertIn("mergeable_dirty", r["pending"][0])

    def test_unknown_state_over(self):
        e = entry(mergeable_state="unknown", declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertIn("mergeable_unknown", r["pending"][0])

    def test_method_not_allowed_over(self):
        e = entry(merge_method="rebase", declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertIn("method_not_allowed", r["pending"][0])

    def test_no_review_gate_over(self):
        e = entry(reviews_required=0, reviews_approved=0,
                  declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=1))
        self.assertIn("no_review_gate", r["pending"][0])

    def test_hidden_over_count_error(self):
        e = entry(draft=True, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0,
                          declared_over_count=0))
        self.assertIn("declared_over_count_mismatch_derived", r["errors"])

    def test_ready_claim_with_pending_error(self):
        e = entry(required_checks_passed=3, required_checks_pending=1,
                  declared_pass_rate_pct=75.0, declared_ready=True)
        r = check(receipt([e], declared_ready_count=0))
        self.assertIn("entry0_declared_ready_mismatch_derived", r["errors"])

    def test_ready_hidden_error(self):
        e = entry(declared_ready=False)
        r = check(receipt([e], declared_ready_count=1))
        self.assertIn("entry0_declared_ready_mismatch_derived", r["errors"])

    def test_behind_strict_not_ready(self):
        e = entry(behind_by=2, declared_ready=False,
                  mergeable_state="behind")
        r = check(receipt([e], declared_ready_count=0))
        self.assertEqual(r["verdict"], "ok")
        self.assertEqual(r["ready_count"], 0)

    def test_strict_off_pending(self):
        e = entry(strict_up_to_date=False)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_strict_up_to_date_off", r["pending"])

    def test_checks_parts_mismatch(self):
        e = entry(required_checks_passed=3, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0))
        self.assertIn("entry0_checks_parts_mismatch_total", r["errors"])

    def test_pass_rate_mismatch(self):
        e = entry(declared_pass_rate_pct=99.0)
        r = check(receipt([e]))
        self.assertIn("entry0_pass_rate_mismatch_derived", r["errors"])

    def test_zero_total_error(self):
        e = entry(required_checks_total=0, required_checks_passed=0,
                  declared_pass_rate_pct=0.0, declared_ready=False)
        r = check(receipt([e], declared_ready_count=0))
        self.assertIn("entry0_required_checks_total_zero", r["errors"])

    def test_bool_count_rejected(self):
        e = entry(required_checks_failed=True)
        r = check(receipt([e]))
        self.assertIn("entry0_required_checks_failed_invalid", r["errors"])

    def test_duplicate_pr_error(self):
        r = check(receipt([entry(), entry()], declared_ready_count=2))
        self.assertIn("entry1_pr_duplicate", r["errors"])

    def test_bad_sha_error(self):
        r = check(receipt([entry(head_sha="xyz")]))
        self.assertIn("entry0_head_sha_invalid", r["errors"])

    def test_bad_method_and_allowed(self):
        e = entry(merge_method="fast-forward",
                  allowed_methods=["squash", "squash"],
                  declared_ready=False)
        r = check(receipt([e], declared_ready_count=0))
        self.assertIn("entry0_merge_method_invalid", r["errors"])
        self.assertIn("entry0_allowed_methods_invalid", r["errors"])

    def test_enabled_by_missing(self):
        r = check(receipt([entry(enabled_by="")]))
        self.assertIn("entry0_enabled_by_missing", r["errors"])

    def test_enabled_at_future(self):
        e = entry(enabled_at="2026-12-25T02:38:00+08:00")
        r = check(receipt([e]))
        self.assertIn("entry0_enabled_at_in_future", r["errors"])

    def test_age_mismatch(self):
        r = check(receipt([entry(declared_age_hours=5.0)]))
        self.assertIn("entry0_age_mismatch_derived", r["errors"])

    def test_stale_pending(self):
        e = entry(enabled_at="2026-12-20T00:38:00+08:00",
                  declared_age_hours=121.0)
        r = check(receipt([e]))
        self.assertIn("entry0_auto_merge_stale", r["pending"])

    def test_max_age_out_of_range(self):
        r = check(receipt([entry(max_age_hours=721)]))
        self.assertIn("entry0_max_age_hours_out_of_range", r["errors"])

    def test_empty_entries_pending(self):
        r = check(receipt([], declared_ready_count=0))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_synthetic_and_price_and_claims(self):
        r = check(receipt(synthetic=True, price=15, ci_green=True,
                          cancel_authorized=True))
        for err in ("synthetic_not_false", "price_not_null",
                    "ci_green_claimed", "cancel_authorized_claimed"):
            self.assertIn(err, r["errors"])
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        bad = receipt()
        bad["entries"][0]["github_token"] = "should-not-echo"
        r = check(bad)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_declared_counts_mismatch(self):
        r = check(receipt(declared_entry_count=9,
                          declared_enabled_count=9,
                          declared_ready_count=9))
        self.assertIn("declared_entry_count_mismatch_derived", r["errors"])
        self.assertIn("declared_enabled_count_mismatch_derived", r["errors"])
        self.assertIn("declared_ready_count_mismatch_derived", r["errors"])

    def test_not_object_and_entries_not_list(self):
        self.assertEqual(check([])["verdict"], "invalid")
        bad = receipt(); bad["entries"] = "nope"
        r = check(bad)
        self.assertIn("entries_not_list", r["errors"])

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "auto_merge_check.py").read_text()
        for mod in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + mod, src)

    def test_dry_run_cli(self):
        out = subprocess.run(
            [sys.executable, "-B",
             str(Path(__file__).parent / "auto_merge_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["verdict"], "no_auto_merge_register")
        self.assertFalse(data["ci_green"])
        self.assertFalse(data["cancel_authorized"])
        self.assertIsNone(data["price"])


if __name__ == "__main__":
    unittest.main()
