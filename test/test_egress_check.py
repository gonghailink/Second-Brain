import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from egress_check import check, main  # noqa: E402

CHECKED = "2026-12-25T02:00:00+08:00"
OBSERVED = "2026-12-25T00:00:00+08:00"


def entry(**kw):
    e = {"target": "build", "connections_total": 20,
         "allowlisted_connections": 20, "unlisted_connections": 0,
         "declared_allowlisted_rate_pct": 100.0,
         "declared_unlisted_rate_pct": 0.0,
         "max_unlisted_connections": 0,
         "min_allowlisted_rate_pct": 100,
         "baseline_min_allowlisted_rate_pct": 100,
         "wildcard_allowlist_rules": 0,
         "egress_modes_scanned": ["dns", "https", "git"],
         "observed_at": OBSERVED, "declared_age_hours": 2.0,
         "max_age_hours": 72}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": CHECKED, "workflow": "ci.yml",
         "entries": entries if entries is not None else [entry()],
         "synthetic": False, "price": None}
    r["declared_entry_count"] = len(r["entries"])
    r["declared_over_count"] = kw.pop("declared_over_count", 0)
    r.update(kw)
    return r


class EgressCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_unlisted_over(self):
        e = entry(allowlisted_connections=19, unlisted_connections=1,
                  declared_allowlisted_rate_pct=95.0,
                  declared_unlisted_rate_pct=5.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_unlisted_over_cap", r["pending"])
        self.assertIn("entry0_allowlisted_under_floor", r["pending"])

    def test_accounting_mismatch_hidden_connection(self):
        e = entry(allowlisted_connections=19)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_egress_accounting_mismatch", r["errors"])

    def test_zero_connections_no_evidence(self):
        e = entry(connections_total=0, allowlisted_connections=0)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_zero_connections_no_evidence",
                      r["pending"])

    def test_declared_rates_mismatch(self):
        e = entry(declared_allowlisted_rate_pct=99.0,
                  declared_unlisted_rate_pct=1.0)
        r = check(receipt([e]))
        self.assertIn("entry0_declared_allowlisted_rate_mismatch",
                      r["errors"])
        self.assertIn("entry0_declared_unlisted_rate_mismatch",
                      r["errors"])

    def test_max_unlisted_too_lax(self):
        r = check(receipt([entry(max_unlisted_connections=2)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_max_unlisted_too_lax", r["pending"])

    def test_wildcard_allowlist_over(self):
        r = check(receipt([entry(wildcard_allowlist_rules=1)],
                          declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_wildcard_allowlist_present",
                      r["pending"])

    def test_floor_too_lax_and_ratchet(self):
        e = entry(min_allowlisted_rate_pct=80,
                  baseline_min_allowlisted_rate_pct=95)
        r = check(receipt([e]))
        self.assertIn("entry0_min_allowlisted_too_lax", r["pending"])
        self.assertIn("entry0_allowlisted_ratchet_loosened",
                      r["pending"])

    def test_floor_exact_equal_passes(self):
        e = entry(allowlisted_connections=19, unlisted_connections=1,
                  declared_allowlisted_rate_pct=95.0,
                  declared_unlisted_rate_pct=5.0,
                  min_allowlisted_rate_pct=95,
                  baseline_min_allowlisted_rate_pct=95)
        r = check(receipt([e], declared_over_count=1))
        self.assertNotIn("entry0_allowlisted_under_floor",
                         r["pending"])
        self.assertIn("entry0_unlisted_over_cap", r["pending"])

    def test_modes_empty_unknown_duplicate(self):
        r = check(receipt([entry(egress_modes_scanned=[])]))
        self.assertIn("entry0_modes_scanned_empty", r["pending"])
        r = check(receipt([entry(egress_modes_scanned=["telepathy"])]))
        self.assertIn("entry0_modes_scanned_unknown", r["errors"])
        r = check(receipt([entry(egress_modes_scanned=["dns", "dns"])]))
        self.assertIn("entry0_modes_scanned_duplicate", r["errors"])
        r = check(receipt([entry(egress_modes_scanned="dns")]))
        self.assertIn("entry0_modes_scanned_invalid", r["errors"])

    def test_bool_counts_invalid(self):
        r = check(receipt([entry(unlisted_connections=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry1_target_duplicate", r["errors"])

    def test_empty_entries_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_synthetic_price_claims(self):
        self.assertEqual(check(receipt(synthetic=True))["verdict"],
                         "invalid")
        self.assertEqual(check(receipt(price=1))["verdict"], "invalid")
        self.assertEqual(check(receipt(ci_green=True))["verdict"],
                         "invalid")
        self.assertEqual(
            check(receipt(cancel_authorized=True))["verdict"],
            "invalid")

    def test_credential_rejected_not_echoed(self):
        r0 = receipt()
        r0["entries"][0]["egress_token"] = "shh"
        r = check(r0)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("shh", json.dumps(r))

    def test_declared_counts_mismatch(self):
        r = check(receipt(declared_entry_count=9))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        r = check(receipt(declared_over_count=3))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_stale_and_future_and_age_mismatch(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertIn("entry0_observation_stale", r["pending"])
        r = check(receipt([entry(
            observed_at="2026-12-25T03:00:00+08:00",
            declared_age_hours=-1.0)]))
        self.assertIn("entry0_observed_in_future", r["errors"])
        r = check(receipt([entry(declared_age_hours=5.0)]))
        self.assertIn("entry0_declared_age_mismatch", r["errors"])

    def test_bad_workflow_and_times(self):
        self.assertEqual(check(receipt(workflow="ci.txt"))["verdict"],
                         "invalid")
        self.assertEqual(check(receipt(checked_at="nope"))["verdict"],
                         "invalid")
        r = check(receipt([entry(observed_at="2026-12-25T00:00:00")]))
        self.assertIn("entry0_observed_at_invalid", r["errors"])

    def test_not_object_and_entries_not_list(self):
        self.assertEqual(check([1])["verdict"], "invalid")
        self.assertEqual(check(receipt(entries={}))["verdict"],
                         "invalid")

    def test_no_network_imports(self):
        src = (Path(__file__).parent / "egress_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_main_dry_run_and_file(self):
        self.assertEqual(main([]), 1)
        p = Path(__file__).parent / "_egress_tmp.json"
        try:
            p.write_text(json.dumps(receipt()))
            self.assertEqual(main([str(p)]), 0)
            p.write_text("{bad")
            self.assertEqual(main([str(p)]), 2)
        finally:
            p.unlink(missing_ok=True)

    def test_cli_subprocess_dry_run(self):
        out = subprocess.run(
            [sys.executable, str(Path(__file__).parent
                                 / "egress_check.py")],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 1)
        data = json.loads(out.stdout)
        self.assertEqual(data["note"], "dry-run-no-network")
        self.assertFalse(data["ci_green"])
        self.assertFalse(data["cancel_authorized"])
        self.assertIsNone(data["price"])

    def test_deep_copy_independence(self):
        r0 = receipt()
        r1 = copy.deepcopy(r0)
        r1["entries"][0]["unlisted_connections"] = 1
        self.assertEqual(check(r0)["verdict"], "valid")


if __name__ == "__main__":
    unittest.main()
