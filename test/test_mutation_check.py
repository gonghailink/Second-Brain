import copy
import unittest

from mutation_check import check


def entry(**kw):
    e = {"scope": "src/lib", "mutants_total": 200,
         "mutants_killed": 170, "mutants_survived": 20,
         "mutants_timed_out": 5, "equivalent_mutants": 5,
         "declared_score_pct": 87.18, "threshold_pct": 80,
         "baseline_threshold_pct": 80, "baseline_score_pct": 86.0,
         "counts_timeout_as_killed": False, "survivors_triaged": True}
    e.update(kw)
    return e


def receipt(entries=None, **kw):
    if entries is None:
        entries = [entry()]
    r = {"checked_at": "2026-12-25T00:21:00+08:00", "workflow": "ci.yml",
         "entries": entries, "declared_entry_count": len(entries),
         "declared_below_count": 0, "synthetic": False, "price": None}
    r.update(kw)
    return r


class MutationCheckTest(unittest.TestCase):
    def test_ok(self):
        r = check(receipt())
        self.assertEqual(r["verdict"], "ok")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["below_count"], 0)

    def test_declared_score_mismatch(self):
        r = check(receipt([entry(declared_score_pct=99.0)]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertIn("entry[0]_declared_score_mismatch_derived",
                      r["errors"])

    def test_counts_do_not_reconcile(self):
        r = check(receipt([entry(mutants_survived=10)]))
        self.assertIn("entry[0]_mutant_counts_do_not_reconcile",
                      r["errors"])

    def test_below_threshold_pending_and_counted(self):
        e = entry(mutants_killed=120, mutants_survived=70,
                  declared_score_pct=61.54, baseline_score_pct=62.0)
        r = check(receipt([e], declared_below_count=1))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("entry[0]_mutation_score_below_threshold",
                      r["pending"])
        self.assertEqual(r["below_count"], 1)

    def test_below_count_hidden_is_error(self):
        e = entry(mutants_killed=120, mutants_survived=70,
                  declared_score_pct=61.54, baseline_score_pct=62.0)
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

    def test_regression_vs_baseline(self):
        r = check(receipt([entry(baseline_score_pct=95.0)]))
        self.assertIn("entry[0]_mutation_score_regressed_vs_baseline",
                      r["pending"])

    def test_equivalent_ratio_too_broad(self):
        e = entry(mutants_killed=150, mutants_survived=15,
                  mutants_timed_out=5, equivalent_mutants=30,
                  declared_score_pct=88.24, baseline_score_pct=88.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_equivalent_ratio_too_broad", r["pending"])

    def test_timeout_ratio_too_high(self):
        e = entry(mutants_killed=140, mutants_survived=25,
                  mutants_timed_out=30, equivalent_mutants=5,
                  declared_score_pct=71.79, baseline_score_pct=72.0,
                  threshold_pct=70, baseline_threshold_pct=70)
        r = check(receipt([e]))
        self.assertIn("entry[0]_timeout_ratio_too_high", r["pending"])

    def test_timeout_counted_as_killed(self):
        r = check(receipt([entry(counts_timeout_as_killed=True)]))
        self.assertIn(
            "entry[0]_timeout_counted_as_killed_inflates_score",
            r["pending"])

    def test_survivors_not_triaged(self):
        r = check(receipt([entry(survivors_triaged=False)]))
        self.assertIn("entry[0]_survivors_not_triaged", r["pending"])

    def test_no_survivors_untriaged_ok(self):
        e = entry(mutants_killed=190, mutants_survived=0,
                  declared_score_pct=97.44, baseline_score_pct=97.0,
                  survivors_triaged=False)
        self.assertEqual(check(receipt([e]))["verdict"], "ok")

    def test_bool_impersonation(self):
        r = check(receipt([entry(mutants_total=True)]))
        self.assertIn("entry[0]_mutants_total_invalid", r["errors"])

    def test_duplicate_scope(self):
        r = check(receipt([entry(), entry()]))
        self.assertIn("entry[1]_duplicate_scope", r["errors"])

    def test_small_sample(self):
        e = entry(mutants_total=20, mutants_killed=19,
                  mutants_survived=1, mutants_timed_out=0,
                  equivalent_mutants=0, declared_score_pct=95.0,
                  baseline_score_pct=95.0)
        r = check(receipt([e]))
        self.assertIn("entry[0]_sample_too_small_to_claim", r["pending"])

    def test_all_equivalent_no_effective(self):
        e = entry(mutants_killed=0, mutants_survived=0,
                  mutants_timed_out=0, equivalent_mutants=200,
                  declared_score_pct=0.0, baseline_score_pct=0.0)
        r = check(receipt([e], declared_below_count=0))
        self.assertIn("entry[0]_no_effective_mutants", r["errors"])

    def test_empty_pending(self):
        r = check(receipt([]))
        self.assertEqual(r["verdict"], "pending")
        self.assertIn("no_mutation_entries", r["pending"])

    def test_synthetic_and_claims_rejected(self):
        r = check(receipt(synthetic=True, ci_green=True,
                          cancel_authorized=True, price=1))
        self.assertEqual(r["verdict"], "invalid")
        self.assertFalse(r["ci_green"])
        self.assertFalse(r["cancel_authorized"])

    def test_credential_rejected_no_echo(self):
        bad = receipt()
        bad["entries"][0]["mutation_token"] = "x"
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
