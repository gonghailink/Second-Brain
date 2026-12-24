import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sbom_check import check, main  # noqa: E402


def entry(**kw):
    e = {"artifact": "app.tar.gz", "format": "cyclonedx-json",
         "components_total": 120, "direct_components": 20,
         "transitive_components": 100, "declared_transitive_pct": 83.33,
         "unknown_license_count": 0, "copyleft_count": 2,
         "critical_vulns": 0, "high_vulns": 0,
         "components_with_purl": 118,
         "declared_purl_coverage_pct": 98.33,
         "components_with_hash": 120,
         "generated_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 24,
         "threshold_pct": 95, "baseline_threshold_pct": 95}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": "2026-12-25T02:00:00+08:00",
         "workflow": "ci.yml", "entries": entries,
         "declared_entry_count": len(entries),
         "declared_vulnerable_entry_count": sum(
             1 for e in entries
             if isinstance(e, dict)
             and (e.get("critical_vulns") or e.get("high_vulns"))),
         "declared_below_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class SbomCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_sbom_entries", r["pending"])

    def test_hidden_components_error(self):
        r = check(receipt([entry(transitive_components=90,
                                 declared_transitive_pct=75.0)]))
        self.assertIn("entry[0]_component_counts_do_not_reconcile",
                      r["errors"])

    def test_transitive_pct_mismatch(self):
        r = check(receipt([entry(declared_transitive_pct=50.0)]))
        self.assertIn(
            "entry[0]_declared_transitive_pct_mismatch_derived",
            r["errors"])

    def test_unknown_license_pending(self):
        r = check(receipt([entry(unknown_license_count=3)]))
        self.assertIn("entry[0]_unknown_license_components",
                      r["pending"])

    def test_vulns_pending_and_counted(self):
        r = check(receipt([entry(critical_vulns=1)]))
        self.assertIn("entry[0]_known_vulnerabilities_present",
                      r["pending"])
        self.assertEqual(r["vulnerable_entry_count"], 1)

    def test_vulnerable_count_hidden_error(self):
        r = check(receipt([entry(high_vulns=2)],
                          declared_vulnerable_entry_count=0))
        self.assertIn("declared_vulnerable_entry_count_mismatch",
                      r["errors"])

    def test_purl_pct_mismatch(self):
        r = check(receipt([entry(declared_purl_coverage_pct=100.0)]))
        self.assertIn(
            "entry[0]_declared_purl_coverage_mismatch_derived",
            r["errors"])

    def test_purl_below_threshold(self):
        e = entry(components_with_purl=60,
                  declared_purl_coverage_pct=50.0)
        r = check(receipt([e], declared_below_count=1))
        self.assertIn("entry[0]_purl_coverage_below_threshold",
                      r["pending"])
        self.assertEqual(r["below_count"], 1)

    def test_below_count_hidden_error(self):
        e = entry(components_with_purl=60,
                  declared_purl_coverage_pct=50.0)
        r = check(receipt([e], declared_below_count=0))
        self.assertIn("declared_below_count_mismatch", r["errors"])

    def test_missing_hash_pending(self):
        r = check(receipt([entry(components_with_hash=119)]))
        self.assertIn("entry[0]_components_missing_hash", r["pending"])

    def test_hash_exceeds_total_error(self):
        r = check(receipt([entry(components_with_hash=121)]))
        self.assertIn("entry[0]_hash_exceeds_total", r["errors"])

    def test_threshold_zero_error(self):
        r = check(receipt([entry(threshold_pct=0,
                                 baseline_threshold_pct=0)]))
        self.assertIn("entry[0]_threshold_zero_gate_disabled",
                      r["errors"])

    def test_threshold_too_low_pending(self):
        r = check(receipt([entry(threshold_pct=50,
                                 baseline_threshold_pct=50)]))
        self.assertIn("entry[0]_threshold_too_low", r["pending"])

    def test_ratchet_broken_pending(self):
        r = check(receipt([entry(threshold_pct=90,
                                 baseline_threshold_pct=95)]))
        self.assertIn("entry[0]_threshold_lowered_ratchet_broken",
                      r["pending"])

    def test_stale_pending(self):
        e = entry(generated_at="2026-12-23T02:00:00+08:00",
                  declared_age_hours=48.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_sbom_stale", r["pending"])

    def test_age_mismatch_error(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertIn("entry[0]_declared_age_hours_mismatch_derived",
                      r["errors"])

    def test_generated_in_future_error(self):
        e = entry(generated_at="2026-12-25T03:00:00+08:00")
        r = check(receipt([e]))
        self.assertIn("entry[0]_generated_at_in_future", r["errors"])

    def test_bad_format_error(self):
        r = check(receipt([entry(format="csv")]))
        self.assertIn("entry[0]_format_invalid", r["errors"])

    def test_duplicate_artifact_error(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_artifact", r["errors"])

    def test_bool_count_error(self):
        r = check(receipt([entry(critical_vulns=True)]))
        self.assertIn("entry[0]_critical_vulns_invalid", r["errors"])

    def test_too_few_components_pending(self):
        e = entry(components_total=3, direct_components=3,
                  transitive_components=0, declared_transitive_pct=0.0,
                  copyleft_count=0, components_with_purl=3,
                  declared_purl_coverage_pct=100.0,
                  components_with_hash=3)
        r = check(receipt([e]))
        self.assertIn("entry[0]_components_too_few_to_claim",
                      r["pending"])

    def test_synthetic_price_green_cancel_rejected(self):
        for kw, err in (({"synthetic": True}, "synthetic_not_false"),
                        ({"price": 1}, "price_not_null"),
                        ({"ci_green": True}, "ci_green_claimed"),
                        ({"cancel_authorized": True},
                         "cancel_authorized_claimed")):
            r = check(receipt(**kw))
            self.assertIn(err, r["errors"])
            self.assertFalse(r["ci_green"])
            self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_not_echoed(self):
        r = check(receipt([entry(sbom_token="x")]))
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", json.dumps(r))

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=5))
        self.assertIn("declared_entry_count_mismatch", r["errors"])

    def test_main_dry_run_and_file(self):
        self.assertEqual(main([]), 1)
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "r.json"
            p.write_text(json.dumps(receipt()), encoding="utf-8")
            self.assertEqual(main([str(p)]), 0)
            p.write_text("{bad", encoding="utf-8")
            self.assertEqual(main([str(p)]), 2)

    def test_no_network_calls_in_source(self):
        src = (Path(__file__).parent / "sbom_check.py").read_text(
            encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
