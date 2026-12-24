import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from expression_check import check, main  # noqa: E402

CHECKED = "2026-12-25T02:00:00+08:00"
OBSERVED = "2026-12-25T00:00:00+08:00"


def entry(**kw):
    e = {"target": "triage", "expressions_total": 10,
         "untrusted_total": 4, "untrusted_direct_in_run": 0,
         "untrusted_via_env": 4, "declared_direct_rate_pct": 0.0,
         "declared_env_mediation_rate_pct": 100.0,
         "max_direct_untrusted": 0,
         "min_env_mediation_rate_pct": 100,
         "baseline_min_env_mediation_rate_pct": 100,
         "untrusted_sources_scanned": ["issue_title",
                                       "comment_body",
                                       "branch_name"],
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


class ExpressionCheckTest(unittest.TestCase):
    def test_valid(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["over_count"], 0)

    def test_no_untrusted_valid(self):
        e = entry(untrusted_total=0, untrusted_via_env=0)
        self.assertEqual(check(receipt([e]))["verdict"], "valid")

    def test_direct_injection_over(self):
        e = entry(untrusted_direct_in_run=1, untrusted_via_env=3,
                  declared_direct_rate_pct=25.0,
                  declared_env_mediation_rate_pct=75.0)
        r = check(receipt([e], declared_over_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertEqual(r["over_count"], 1)
        self.assertIn("entry0_direct_untrusted_over_cap", r["pending"])
        self.assertIn("entry0_mediation_under_floor", r["pending"])

    def test_accounting_mismatch(self):
        e = entry(untrusted_via_env=3)
        r = check(receipt([e]))
        self.assertIn("entry0_untrusted_accounting_mismatch",
                      r["errors"])

    def test_untrusted_exceeds_total(self):
        e = entry(expressions_total=3)
        r = check(receipt([e]))
        self.assertIn("entry0_untrusted_exceeds_total", r["errors"])

    def test_direct_rate_mismatch(self):
        e = entry(declared_direct_rate_pct=1.0)
        r = check(receipt([e]))
        self.assertIn("entry0_declared_direct_rate_mismatch",
                      r["errors"])

    def test_mediation_rate_mismatch(self):
        e = entry(declared_env_mediation_rate_pct=99.0)
        r = check(receipt([e]))
        self.assertIn("entry0_declared_mediation_rate_mismatch",
                      r["errors"])

    def test_cap_too_lax(self):
        e = entry(max_direct_untrusted=2)
        r = check(receipt([e]))
        self.assertIn("entry0_max_direct_too_lax", r["pending"])
        self.assertEqual(r["over_count"], 0)

    def test_floor_too_lax(self):
        e = entry(min_env_mediation_rate_pct=80,
                  baseline_min_env_mediation_rate_pct=80)
        r = check(receipt([e]))
        self.assertIn("entry0_min_mediation_too_lax", r["pending"])

    def test_ratchet_loosened(self):
        e = entry(min_env_mediation_rate_pct=95)
        r = check(receipt([e]))
        self.assertIn("entry0_mediation_ratchet_loosened",
                      r["pending"])

    def test_mediation_at_floor_passes(self):
        e = entry(untrusted_total=10, expressions_total=10,
                  untrusted_direct_in_run=1, untrusted_via_env=9,
                  declared_direct_rate_pct=10.0,
                  declared_env_mediation_rate_pct=90.0,
                  min_env_mediation_rate_pct=90,
                  baseline_min_env_mediation_rate_pct=90)
        r = check(receipt([e], declared_over_count=1))
        self.assertNotIn("entry0_mediation_under_floor", r["pending"])
        self.assertIn("entry0_direct_untrusted_over_cap", r["pending"])

    def test_sources_empty_pending(self):
        e = entry(untrusted_sources_scanned=[])
        r = check(receipt([e]))
        self.assertIn("entry0_sources_scanned_empty", r["pending"])

    def test_sources_unknown(self):
        e = entry(untrusted_sources_scanned=["made_up_source"])
        r = check(receipt([e]))
        self.assertIn("entry0_sources_scanned_unknown", r["errors"])

    def test_sources_duplicate(self):
        e = entry(untrusted_sources_scanned=["issue_title",
                                             "issue_title"])
        r = check(receipt([e]))
        self.assertIn("entry0_sources_scanned_duplicate", r["errors"])

    def test_bool_count_invalid(self):
        e = entry(untrusted_direct_in_run=True)
        r = check(receipt([e]))
        self.assertIn("entry0_untrusted_direct_in_run_invalid",
                      r["errors"])

    def test_negative_count_invalid(self):
        e = entry(expressions_total=-1)
        r = check(receipt([e]))
        self.assertIn("entry0_expressions_total_invalid", r["errors"])

    def test_duplicate_target(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry1_target_duplicate", r["errors"])

    def test_empty_entries_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entries_empty_no_evidence", r["pending"])

    def test_synthetic_rejected(self):
        r = check(receipt(synthetic=True))
        self.assertIn("synthetic_not_false", r["errors"])

    def test_price_rejected(self):
        r = check(receipt(price=15))
        self.assertIn("price_not_null", r["errors"])
        self.assertIsNone(r["price"])

    def test_ci_green_claim_rejected(self):
        r = check(receipt(ci_green=True))
        self.assertIn("ci_green_claimed", r["errors"])
        self.assertFalse(r["ci_green"])

    def test_cancel_claim_rejected(self):
        r = check(receipt(cancel_authorized=True))
        self.assertIn("cancel_authorized_claimed", r["errors"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        r0 = receipt()
        r0["entries"][0]["expression_token"] = "should-not-echo"
        r = check(r0)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("should-not-echo", json.dumps(r))

    def test_declared_counts_mismatch(self):
        r = check(receipt(declared_entry_count=5,
                          declared_over_count=3))
        self.assertIn("declared_entry_count_mismatch", r["errors"])
        self.assertIn("declared_over_count_mismatch", r["errors"])

    def test_stale_observation(self):
        e = entry(observed_at="2026-12-20T00:00:00+08:00",
                  declared_age_hours=122.0)
        r = check(receipt([e]))
        self.assertIn("entry0_observation_stale", r["pending"])

    def test_future_observation(self):
        e = entry(observed_at="2026-12-25T03:00:00+08:00",
                  declared_age_hours=-1.0)
        r = check(receipt([e]))
        self.assertIn("entry0_observed_in_future", r["errors"])

    def test_age_mismatch(self):
        e = entry(declared_age_hours=5.0)
        r = check(receipt([e]))
        self.assertIn("entry0_declared_age_mismatch", r["errors"])

    def test_max_age_out_of_range(self):
        e = entry(max_age_hours=721)
        r = check(receipt([e]))
        self.assertIn("entry0_max_age_hours_invalid", r["errors"])

    def test_workflow_invalid(self):
        r = check(receipt(workflow="ci.txt"))
        self.assertIn("workflow_invalid", r["errors"])

    def test_not_object(self):
        self.assertEqual(check([1])["verdict"], "invalid")

    def test_dry_run(self):
        self.assertEqual(main([]), 1)

    def test_unreadable_exit2(self):
        self.assertEqual(main(["/nonexistent/x.json"]), 2)

    def test_no_network_imports(self):
        src = (Path(__file__).parent
               / "expression_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn("import " + bad, src)

    def test_cli_valid_file(self):
        import tempfile
        with tempfile.NamedTemporaryFile(
                "w", suffix=".json", delete=False) as f:
            json.dump(receipt(), f)
            name = f.name
        out = subprocess.run(
            [sys.executable,
             str(Path(__file__).parent / "expression_check.py"), name],
            capture_output=True, text=True)
        self.assertEqual(out.returncode, 0)
        self.assertEqual(json.loads(out.stdout)["verdict"], "valid")

    def test_input_not_mutated(self):
        r0 = receipt()
        snapshot = copy.deepcopy(r0)
        check(r0)
        self.assertEqual(r0, snapshot)


if __name__ == "__main__":
    unittest.main()
