import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from deprecation_check import check

BASE = {
    "checked_at": "2026-12-25T01:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "kind": "action",
        "total_components": 40, "deprecated_components": 2,
        "declared_deprecated_rate_pct": 5.0,
        "eol_components": 0, "max_eol": 0,
        "max_deprecated": 5, "baseline_max_deprecated": 5,
        "with_migration_plan": 2,
        "declared_migration_coverage_pct": 100.0,
        "min_migration_coverage_pct": 100,
        "baseline_min_migration_coverage_pct": 100,
        "warnings_suppressed": False,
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


class DeprecationCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_deprecated_rate_mismatch(self):
        r = check(variant(entry__declared_deprecated_rate_pct=0.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_migration_coverage_mismatch_hidden(self):
        r = check(variant(entry__with_migration_plan=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_eol_present_over(self):
        r = check(variant(entry__eol_components=1, declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("eol_components_present" in x
                            for x in r["pending"]))

    def test_eol_over_count_hidden(self):
        r = check(variant(entry__eol_components=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_max_eol_too_lax(self):
        r = check(variant(entry__max_eol=2))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("max_eol_too_lax" in x for x in r["pending"]))

    def test_eol_exceeds_deprecated(self):
        r = check(variant(entry__eol_components=3, declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_deprecated_exceeds_total(self):
        r = check(variant(entry__deprecated_components=41,
                          entry__declared_deprecated_rate_pct=102.5,
                          entry__with_migration_plan=41,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_deprecated_over_max(self):
        r = check(variant(entry__deprecated_components=6,
                          entry__declared_deprecated_rate_pct=15.0,
                          entry__with_migration_plan=6,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_max_deprecated_too_lax_and_ratchet(self):
        r = check(variant(entry__max_deprecated=30))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("too_lax" in x for x in r["pending"]))
        self.assertTrue(any("ratchet_broken" in x for x in r["pending"]))

    def test_migration_coverage_below_min_over(self):
        r = check(variant(entry__with_migration_plan=1,
                          entry__declared_migration_coverage_pct=50.0,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("migration_coverage_below_min" in x
                            for x in r["pending"]))

    def test_min_coverage_too_lax_and_ratchet(self):
        r = check(variant(entry__min_migration_coverage_pct=10))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("too_lax" in x for x in r["pending"]))
        self.assertTrue(any("ratchet_broken" in x for x in r["pending"]))

    def test_zero_deprecated_coverage_100_valid(self):
        r = check(variant(entry__deprecated_components=0,
                          entry__declared_deprecated_rate_pct=0.0,
                          entry__with_migration_plan=0,
                          entry__declared_migration_coverage_pct=100.0))
        self.assertEqual(r["verdict"], "valid")

    def test_plan_but_zero_deprecated(self):
        r = check(variant(entry__deprecated_components=0,
                          entry__declared_deprecated_rate_pct=0.0,
                          entry__with_migration_plan=1,
                          entry__declared_migration_coverage_pct=100.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_warnings_suppressed_over(self):
        r = check(variant(entry__warnings_suppressed=True,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertTrue(any("warnings_suppressed" in x
                            for x in r["pending"]))

    def test_warnings_suppressed_not_bool(self):
        r = check(variant(entry__warnings_suppressed="no"))
        self.assertEqual(r["verdict"], "invalid")

    def test_kind_not_whitelisted(self):
        r = check(variant(entry__kind="mystery"))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_count_rejected(self):
        r = check(variant(entry__deprecated_components=True))
        self.assertEqual(r["verdict"], "invalid")

    def test_total_zero_rejected(self):
        r = check(variant(entry__total_components=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = copy.deepcopy(BASE)
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(variant(entries=[], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_stale_observation_pending(self):
        r = check(variant(entry__observed_at="2026-12-20T01:00:00+08:00",
                          entry__declared_age_hours=120.0))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("stale" in x for x in r["pending"]))

    def test_future_observation_invalid(self):
        r = check(variant(entry__observed_at="2026-12-25T02:00:00+08:00",
                          entry__declared_age_hours=-1.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_age_mismatch_invalid(self):
        r = check(variant(entry__declared_age_hours=0.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_rejected(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"],
                         "invalid")

    def test_price_not_null_rejected(self):
        self.assertEqual(check(variant(price=15))["verdict"], "invalid")

    def test_ci_green_claim_rejected_and_output_false(self):
        r = check(variant(ci_green=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])

    def test_cancel_claim_rejected_and_output_false(self):
        r = check(variant(cancel_authorized=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["cancel_authorized"])

    def test_credential_field_rejected_not_echoed(self):
        r = variant()
        r["entries"][0]["deprecation_token"] = "should-not-echo"
        result = check(r)
        self.assertEqual(result["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(result))

    def test_entry_count_mismatch(self):
        self.assertEqual(check(variant(declared_entry_count=9))["verdict"],
                         "invalid")

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "deprecation_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_cli_dry_run(self):
        proc = subprocess.run(
            [sys.executable,
             str(Path(__file__).parent / "deprecation_check.py")],
            capture_output=True, text=True)
        self.assertEqual(proc.returncode, 1)
        out = json.loads(proc.stdout)
        self.assertEqual(out["note"], "dry-run-no-network")
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        self.assertIsNone(out["price"])


if __name__ == "__main__":
    unittest.main()
