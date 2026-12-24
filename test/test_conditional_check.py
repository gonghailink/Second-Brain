import copy, unittest
from conditional_check import validate, conditional_hash, main

H = "a" * 64
H2 = "b" * 64

def run(**kw):
    r = {"run_id": "semantic-conditional-1", "case_ref": "cond-cohort-1",
         "measured_at": "2026-12-25T00:10:00+08:00", "cohort_hash": H,
         "status": "completed", "reason": None,
         "condition_changed_cases": 40, "changed": 38,
         "wording_only_cases": 40, "stayed": 39,
         "declared_missed_change_rate": 0.05,
         "declared_false_change_rate": 0.025,
         "missed_change_target": 0.1, "false_change_target": 0.1,
         "meets_target": True}
    r.update(kw)
    return r

def doc(runs=None, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": [run()] if runs is None else runs}
    d.update(kw)
    return d

class ConditionalCheck(unittest.TestCase):
    def v(self, d):
        return validate(d)["verdict"]

    def test_valid(self):
        r = validate(doc())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(self.v(doc(runs=[])), "no_conditional_record")
        d = doc(); del d["runs"]
        self.assertEqual(self.v(d), "no_conditional_record")

    def test_dry_run_exit_1(self):
        self.assertEqual(main([]), 1)

    def test_missed_rate_mismatch(self):
        self.assertEqual(self.v(doc([run(
            declared_missed_change_rate=0.0)])), "invalid")

    def test_false_rate_mismatch(self):
        self.assertEqual(self.v(doc([run(
            declared_false_change_rate=0.5)])), "invalid")

    def test_meets_claimed_small_sample(self):
        r = run(condition_changed_cases=10, changed=10,
                wording_only_cases=10, stayed=10,
                declared_missed_change_rate=0.0,
                declared_false_change_rate=0.0, meets_target=True)
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_meets_claimed_over_target(self):
        r = run(changed=20, declared_missed_change_rate=0.5,
                meets_target=True)
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_hiding_met_target(self):
        self.assertEqual(self.v(doc([run(meets_target=False)])),
                         "invalid")

    def test_not_met_honest_false(self):
        r = run(changed=20, declared_missed_change_rate=0.5,
                meets_target=False)
        self.assertEqual(self.v(doc([r])), "valid")

    def test_changed_exceeds(self):
        self.assertEqual(self.v(doc([run(changed=41)])), "invalid")

    def test_zero_class(self):
        r = run(condition_changed_cases=0, changed=0)
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_bool_not_int(self):
        self.assertEqual(self.v(doc([run(changed=True)])), "invalid")

    def test_duplicate_cohort(self):
        r2 = run(run_id="semantic-conditional-2",
                 case_ref="cond-cohort-2",
                 measured_at="2026-12-25T00:11:00+08:00")
        self.assertEqual(self.v(doc([run(), r2])), "invalid")

    def test_run_id_not_increasing(self):
        r2 = run(case_ref="cond-cohort-2", cohort_hash=H2,
                 measured_at="2026-12-25T00:11:00+08:00")
        self.assertEqual(self.v(doc([run(), r2])), "invalid")

    def test_time_backwards_and_no_tz(self):
        r2 = run(run_id="semantic-conditional-2",
                 case_ref="cond-cohort-2", cohort_hash=H2,
                 measured_at="2026-12-25T00:09:00+08:00")
        self.assertEqual(self.v(doc([run(), r2])), "invalid")
        self.assertEqual(self.v(doc([run(
            measured_at="2026-12-25T00:10:00")])), "invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="engine timeout",
                condition_changed_cases=None, changed=None,
                wording_only_cases=None, stayed=None,
                declared_missed_change_rate=None,
                declared_false_change_rate=None,
                missed_change_target=None, false_change_target=None,
                meets_target=None)
        res = validate(doc([r]))
        self.assertEqual(res["verdict"], "conditional_attention")
        self.assertEqual(res["attention_ids"], ["semantic-conditional-1"])

    def test_failed_with_metrics_invalid(self):
        r = run(status="skipped", reason="no cohort yet")
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_completed_with_reason_invalid(self):
        self.assertEqual(self.v(doc([run(reason="why")])), "invalid")

    def test_forbidden_query_text(self):
        r = run(); r["condition_text"] = "if it rains"
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_synthetic_price_flip_rejected(self):
        self.assertEqual(self.v(doc(synthetic=True)), "invalid")
        self.assertEqual(self.v(doc(price=15)), "invalid")
        self.assertEqual(self.v(doc(flips_true_number=True)), "invalid")
        self.assertEqual(self.v(doc(true_number="1/68")), "invalid")

    def test_declared_counts_and_hash(self):
        runs = [run()]
        d = doc(runs, declared_counts={"completed": 1, "failed": 0,
                "skipped": 0, "total": 1},
                conditional_hash=conditional_hash(runs))
        self.assertEqual(self.v(d), "valid")
        d2 = copy.deepcopy(d); d2["declared_counts"]["total"] = 2
        self.assertEqual(self.v(d2), "invalid")
        d3 = copy.deepcopy(d); d3["conditional_hash"] = H2
        self.assertEqual(self.v(d3), "invalid")

    def test_placeholder_case_ref(self):
        self.assertEqual(self.v(doc([run(case_ref="todo")])), "invalid")

if __name__ == "__main__":
    unittest.main()
