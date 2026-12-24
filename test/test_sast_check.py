import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sast_check import check, main  # noqa: E402


def entry(**kw):
    e = {"target": "src/", "tool": "codeql",
         "files_total": 200, "files_scanned": 196,
         "declared_scanned_pct": 98.0,
         "rules_total": 100, "rules_enabled": 95,
         "declared_rules_pct": 95.0,
         "critical_findings": 0, "high_findings": 0,
         "medium_findings": 3, "low_findings": 7,
         "declared_total_findings": 10,
         "triaged_findings": 10, "declared_triaged_pct": 100.0,
         "suppressed_findings": 2, "expired_suppressions": 0,
         "scanned_at": "2026-12-25T00:00:00+08:00",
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
         "declared_finding_entry_count": sum(
             1 for e in entries
             if isinstance(e, dict)
             and (e.get("critical_findings")
                  or e.get("high_findings"))),
         "declared_below_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class SastCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_sast_entries", r["pending"])

    def test_hidden_findings_error(self):
        r = check(receipt([entry(declared_total_findings=5)]))
        self.assertIn("entry[0]_finding_counts_do_not_reconcile",
                      r["errors"])

    def test_scanned_pct_mismatch(self):
        r = check(receipt([entry(declared_scanned_pct=100.0)]))
        self.assertIn(
            "entry[0]_declared_scanned_pct_mismatch_derived",
            r["errors"])

    def test_scanned_exceeds_total_error(self):
        e = entry(files_scanned=201, declared_scanned_pct=100.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_scanned_exceeds_total", r["errors"])

    def test_rules_pct_mismatch(self):
        r = check(receipt([entry(declared_rules_pct=100.0)]))
        self.assertIn("entry[0]_declared_rules_pct_mismatch_derived",
                      r["errors"])

    def test_rules_mostly_disabled_pending(self):
        e = entry(rules_enabled=50, declared_rules_pct=50.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_rules_mostly_disabled", r["pending"])

    def test_critical_pending_and_counted(self):
        e = entry(critical_findings=1, declared_total_findings=11,
                  triaged_findings=11)
        r = check(receipt([e]))
        self.assertIn("entry[0]_critical_or_high_findings_present",
                      r["pending"])
        self.assertEqual(r["finding_entry_count"], 1)

    def test_finding_count_hidden_error(self):
        e = entry(high_findings=2, declared_total_findings=12,
                  triaged_findings=12)
        r = check(receipt([e], declared_finding_entry_count=0))
        self.assertIn("declared_finding_entry_count_mismatch",
                      r["errors"])

    def test_untriaged_pending(self):
        e = entry(triaged_findings=6, declared_triaged_pct=60.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_findings_untriaged", r["pending"])

    def test_triaged_pct_mismatch(self):
        r = check(receipt([entry(declared_triaged_pct=50.0)]))
        self.assertIn(
            "entry[0]_declared_triaged_pct_mismatch_derived",
            r["errors"])

    def test_triaged_exceeds_total_error(self):
        e = entry(triaged_findings=11, declared_triaged_pct=100.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_triaged_exceeds_total", r["errors"])

    def test_expired_suppression_pending(self):
        r = check(receipt([entry(expired_suppressions=1)]))
        self.assertIn(
            "entry[0]_expired_suppressions_still_active",
            r["pending"])

    def test_suppressed_exceeds_total_error(self):
        r = check(receipt([entry(suppressed_findings=11)]))
        self.assertIn("entry[0]_suppressed_exceeds_total",
                      r["errors"])

    def test_below_threshold_pending(self):
        e = entry(files_scanned=100, declared_scanned_pct=50.0)
        r = check(receipt([e], declared_below_count=1))
        self.assertIn(
            "entry[0]_scanned_coverage_below_threshold",
            r["pending"])
        self.assertEqual(r["below_count"], 1)

    def test_below_count_hidden_error(self):
        e = entry(files_scanned=100, declared_scanned_pct=50.0)
        r = check(receipt([e], declared_below_count=0))
        self.assertIn("declared_below_count_mismatch", r["errors"])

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
        e = entry(scanned_at="2026-12-23T02:00:00+08:00",
                  declared_age_hours=48.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_scan_stale", r["pending"])

    def test_age_mismatch_error(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertIn(
            "entry[0]_declared_age_hours_mismatch_derived",
            r["errors"])

    def test_scanned_in_future_error(self):
        e = entry(scanned_at="2026-12-25T03:00:00+08:00")
        r = check(receipt([e]))
        self.assertIn("entry[0]_scanned_at_in_future", r["errors"])

    def test_bad_tool_error(self):
        r = check(receipt([entry(tool="grep")]))
        self.assertIn("entry[0]_tool_invalid", r["errors"])

    def test_duplicate_target_error(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_target", r["errors"])

    def test_bool_count_error(self):
        r = check(receipt([entry(critical_findings=True)]))
        self.assertIn("entry[0]_critical_findings_invalid",
                      r["errors"])

    def test_too_few_files_pending(self):
        e = entry(files_total=5, files_scanned=5,
                  declared_scanned_pct=100.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_files_too_few_to_claim",
                      r["pending"])

    def test_zero_findings_ok(self):
        e = entry(medium_findings=0, low_findings=0,
                  declared_total_findings=0, triaged_findings=0,
                  declared_triaged_pct=100.0, suppressed_findings=0)
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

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
        r = check(receipt([entry(sast_token="x")]))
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
        src = (Path(__file__).parent / "sast_check.py").read_text(
            encoding="utf-8")
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)


if __name__ == "__main__":
    unittest.main()
