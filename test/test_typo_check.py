import copy, unittest
import typo_check as tc

def run(**kw):
    r = {"run_id": "semantic-typo-1", "case_ref": "typo-a",
         "measured_at": "2026-12-24T23:00:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "typo_cases": 40, "typo_kept": 38, "clean_cases": 40,
         "clean_kept": 40, "declared_typo_miss_rate": 0.05,
         "declared_clean_miss_rate": 0.0, "typo_target": 0.1,
         "clean_target": 0.05, "meets_target": True}
    r.update(kw); return r

def doc(runs):
    return {"item": "semantic_contrast100", "price": None,
            "flips_true_number": False, "true_number": "0/68",
            "runs": runs, "typo_hash": tc.typo_hash(runs)}

class T(unittest.TestCase):
    def v(self, runs): return tc.validate(doc(runs))["verdict"]
    def test_valid(self): self.assertEqual(self.v([run()]), "valid")
    def test_empty(self): self.assertEqual(tc.validate(doc([]))["verdict"], "no_typo_record")
    def test_derived_mismatch(self): self.assertEqual(self.v([run(declared_typo_miss_rate=0.5)]), "invalid")
    def test_kept_exceeds(self): self.assertEqual(self.v([run(typo_kept=41, declared_typo_miss_rate=-0.025)]), "invalid")
    def test_small_sample_claim(self):
        self.assertEqual(self.v([run(typo_cases=10, typo_kept=10, declared_typo_miss_rate=0.0)]), "invalid")
    def test_hidden_met(self): self.assertEqual(self.v([run(meets_target=False)]), "invalid")
    def test_unmet_honest(self):
        self.assertEqual(self.v([run(typo_kept=20, declared_typo_miss_rate=0.5, meets_target=False)]), "valid")
    def test_dup_cohort(self):
        r2 = run(run_id="semantic-typo-2", case_ref="typo-b",
                 measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(self.v([run(), r2]), "invalid")
    def test_failed_attention(self):
        r = run(status="failed", reason="engine down", typo_cases=None,
                typo_kept=None, clean_cases=None, clean_kept=None,
                declared_typo_miss_rate=None, declared_clean_miss_rate=None,
                typo_target=None, clean_target=None, meets_target=None)
        res = tc.validate(doc([r]))
        self.assertEqual(res["verdict"], "typo_attention")
        self.assertEqual(res["attention_ids"], ["semantic-typo-1"])
    def test_failed_needs_reason(self):
        r = run(status="skipped", reason=None, typo_cases=None, typo_kept=None,
                clean_cases=None, clean_kept=None, declared_typo_miss_rate=None,
                declared_clean_miss_rate=None, typo_target=None,
                clean_target=None, meets_target=None)
        self.assertEqual(self.v([r]), "invalid")
    def test_forbidden(self):
        d = doc([run()]); d["runs"][0]["query_text"] = "x"
        d["typo_hash"] = tc.typo_hash(d["runs"])
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_bool_int(self): self.assertEqual(self.v([run(typo_cases=True)]), "invalid")
    def test_price(self):
        d = doc([run()]); d["price"] = 1
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_synthetic(self):
        d = doc([run()]); d["synthetic"] = True
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_hash_mismatch(self):
        d = doc([run()]); d["typo_hash"] = "b" * 64
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_no_timezone(self):
        self.assertEqual(self.v([run(measured_at="2026-12-24T23:00:00")]), "invalid")
    def test_flips_always_false(self):
        self.assertFalse(tc.validate(doc([run()]))["flips_true_number"])

if __name__ == "__main__":
    unittest.main()
