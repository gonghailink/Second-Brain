import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from migration_check import check

BASE = {
    "checked_at": "2026-12-25T01:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "tool": "drizzle",
        "migrations_total": 20, "reversible_count": 18,
        "irreversible_count": 2,
        "declared_reversible_rate_pct": 90.0,
        "down_tested_count": 18,
        "declared_down_tested_rate_pct": 100.0,
        "min_down_tested_rate_pct": 80,
        "baseline_min_down_tested_rate_pct": 80,
        "destructive_ops": 0, "max_destructive_ops": 0,
        "observed_lock_seconds": 12, "max_lock_seconds": 60,
        "baseline_max_lock_seconds": 60,
        "applied_to_production_in_ci": False,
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


class MigrationCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_reversible_rate_mismatch(self):
        r = check(variant(entry__declared_reversible_rate_pct=100.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_hidden_migration_sum_mismatch(self):
        r = check(variant(entry__irreversible_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_down_tested_exceeds_reversible(self):
        r = check(variant(entry__down_tested_count=19,
                          entry__declared_down_tested_rate_pct=105.56))
        self.assertEqual(r["verdict"], "invalid")

    def test_down_tested_rate_mismatch(self):
        r = check(variant(entry__down_tested_count=9))
        self.assertEqual(r["verdict"], "invalid")

    def test_down_not_tested_enough_over(self):
        r = check(variant(entry__down_tested_count=9,
                          entry__declared_down_tested_rate_pct=50.0,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_down_tested_exactly_at_min_ok(self):
        # 18 可逆测 15 = 83.33 >= 80 合法；恰等于下限另测
        r = check(variant(entry__migrations_total=10,
                          entry__reversible_count=10,
                          entry__irreversible_count=0,
                          entry__declared_reversible_rate_pct=100.0,
                          entry__down_tested_count=8,
                          entry__declared_down_tested_rate_pct=80.0))
        self.assertEqual(r["verdict"], "valid")

    def test_min_rate_too_lax_pending(self):
        r = check(variant(entry__min_down_tested_rate_pct=50,
                          entry__baseline_min_down_tested_rate_pct=50))
        self.assertEqual(r["verdict"], "pending")

    def test_min_rate_loosened_ratchet(self):
        r = check(variant(entry__min_down_tested_rate_pct=80,
                          entry__baseline_min_down_tested_rate_pct=90))
        self.assertEqual(r["verdict"], "pending")

    def test_no_reversible_over(self):
        r = check(variant(entry__reversible_count=0,
                          entry__irreversible_count=20,
                          entry__declared_reversible_rate_pct=0.0,
                          entry__down_tested_count=0,
                          entry__declared_down_tested_rate_pct=0.0,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_destructive_ops_over(self):
        r = check(variant(entry__destructive_ops=1, declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_max_destructive_too_lax(self):
        r = check(variant(entry__max_destructive_ops=2))
        self.assertEqual(r["verdict"], "pending")

    def test_lock_over(self):
        r = check(variant(entry__observed_lock_seconds=120,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_lock_exactly_at_max_ok(self):
        r = check(variant(entry__observed_lock_seconds=60))
        self.assertEqual(r["verdict"], "valid")

    def test_max_lock_too_lax(self):
        r = check(variant(entry__max_lock_seconds=600,
                          entry__baseline_max_lock_seconds=600))
        self.assertEqual(r["verdict"], "pending")

    def test_max_lock_loosened_ratchet(self):
        r = check(variant(entry__max_lock_seconds=120,
                          entry__baseline_max_lock_seconds=60))
        self.assertEqual(r["verdict"], "pending")

    def test_applied_to_production_over(self):
        r = check(variant(entry__applied_to_production_in_ci=True,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_production_flag_not_bool(self):
        r = check(variant(entry__applied_to_production_in_ci="no"))
        self.assertEqual(r["verdict"], "invalid")

    def test_tool_not_whitelisted(self):
        r = check(variant(entry__tool="hand-sql"))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_count_rejected(self):
        r = check(variant(entry__destructive_ops=False))
        self.assertEqual(r["verdict"], "invalid")

    def test_total_zero_rejected(self):
        r = check(variant(entry__migrations_total=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = copy.deepcopy(BASE)
        r["entries"].append(copy.deepcopy(r["entries"][0]))
        r["declared_entry_count"] = 2
        self.assertEqual(check(r)["verdict"], "invalid")

    def test_empty_entries_pending(self):
        r = check(variant(entries=[], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_over_count_hidden(self):
        r = check(variant(entry__destructive_ops=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_entry_count_mismatch(self):
        r = check(variant(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_stale_observation(self):
        r = check(variant(entry__observed_at="2026-12-20T23:00:00+08:00",
                          entry__declared_age_hours=98.0))
        self.assertEqual(r["verdict"], "pending")

    def test_future_observation(self):
        r = check(variant(entry__observed_at="2026-12-25T02:00:00+08:00",
                          entry__declared_age_hours=-1.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_age_mismatch(self):
        r = check(variant(entry__declared_age_hours=0.5))
        self.assertEqual(r["verdict"], "invalid")

    def test_synthetic_rejected(self):
        self.assertEqual(check(variant(synthetic=True))["verdict"], "invalid")

    def test_price_rejected(self):
        self.assertEqual(check(variant(price=15))["verdict"], "invalid")

    def test_ci_green_claim_rejected(self):
        r = check(variant(ci_green=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])

    def test_cancel_claim_rejected(self):
        r = check(variant(cancel_authorized=True))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["cancel_authorized"])

    def test_credential_field_rejected_no_echo(self):
        r = variant()
        r["entries"][0]["database_url"] = "postgres://x"
        out = check(r)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("postgres", json.dumps(out))

    def test_workflow_invalid(self):
        self.assertEqual(check(variant(workflow="ci.txt"))["verdict"],
                         "invalid")

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "migration_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_cli_dry_run(self):
        p = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "migration_check.py")],
            capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertEqual(out["note"], "dry-run-no-network")
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        self.assertIsNone(out["price"])


if __name__ == "__main__":
    unittest.main()
