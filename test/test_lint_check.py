import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from lint_check import check

BASE = {
    "checked_at": "2026-12-25T01:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "tool": "ruff",
        "files_checked": 400, "files_with_issues": 4,
        "declared_clean_rate_pct": 99.0,
        "errors": 0, "max_errors": 0,
        "warnings": 12, "declared_total_issues": 12,
        "max_warnings": 20, "baseline_max_warnings": 20,
        "autofixable": 5,
        "disabled_rules": 2, "max_disabled_rules": 5,
        "baseline_max_disabled_rules": 5,
        "auto_fix_applied": False,
        "observed_at": "2026-12-24T23:00:00+08:00",
        "declared_age_hours": 2.0, "max_age_hours": 72,
    }],
    "declared_entry_count": 1, "declared_over_count": 0,
    "synthetic": False, "price": None,
}


def variant(**kw):
    r = copy.deepcopy(BASE)
    for k, v in kw.items():
        if k.startswith("entry__"):
            r["entries"][0][k[7:]] = v
        else:
            r[k] = v
    return r


class LintCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_clean_rate_mismatch(self):
        r = check(variant(entry__declared_clean_rate_pct=100.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_total_issues_mismatch_hidden(self):
        r = check(variant(entry__declared_total_issues=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_errors_present_over(self):
        r = check(variant(entry__errors=3,
                          entry__declared_total_issues=15,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("lint_errors" in x for x in r["pending"]))

    def test_errors_over_count_hidden(self):
        r = check(variant(entry__errors=3,
                          entry__declared_total_issues=15))
        self.assertEqual(r["verdict"], "invalid")

    def test_max_errors_too_lax(self):
        r = check(variant(entry__max_errors=5))
        self.assertEqual(r["verdict"], "pending")

    def test_warnings_over(self):
        r = check(variant(entry__warnings=30,
                          entry__declared_total_issues=30,
                          declared_over_count=1))
        self.assertEqual(r["over_count"], 1)

    def test_exact_warning_threshold_passes(self):
        r = check(variant(entry__warnings=20,
                          entry__declared_total_issues=20))
        self.assertEqual(r["verdict"], "valid")

    def test_warning_ratchet_loosened(self):
        r = check(variant(entry__max_warnings=30))
        self.assertEqual(r["verdict"], "pending")

    def test_warning_threshold_too_lax(self):
        r = check(variant(entry__max_warnings=9999,
                          entry__baseline_max_warnings=9999))
        self.assertEqual(r["verdict"], "pending")

    def test_disabled_rules_over(self):
        r = check(variant(entry__disabled_rules=9,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("disabled_rules" in x for x in r["pending"]))

    def test_disabled_rules_too_lax(self):
        r = check(variant(entry__max_disabled_rules=200,
                          entry__baseline_max_disabled_rules=200))
        self.assertEqual(r["verdict"], "pending")

    def test_auto_fix_in_ci_pending(self):
        r = check(variant(entry__auto_fix_applied=True,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("auto_fix" in x for x in r["pending"]))

    def test_auto_fix_not_bool(self):
        r = check(variant(entry__auto_fix_applied="no"))
        self.assertEqual(r["verdict"], "invalid")

    def test_zero_issues_but_bad_files(self):
        r = check(variant(entry__warnings=0,
                          entry__declared_total_issues=0,
                          entry__autofixable=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_issues_but_zero_bad_files(self):
        r = check(variant(entry__files_with_issues=0,
                          entry__declared_clean_rate_pct=100.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_issues_fewer_than_bad_files(self):
        r = check(variant(entry__warnings=2,
                          entry__declared_total_issues=2,
                          entry__autofixable=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_autofixable_exceeds_total(self):
        r = check(variant(entry__autofixable=99))
        self.assertEqual(r["verdict"], "invalid")

    def test_bad_files_exceed_checked(self):
        r = check(variant(entry__files_with_issues=401,
                          entry__declared_clean_rate_pct=-0.25))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_not_whitelisted(self):
        r = check(variant(entry__tool="manual-eyeball"))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_count_rejected(self):
        r = check(variant(entry__warnings=True))
        self.assertEqual(r["verdict"], "invalid")

    def test_zero_files_rejected(self):
        r = check(variant(entry__files_checked=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = copy.deepcopy(BASE)
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(variant(entries=[], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_stale_observation(self):
        r = check(variant(entry__observed_at="2026-12-20T01:00:00+08:00",
                          entry__declared_age_hours=120.0))
        self.assertEqual(r["verdict"], "pending")

    def test_future_observation(self):
        r = check(variant(entry__observed_at="2026-12-25T02:00:00+08:00",
                          entry__declared_age_hours=-1.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_rejected(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "invalid")

    def test_price_rejected(self):
        self.assertEqual(check(variant(price=1))["verdict"], "invalid")

    def test_ci_green_claim_rejected(self):
        r = check(variant(ci_green=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])

    def test_cancel_claim_rejected(self):
        r = check(variant(cancel_authorized=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        r = check(variant(entry__lint_token="x"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))

    def test_entry_count_mismatch(self):
        r = check(variant(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "lint_check.py").read_text()
        for bad in ("import urllib", "import requests", "import socket",
                    "import subprocess"):
            self.assertNotIn(bad, src)

    def test_dry_run(self):
        out = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "lint_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["note"], "dry-run-no-network")
        self.assertFalse(data["ci_green"])
        self.assertIsNone(data["price"])


if __name__ == "__main__":
    unittest.main()
