import copy
import json
import pathlib
import subprocess
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from dast_check import check


def entry(**kw):
    e = {"target": "https://staging.example/", "tool": "zap",
         "active_scan": True,
         "endpoints_total": 200, "endpoints_tested": 196,
         "declared_tested_pct": 98.0,
         "auth_endpoints_total": 100, "auth_endpoints_tested": 95,
         "declared_auth_pct": 95.0,
         "critical_findings": 0, "high_findings": 0,
         "medium_findings": 3, "low_findings": 7,
         "declared_total_findings": 10, "triaged_findings": 10,
         "declared_triaged_pct": 100.0,
         "waived_findings": 2, "expired_waivers": 0,
         "scanned_at": "2026-12-25T00:00:00+08:00",
         "declared_age_hours": 2.0, "max_age_hours": 24,
         "threshold_pct": 95, "baseline_threshold_pct": 95}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    r = {"checked_at": "2026-12-25T02:00:00+08:00",
         "workflow": "ci.yml",
         "entries": [entry()] if entries is None else entries,
         "declared_entry_count": 1,
         "declared_finding_entry_count": 0,
         "declared_below_count": 0,
         "synthetic": False, "price": None}
    r.update(kw)
    return r


class DastCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])

    def test_passive_only_pending(self):
        r = check(receipt([entry(active_scan=False)]))
        self.assertEqual(r["verdict"], "pending")
        self.assertTrue(any("passive_only" in x for x in r["pending"]))

    def test_auth_coverage_mostly_missing(self):
        r = check(receipt([entry(auth_endpoints_tested=50,
                                 declared_auth_pct=50.0)]))
        self.assertTrue(any("auth_coverage" in x for x in r["pending"]))

    def test_tested_pct_mismatch(self):
        r = check(receipt([entry(declared_tested_pct=100.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_auth_pct_mismatch(self):
        r = check(receipt([entry(declared_auth_pct=100.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_finding_counts_hidden(self):
        r = check(receipt([entry(declared_total_findings=9)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_critical_named_and_counted(self):
        e = entry(critical_findings=1, declared_total_findings=11,
                  triaged_findings=11)
        r = check(receipt([e], declared_finding_entry_count=1))
        self.assertEqual(r["finding_entry_count"], 1)
        self.assertTrue(any("critical_or_high" in x
                            for x in r["pending"]))

    def test_critical_count_hidden_invalid(self):
        e = entry(high_findings=1, declared_total_findings=11,
                  triaged_findings=11)
        r = check(receipt([e], declared_finding_entry_count=0))
        self.assertEqual(r["verdict"], "invalid")

    def test_untriaged_pending(self):
        r = check(receipt([entry(triaged_findings=5,
                                 declared_triaged_pct=50.0)]))
        self.assertTrue(any("untriaged" in x for x in r["pending"]))

    def test_expired_waiver_pending(self):
        r = check(receipt([entry(expired_waivers=1)]))
        self.assertTrue(any("expired_waivers" in x
                            for x in r["pending"]))

    def test_waived_exceeds_total_invalid(self):
        r = check(receipt([entry(waived_findings=11)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_below_threshold_counted(self):
        e = entry(endpoints_tested=100, declared_tested_pct=50.0)
        r = check(receipt([e], declared_below_count=1))
        self.assertEqual(r["below_count"], 1)
        self.assertTrue(any("below_threshold" in x
                            for x in r["pending"]))

    def test_threshold_zero_invalid(self):
        r = check(receipt([entry(threshold_pct=0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_threshold_lowered_pending(self):
        r = check(receipt([entry(threshold_pct=90,
                                 baseline_threshold_pct=95)]))
        self.assertTrue(any("ratchet" in x for x in r["pending"]))

    def test_stale_scan_pending(self):
        r = check(receipt([entry(max_age_hours=1)]))
        self.assertTrue(any("stale" in x for x in r["pending"]))

    def test_age_mismatch_invalid(self):
        r = check(receipt([entry(declared_age_hours=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_target_invalid(self):
        r = check(receipt([entry(), entry()],
                          declared_entry_count=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_count_invalid(self):
        r = check(receipt([entry(endpoints_total=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_unknown_tool_invalid(self):
        r = check(receipt([entry(tool="codeql")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_empty_pending(self):
        r = check(receipt([], declared_entry_count=0))
        self.assertEqual(r["verdict"], "pending")

    def test_synthetic_invalid(self):
        self.assertEqual(check(receipt(synthetic=True))["verdict"],
                         "invalid")

    def test_green_claim_invalid(self):
        self.assertEqual(check(receipt(ci_green=True))["verdict"],
                         "invalid")

    def test_credential_rejected_not_echoed(self):
        r = receipt()
        r["entries"][0]["dast_token"] = "should-not-echo"
        out = check(r)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-echo", json.dumps(out))

    def test_no_network_source(self):
        src = (pathlib.Path(__file__).parent
               / "dast_check.py").read_text()
        for bad in ("urllib", "requests", "socket", "subprocess"):
            self.assertNotIn(bad, src)

    def test_dry_run(self):
        p = subprocess.run(
            [sys.executable, str(pathlib.Path(__file__).parent
                                 / "dast_check.py")],
            capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        out = json.loads(p.stdout)
        self.assertFalse(out["ci_green"])
        self.assertFalse(out["cancel_authorized"])
        self.assertIsNone(out["price"])


if __name__ == "__main__":
    unittest.main()
