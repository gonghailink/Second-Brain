import copy
import unittest

from coverage_check import check


def entry(**kw):
    e = {"scope": "src/lib", "lines_total": 1000, "lines_covered": 850,
         "declared_pct": 85.0, "threshold_pct": 80,
         "baseline_threshold_pct": 80, "baseline_pct": 84.0,
         "total_files": 50, "excluded_files": 2,
         "includes_generated": False}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": "2026-12-25T00:20:00+08:00", "workflow": "ci.yml",
         "entries": entries, "declared_entry_count": len(entries),
         "declared_below_count": 0, "synthetic": False, "price": None}
    r.update(kw)
    return r


class CoverageCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["below_count"], 0)

    def test_declared_pct_mismatch(self):
        r = check(receipt([entry(declared_pct=99.0)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry[0]_declared_pct_mismatch_derived", r["errors"])

    def test_below_threshold_pending_and_counted(self):
        e = entry(lines_covered=700, declared_pct=70.0, baseline_pct=71.0)
        r = check(receipt([e], declared_below_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_coverage_below_threshold", r["pending"])
        self.assertEqual(r["below_count"], 1)

    def test_below_count_hidden_is_error(self):
        e = entry(lines_covered=700, declared_pct=70.0, baseline_pct=71.0)
        r = check(receipt([e], declared_below_count=0))
        self.assertIn("declared_below_count_mismatch", r["errors"])

    def test_threshold_zero_disabled(self):
        r = check(receipt([entry(threshold_pct=0,
                                 baseline_threshold_pct=0)]))
        self.assertIn("entry[0]_threshold_zero_gate_disabled", r["errors"])

    def test_threshold_lowered_ratchet(self):
        r = check(receipt([entry(threshold_pct=70,
                                 baseline_threshold_pct=80)]))
        self.assertIn("entry[0]_threshold_lowered_ratchet_broken",
                      r["pending"])

    def test_threshold_raised_ok(self):
        r = check(receipt([entry(threshold_pct=85,
                                 baseline_threshold_pct=80)]))
        self.assertEqual(r["verdict"], "ok")

    def test_regression_vs_baseline(self):
        r = check(receipt([entry(baseline_pct=90.0)]))
        self.assertIn("entry[0]_coverage_regressed_vs_baseline",
                      r["pending"])

    def test_exclusion_too_broad(self):
        r = check(receipt([entry(excluded_files=20)]))
        self.assertIn("entry[0]_exclusion_ratio_too_broad", r["pending"])

    def test_excluded_exceeds_total(self):
        r = check(receipt([entry(excluded_files=99)]))
        self.assertIn("entry[0]_excluded_exceeds_total_files", r["errors"])

    def test_covered_exceeds_total(self):
        r = check(receipt([entry(lines_covered=1001,
                                 declared_pct=100.0)]))
        self.assertIn("entry[0]_covered_exceeds_total", r["errors"])

    def test_bool_impersonation(self):
        r = check(receipt([entry(lines_total=True)]))
        self.assertIn("entry[0]_lines_total_invalid", r["errors"])

    def test_duplicate_scope(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_scope", r["errors"])

    def test_small_sample(self):
        e = entry(lines_total=50, lines_covered=50, declared_pct=100.0,
                  baseline_pct=100.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_sample_too_small_to_claim", r["pending"])

    def test_generated_inflates(self):
        r = check(receipt([entry(includes_generated=True)]))
        self.assertIn("entry[0]_generated_code_inflates_coverage",
                      r["pending"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_coverage_entries", r["pending"])

    def test_synthetic_and_claims_rejected(self):
        r = check(receipt(synthetic=True, ci_green=True,
                          cancel_authorized=True, price=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_no_echo(self):
        bad = receipt()
        bad["entries"][0]["coverage_token"] = "x"
        r = check(bad)
        self.assertEqual(r["errors"], ["credential_field_present"])
        self.assertNotIn("x", str(r))

    def test_entry_count_mismatch(self):
        r = check(receipt(declared_entry_count=5))
        self.assertIn("declared_entry_count_mismatch", r["errors"])

    def test_threshold_too_low(self):
        r = check(receipt([entry(threshold_pct=30,
                                 baseline_threshold_pct=30)]))
        self.assertIn("entry[0]_threshold_too_low", r["pending"])

    def test_not_object(self):
        self.assertEqual(check([])["verdict"], "invalid")

    def test_deep_copy_isolation(self):
        r0 = receipt()
        r1 = copy.deepcopy(r0)
        check(r1)
        self.assertEqual(r0, r1)


if __name__ == "__main__":
    unittest.main()
