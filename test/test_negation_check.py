import copy, unittest
from negation_check import check_negation, negation_hash, main

H = "a" * 64
H2 = "b" * 64

def run(**kw):
    r = {"run_id": "semantic-negation-1", "case_ref": "neg-cohort-1",
         "measured_at": "2026-12-24T23:40:00+08:00",
         "contains_credential": False, "contains_sealed_answer": False,
         "status": "completed", "reason": None,
         "should_flip": 40, "flipped": 38,
         "should_stay": 40, "stayed": 39,
         "declared_missed_flip_rate": 0.05,
         "declared_false_flip_rate": 0.025,
         "target_max_missed_flip_rate": 0.1,
         "target_max_false_flip_rate": 0.1,
         "meets_target": True, "cohort_hash": H}
    r.update(kw)
    return r

def rec(runs, **kw):
    r = {"item": "semantic_contrast100", "price": None,
         "synthetic": False, "flips_true_number": False,
         "runs": runs,
         "declared_total": len(runs),
         "declared_completed": sum(1 for x in runs if x.get("status") == "completed"),
         "declared_failed": sum(1 for x in runs if x.get("status") == "failed"),
         "declared_skipped": sum(1 for x in runs if x.get("status") == "skipped"),
         "negation_hash": negation_hash(runs)}
    r.update(kw)
    return r

class NegationTest(unittest.TestCase):
    def test_valid(self):
        self.assertEqual(check_negation(rec([run()]))["verdict"], "negation_valid")
    def test_none_no_record(self):
        r = check_negation(None)
        self.assertEqual(r["verdict"], "no_negation_record")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
    def test_empty_no_record(self):
        self.assertEqual(check_negation(rec([]))["verdict"], "no_negation_record")
    def test_derived_mismatch(self):
        self.assertEqual(check_negation(rec([run(declared_missed_flip_rate=0.5)]))["verdict"], "negation_invalid")
    def test_false_flip_mismatch(self):
        self.assertEqual(check_negation(rec([run(declared_false_flip_rate=0.9)]))["verdict"], "negation_invalid")
    def test_small_sample_claim_rejected(self):
        r = run(should_flip=10, flipped=10, should_stay=10, stayed=10,
                declared_missed_flip_rate=0.0, declared_false_flip_rate=0.0)
        self.assertEqual(check_negation(rec([r]))["verdict"], "negation_invalid")
    def test_hiding_met_target_rejected(self):
        self.assertEqual(check_negation(rec([run(meets_target=False)]))["verdict"], "negation_invalid")
    def test_not_met_honest_valid(self):
        r = run(flipped=20, declared_missed_flip_rate=0.5, meets_target=False)
        self.assertEqual(check_negation(rec([r]))["verdict"], "negation_valid")
    def test_flipped_exceeds(self):
        self.assertEqual(check_negation(rec([run(flipped=41)]))["verdict"], "negation_invalid")
    def test_stayed_exceeds(self):
        self.assertEqual(check_negation(rec([run(stayed=41)]))["verdict"], "negation_invalid")
    def test_zero_class_rejected(self):
        r = run(should_flip=0, flipped=0, declared_missed_flip_rate=0.0, meets_target=False)
        self.assertEqual(check_negation(rec([r]))["verdict"], "negation_invalid")
    def test_bool_int_rejected(self):
        self.assertEqual(check_negation(rec([run(flipped=True)]))["verdict"], "negation_invalid")
    def test_same_cohort_twice(self):
        r2 = run(run_id="semantic-negation-2", case_ref="neg-cohort-2",
                 measured_at="2026-12-24T23:41:00+08:00")
        self.assertEqual(check_negation(rec([run(), r2]))["verdict"], "negation_invalid")
    def test_two_cohorts_valid(self):
        r2 = run(run_id="semantic-negation-2", case_ref="neg-cohort-2",
                 measured_at="2026-12-24T23:41:00+08:00", cohort_hash=H2)
        self.assertEqual(check_negation(rec([run(), r2]))["verdict"], "negation_valid")
    def test_run_id_not_increasing(self):
        r2 = run(case_ref="neg-cohort-2", cohort_hash=H2,
                 measured_at="2026-12-24T23:41:00+08:00")
        self.assertEqual(check_negation(rec([run(), r2]))["verdict"], "negation_invalid")
    def test_time_backwards(self):
        r2 = run(run_id="semantic-negation-2", case_ref="neg-cohort-2",
                 cohort_hash=H2, measured_at="2026-12-24T23:39:00+08:00")
        self.assertEqual(check_negation(rec([run(), r2]))["verdict"], "negation_invalid")
    def test_failed_attention(self):
        r = run(status="failed", reason="engine timeout", should_flip=None,
                flipped=None, should_stay=None, stayed=None,
                declared_missed_flip_rate=None, declared_false_flip_rate=None,
                target_max_missed_flip_rate=None, target_max_false_flip_rate=None,
                meets_target=None, cohort_hash=None)
        out = check_negation(rec([r]))
        self.assertEqual(out["verdict"], "negation_attention")
        self.assertEqual(out["attention_ids"], ["semantic-negation-1"])
    def test_failed_with_metrics_rejected(self):
        r = run(status="failed", reason="engine timeout")
        self.assertEqual(check_negation(rec([r]))["verdict"], "negation_invalid")
    def test_forbidden_query_text(self):
        r = run()
        r["negated_query_text"] = "secret text"
        out = check_negation(rec([r]))
        self.assertEqual(out["verdict"], "negation_invalid")
        self.assertNotIn("secret text", str(out))
    def test_synthetic_rejected(self):
        self.assertEqual(check_negation(rec([run()], synthetic=True))["verdict"], "negation_invalid")
    def test_price_rejected(self):
        self.assertEqual(check_negation(rec([run()], price=1))["verdict"], "negation_invalid")
    def test_hash_tamper_rejected(self):
        self.assertEqual(check_negation(rec([run()], negation_hash=H))["verdict"], "negation_invalid")
    def test_declared_count_mismatch(self):
        self.assertEqual(check_negation(rec([run()], declared_total=2))["verdict"], "negation_invalid")
    def test_main_no_args(self):
        self.assertEqual(main([]), 1)
    def test_main_unreadable(self):
        self.assertEqual(main(["/nonexistent/negation.json"]), 2)

if __name__ == "__main__":
    unittest.main()
