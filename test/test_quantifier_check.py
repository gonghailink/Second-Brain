import copy, unittest
import quantifier_check as q

H = "a" * 64
H2 = "b" * 64

def run(**kw):
    r = {"run_id": "semantic-quantifier-1", "case_ref": "quant-cohort-2026-12",
         "measured_at": "2026-12-24T23:00:00+08:00", "cohort_hash": H,
         "status": "completed", "reason": None,
         "quantifier_changed_cases": 40, "changed": 38,
         "quantifier_same_cases": 40, "stayed": 39,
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

class T(unittest.TestCase):
    def v(self, d):
        return q.validate(d)["verdict"]

    def test_valid(self):
        r = q.validate(doc())
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(self.v(doc(runs=[])), "no_quantifier_record")
        d = doc(); del d["runs"]
        self.assertEqual(self.v(d), "no_quantifier_record")

    def test_missed_rate_mismatch(self):
        self.assertEqual(self.v(doc([run(declared_missed_change_rate=0.0)])), "invalid")

    def test_false_rate_mismatch(self):
        self.assertEqual(self.v(doc([run(declared_false_change_rate=0.5)])), "invalid")

    def test_meets_claimed_small_sample(self):
        r = run(quantifier_changed_cases=10, changed=10, quantifier_same_cases=10,
                stayed=10, declared_missed_change_rate=0.0,
                declared_false_change_rate=0.0, meets_target=True)
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_meets_claimed_rates_over(self):
        r = run(changed=20, declared_missed_change_rate=0.5, meets_target=True)
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_hiding_met_target(self):
        self.assertEqual(self.v(doc([run(meets_target=False)])), "invalid")

    def test_not_met_honest(self):
        r = run(changed=20, declared_missed_change_rate=0.5, meets_target=False)
        self.assertEqual(self.v(doc([r])), "valid")

    def test_changed_exceeds(self):
        self.assertEqual(self.v(doc([run(changed=41)])), "invalid")

    def test_stayed_exceeds(self):
        self.assertEqual(self.v(doc([run(stayed=41)])), "invalid")

    def test_zero_class(self):
        r = run(quantifier_changed_cases=0, changed=0,
                declared_missed_change_rate=0.0, meets_target=False)
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_bool_int(self):
        self.assertEqual(self.v(doc([run(changed=True)])), "invalid")

    def test_duplicate_cohort(self):
        r2 = run(run_id="semantic-quantifier-2", case_ref="quant-cohort-2",
                 measured_at="2026-12-24T23:10:00+08:00")
        self.assertEqual(self.v(doc([run(), r2])), "invalid")

    def test_run_id_order(self):
        r2 = run(run_id="semantic-quantifier-1", case_ref="quant-cohort-2",
                 cohort_hash=H2, measured_at="2026-12-24T23:10:00+08:00")
        self.assertEqual(self.v(doc([run(), r2])), "invalid")

    def test_time_backwards(self):
        r2 = run(run_id="semantic-quantifier-2", case_ref="quant-cohort-2",
                 cohort_hash=H2, measured_at="2026-12-24T22:00:00+08:00")
        self.assertEqual(self.v(doc([run(), r2])), "invalid")

    def test_no_timezone(self):
        self.assertEqual(self.v(doc([run(measured_at="2026-12-24T23:00:00")])), "invalid")

    def test_failed_attention(self):
        r = run(status="failed", reason="engine timeout",
                quantifier_changed_cases=None, changed=None,
                quantifier_same_cases=None, stayed=None,
                declared_missed_change_rate=None,
                declared_false_change_rate=None,
                missed_change_target=None, false_change_target=None,
                meets_target=None)
        res = q.validate(doc([r]))
        self.assertEqual(res["verdict"], "quantifier_attention")
        self.assertEqual(res["attention_ids"], ["semantic-quantifier-1"])

    def test_failed_metrics_not_null(self):
        r = run(status="skipped", reason="no cohort")
        self.assertEqual(self.v(doc([r])), "invalid")

    def test_completed_with_reason(self):
        self.assertEqual(self.v(doc([run(reason="oops")])), "invalid")

    def test_forbidden_query_text(self):
        d = doc(); d["runs"][0]["quantifier_query_text"] = "all of them"
        res = q.validate(d)
        self.assertEqual(res["verdict"], "invalid")
        self.assertNotIn("all of them", str(res))

    def test_synthetic_price_flips(self):
        self.assertEqual(self.v(doc(synthetic=True)), "invalid")
        self.assertEqual(self.v(doc(price=15)), "invalid")
        self.assertEqual(self.v(doc(flips_true_number=True)), "invalid")
        self.assertEqual(self.v(doc(true_number="1/68")), "invalid")

    def test_hash_and_counts(self):
        d = doc()
        d["quantifier_hash"] = q.quantifier_hash(d["runs"])
        d["declared_counts"] = {"completed": 1, "failed": 0, "skipped": 0, "total": 1}
        self.assertEqual(self.v(copy.deepcopy(d)), "valid")
        d["quantifier_hash"] = H2
        self.assertEqual(self.v(d), "invalid")

    def test_placeholder_ref(self):
        self.assertEqual(self.v(doc([run(case_ref="待定")])), "invalid")

if __name__ == "__main__":
    unittest.main()
