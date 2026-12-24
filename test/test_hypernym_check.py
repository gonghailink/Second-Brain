import copy, hashlib, unittest
import hypernym_check as nc

def h(s):
    return hashlib.sha256(s.encode()).hexdigest()

def run(**kw):
    r = {"run_id": "semantic-hypernym-1", "case_ref": "hypernym-cohort-a",
         "measured_at": "2026-12-24T10:00:00+08:00",
         "cohort_hash": h("a"), "status": "completed", "reason": None,
         "level_changed_cases": 40, "narrowing_cases": 22,
         "broadening_cases": 18, "changed": 38,
         "same_level_cases": 40, "stayed": 39,
         "declared_missed_change_rate": 0.05,
         "declared_false_change_rate": 0.025,
         "missed_change_target": 0.1, "false_change_target": 0.1,
         "meets_target": True}
    r.update(kw)
    return r

def data(runs, **kw):
    d = {"item": "semantic_contrast100", "price": None,
         "flips_true_number": False, "true_number": "0/68",
         "runs": runs}
    d.update(kw)
    return d

class T(unittest.TestCase):
    def v(self, d):
        return nc.validate(d)

    def test_valid(self):
        r = self.v(data([run()]))
        self.assertEqual(r["verdict"], "valid", r)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["contrast"], "0/100")
        self.assertIsNone(r["price"])

    def test_empty_no_record(self):
        self.assertEqual(self.v(data([]))["verdict"], "no_hypernym_record")
        self.assertEqual(self.v(data(None))["verdict"], "no_hypernym_record")

    def test_missed_rate_mismatch(self):
        r = self.v(data([run(declared_missed_change_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_false_rate_mismatch(self):
        r = self.v(data([run(declared_false_change_rate=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_meets_claimed_but_rate_over(self):
        r = self.v(data([run(changed=20, declared_missed_change_rate=0.5)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_meets_claimed_small_sample(self):
        r = self.v(data([run(level_changed_cases=10, narrowing_cases=6, broadening_cases=4, changed=10,
                             declared_missed_change_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_hiding_met_target(self):
        r = self.v(data([run(meets_target=False)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_not_met_honest_false_valid(self):
        r = self.v(data([run(changed=20, declared_missed_change_rate=0.5,
                             meets_target=False)]))
        self.assertEqual(r["verdict"], "valid", r)

    def test_changed_exceeds(self):
        self.assertEqual(self.v(data([run(changed=41)]))["verdict"], "invalid")

    def test_stayed_exceeds(self):
        self.assertEqual(self.v(data([run(stayed=41)]))["verdict"], "invalid")

    def test_zero_class(self):
        r = self.v(data([run(same_level_cases=0, stayed=0,
                             declared_false_change_rate=0.0)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_bool_int_rejected(self):
        self.assertEqual(self.v(data([run(changed=True)]))["verdict"], "invalid")

    def test_duplicate_cohort(self):
        r2 = run(run_id="semantic-hypernym-2", case_ref="hypernym-cohort-b",
                 measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")

    def test_run_id_not_increasing(self):
        r2 = run(case_ref="hypernym-cohort-b", cohort_hash=h("b"),
                 measured_at="2026-12-24T11:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")

    def test_time_backwards_and_naive(self):
        r2 = run(run_id="semantic-hypernym-2", case_ref="hypernym-cohort-b",
                 cohort_hash=h("b"),
                 measured_at="2026-12-24T09:00:00+08:00")
        self.assertEqual(self.v(data([run(), r2]))["verdict"], "invalid")
        r3 = run(measured_at="2026-12-24T10:00:00")
        self.assertEqual(self.v(data([r3]))["verdict"], "invalid")

    def test_failed_attention(self):
        f = run(status="failed", reason="engine timeout",
                level_changed_cases=None, narrowing_cases=None,
                broadening_cases=None, changed=None,
                same_level_cases=None, stayed=None,
                declared_missed_change_rate=None,
                declared_false_change_rate=None,
                missed_change_target=None, false_change_target=None,
                meets_target=None)
        r = self.v(data([f]))
        self.assertEqual(r["verdict"], "hypernym_attention", r)
        self.assertEqual(r["attention_ids"], ["semantic-hypernym-1"])

    def test_failed_with_metrics_invalid(self):
        f = run(status="skipped", reason="no cohort yet")
        self.assertEqual(self.v(data([f]))["verdict"], "invalid")

    def test_completed_with_reason_invalid(self):
        self.assertEqual(self.v(data([run(reason="x")]))["verdict"], "invalid")

    def test_forbidden_query_text(self):
        d = data([run()])
        d["runs"][0]["hypernym_query_text"] = "poodle care"
        r = self.v(d)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("poodle care", str(r))

    def test_synthetic_price_flips(self):
        self.assertEqual(self.v(data([run()], synthetic=True))["verdict"], "invalid")
        self.assertEqual(self.v(data([run()], price=9))["verdict"], "invalid")
        self.assertEqual(self.v(data([run()], flips_true_number=True))["verdict"], "invalid")
        self.assertEqual(self.v(data([run()], true_number="1/68"))["verdict"], "invalid")

    def test_declared_counts_and_hash(self):
        runs = [run()]
        d = data(runs, declared_counts={"completed": 1, "failed": 0,
                                        "skipped": 0, "total": 1},
                 hypernym_hash=nc.hypernym_hash(runs))
        self.assertEqual(self.v(d)["verdict"], "valid")
        d2 = copy.deepcopy(d)
        d2["declared_counts"]["total"] = 2
        self.assertEqual(self.v(d2)["verdict"], "invalid")
        d3 = copy.deepcopy(d)
        d3["hypernym_hash"] = h("tamper")
        self.assertEqual(self.v(d3)["verdict"], "invalid")

    def test_placeholder_case_ref(self):
        self.assertEqual(self.v(data([run(case_ref="待补")]))["verdict"], "invalid")

    def test_direction_sum_mismatch(self):
        self.assertEqual(self.v(data([run(narrowing_cases=30)]))["verdict"], "invalid")

    def test_one_direction_only(self):
        r = run(narrowing_cases=40, broadening_cases=0)
        self.assertEqual(self.v(data([r]))["verdict"], "invalid")

    def test_direction_bool_rejected(self):
        self.assertEqual(self.v(data([run(narrowing_cases=True)]))["verdict"], "invalid")

if __name__ == "__main__":
    unittest.main()
