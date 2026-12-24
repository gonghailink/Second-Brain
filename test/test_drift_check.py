import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from drift_check import check

BASE = {
    "checked_at": "2026-12-25T01:00:00+08:00",
    "workflow": "ci.yml",
    "entries": [{
        "target": "second-brain", "tool": "terraform",
        "environment": "production",
        "resources_total": 200, "resources_drifted": 2,
        "declared_drift_rate_pct": 1.0,
        "max_drift_rate_pct": 2.0, "baseline_max_drift_rate_pct": 2.0,
        "critical_drift": 0, "max_critical_drift": 0,
        "unmanaged_resources": 4, "declared_unmanaged_pct": 2.0,
        "max_unmanaged_pct": 5.0, "baseline_max_unmanaged_pct": 5.0,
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


class DriftCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(copy.deepcopy(BASE))
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_drift_rate_mismatch(self):
        r = check(variant(entry__declared_drift_rate_pct=0.5))
        self.assertEqual(r["verdict"], "invalid")

    def test_unmanaged_mismatch(self):
        r = check(variant(entry__declared_unmanaged_pct=0.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_drift_over_threshold(self):
        r = check(variant(entry__resources_drifted=10,
                          entry__declared_drift_rate_pct=5.0,
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)

    def test_over_count_hidden(self):
        r = check(variant(entry__resources_drifted=10,
                          entry__declared_drift_rate_pct=5.0))
        self.assertEqual(r["verdict"], "invalid")

    def test_critical_drift_pending(self):
        r = check(variant(entry__critical_drift=1, declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("critical" in x for x in r["pending"]))

    def test_critical_exceeds_drifted(self):
        r = check(variant(entry__critical_drift=3, declared_over_count=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_max_critical_too_lax(self):
        r = check(variant(entry__max_critical_drift=2))
        self.assertEqual(r["verdict"], "pending")

    def test_unmanaged_over(self):
        r = check(variant(entry__unmanaged_resources=20,
                          entry__declared_unmanaged_pct=10.0,
                          declared_over_count=1))
        self.assertEqual(r["over_count"], 1)

    def test_exact_threshold_passes(self):
        r = check(variant(entry__resources_drifted=4,
                          entry__declared_drift_rate_pct=2.0))
        self.assertEqual(r["verdict"], "valid")

    def test_ratchet_loosened(self):
        r = check(variant(entry__max_drift_rate_pct=3.0))
        self.assertEqual(r["verdict"], "pending")

    def test_threshold_too_lax(self):
        r = check(variant(entry__max_drift_rate_pct=50.0,
                          entry__baseline_max_drift_rate_pct=50.0))
        self.assertEqual(r["verdict"], "pending")

    def test_tool_not_whitelisted(self):
        r = check(variant(entry__tool="manual-eyeball"))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_count_rejected(self):
        r = check(variant(entry__resources_drifted=True))
        self.assertEqual(r["verdict"], "invalid")

    def test_zero_total_rejected(self):
        r = check(variant(entry__resources_total=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_drifted_exceeds_total(self):
        r = check(variant(entry__resources_drifted=201,
                          entry__declared_drift_rate_pct=100.5,
                          declared_over_count=1))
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

    def test_age_mismatch(self):
        r = check(variant(entry__declared_age_hours=9.0))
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
        r = check(variant(entry__drift_token="x"))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", json.dumps(r["errors"]))

    def test_entry_count_mismatch(self):
        r = check(variant(declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "drift_check.py").read_text()
        for bad in ("import urllib", "import requests", "import socket",
                    "import subprocess"):
            self.assertNotIn(bad, src)

    def test_dry_run(self):
        out = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "drift_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["note"], "dry-run-no-network")
        self.assertFalse(data["ci_green"])
        self.assertIsNone(data["price"])


if __name__ == "__main__":
    unittest.main()
