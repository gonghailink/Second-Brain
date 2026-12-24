import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from hermetic_check import check, main  # noqa: E402

CHECKED = "2026-12-25T02:00:00+08:00"
OBSERVED = "2026-12-25T00:00:00+08:00"


def entry(**kw):
    e = {"target": "build", "inputs_total": 20,
         "pinned_inputs": 20, "unpinned_inputs": 0,
         "declared_pinned_rate_pct": 100.0,
         "declared_unpinned_rate_pct": 0.0,
         "max_unpinned_inputs": 0,
         "min_pinned_rate_pct": 100,
         "baseline_min_pinned_rate_pct": 100,
         "network_fetches_during_build": 0,
         "input_kinds_scanned": ["source_tree", "lockfile",
                                 "toolchain"],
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


class HermeticCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_unpinned_over(self):
        e = entry(pinned_inputs=19, unpinned_inputs=1,
                  declared_pinned_rate_pct=95.0,
                  declared_unpinned_rate_pct=5.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_unpinned_over_cap", r["pending"])
        self.assertIn("entry0_pinned_under_floor", r["pending"])

    def test_accounting_mismatch_hidden_input(self):
        e = entry(pinned_inputs=19)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_input_accounting_mismatch", r["errors"])

    def test_zero_inputs_no_evidence(self):
        e = entry(inputs_total=0, pinned_inputs=0)
        r = check(receipt([e]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_zero_inputs_no_evidence", r["pending"])

    def test_declared_rates_mismatch(self):
        e = entry(declared_pinned_rate_pct=99.0,
                  declared_unpinned_rate_pct=1.0)
        r = check(receipt([e]))
        self.assertIn("entry0_declared_pinned_rate_mismatch",
                      r["errors"])
        self.assertIn("entry0_declared_unpinned_rate_mismatch",
                      r["errors"])

    def test_network_fetch_during_build_over(self):
        e = entry(network_fetches_during_build=1)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry0_network_fetch_during_build",
                      r["pending"])
        self.assertEqual(r["over_count"], 1)

    def test_max_unpinned_too_lax(self):
        r = check(receipt([entry(max_unpinned_inputs=2)]))
        self.assertIn("entry0_max_unpinned_too_lax", r["pending"])

    def test_floor_too_lax_and_ratchet(self):
        e = entry(min_pinned_rate_pct=80,
                  baseline_min_pinned_rate_pct=95)
        r = check(receipt([e]))
        self.assertIn("entry0_min_pinned_too_lax", r["pending"])
        self.assertIn("entry0_pinned_ratchet_loosened", r["pending"])

    def test_floor_exact_equal_passes(self):
        e = entry(inputs_total=20, pinned_inputs=18,
                  unpinned_inputs=2,
                  declared_pinned_rate_pct=90.0,
                  declared_unpinned_rate_pct=10.0,
                  min_pinned_rate_pct=90,
                  baseline_min_pinned_rate_pct=90)
        r = check(receipt([e], declared_over_count=1))
        self.assertNotIn("entry0_pinned_under_floor", r["pending"])
        self.assertIn("entry0_unpinned_over_cap", r["pending"])

    def test_kinds_scanned_gates(self):
        r = check(receipt([entry(input_kinds_scanned=[])]))
        self.assertIn("entry0_kinds_scanned_empty", r["pending"])
        r = check(receipt([entry(
            input_kinds_scanned=["lockfile", "lockfile"])]))
        self.assertIn("entry0_kinds_scanned_duplicate", r["errors"])
        r = check(receipt([entry(
            input_kinds_scanned=["made_up_kind"])]))
        self.assertIn("entry0_kinds_scanned_unknown", r["errors"])

    def test_bool_counts_rejected(self):
        r = check(receipt([entry(pinned_inputs=True)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry0_pinned_inputs_invalid", r["errors"])

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry1_target_duplicate", r["errors"])

    def test_stale_and_future(self):
        e = entry(observed_at="2026-12-20T00:00:00+08:00",
                  declared_age_hours=122.0)
        r = check(receipt([e]))
        self.assertIn("entry0_observation_stale", r["pending"])
        e = entry(observed_at="2026-12-25T03:00:00+08:00",
                  declared_age_hours=-1.0)
        r = check(receipt([e]))
        self.assertIn("entry0_observed_in_future", r["errors"])

    def test_declared_counts_mismatch(self):
        r = check(receipt(declared_entry_count=5))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        e = entry(network_fetches_during_build=3)
        r = check(receipt([e], declared_over_count=0))
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_synthetic_price_claims(self):
        r = check(receipt(synthetic=True))
        self.assertIn("synthetic_not_false", r["errors"])
        r = check(receipt(price=1))
        self.assertIn("price_not_null", r["errors"])
        r = check(receipt(ci_green=True))
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])
        r = check(receipt(cancel_authorized=True))
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        bad = receipt()
        bad["entries"][0]["hermetic_token"] = "should-not-echo"
        r = check(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_empty_entries_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_no_network_imports(self):
        src = Path(__file__).with_name("hermetic_check.py").read_text()
        for mod in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + mod, src)

    def test_main_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_main_unreadable(self):
        self.assertEqual(main(["/nonexistent/hermetic.json"]), 2)

    def test_cli_valid_file(self):
        import tempfile
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False) as f:
            json.dump(receipt(), f)
            path = f.name
        out = subprocess.run(
            [sys.executable,
             str(Path(__file__).with_name("hermetic_check.py")), path],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 0)
        self.assertEqual(json.loads(out.stdout)["verdict"], "valid")


if __name__ == "__main__":
    unittest.main()
