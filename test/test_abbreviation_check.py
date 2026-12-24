import copy, unittest
import abbreviation_check as tc

def run(**kw):
    r = {"run_id": "semantic-abbrev-1", "case_ref": "abbrev-a",
         "measured_at": "2026-12-24T23:00:00+08:00",
         "cohort_hash": "a" * 64, "status": "completed", "reason": None,
         "abbrev_cases": 40, "abbrev_kept": 38, "ambiguous_cases": 40,
         "ambiguous_safe": 40, "declared_abbrev_miss_rate": 0.05,
         "declared_ambiguous_unsafe_rate": 0.0, "abbrev_target": 0.1,
         "ambiguous_target": 0.05, "meets_target": True}
    r.update(kw); return r

def doc(runs):
    return {"item": "semantic_contrast100", "price": None,
            "flips_true_number": False, "true_number": "0/68",
            "runs": runs, "abbrev_hash": tc.abbrev_hash(runs)}

class T(unittest.TestCase):
    def v(self, runs): return tc.validate(doc(runs))["verdict"]
    def test_valid(self): self.assertEqual(self.v([run()]), "valid")
    def test_empty(self): self.assertEqual(tc.validate(doc([]))["verdict"], "no_abbrev_record")
    def test_derived_mismatch(self): self.assertEqual(self.v([run(declared_abbrev_miss_rate=0.5)]), "invalid")
    def test_kept_exceeds(self): self.assertEqual(self.v([run(abbrev_kept=41, declared_abbrev_miss_rate=-0.025)]), "invalid")
    def test_small_sample_claim(self):
        self.assertEqual(self.v([run(abbrev_cases=10, abbrev_kept=10, declared_abbrev_miss_rate=0.0)]), "invalid")
    def test_hidden_met(self): self.assertEqual(self.v([run(meets_target=False)]), "invalid")
    def test_unmet_honest(self):
        self.assertEqual(self.v([run(abbrev_kept=20, declared_abbrev_miss_rate=0.5, meets_target=False)]), "valid")
    def test_dup_cohort(self):
        r2 = run(run_id="semantic-abbrev-2", case_ref="abbrev-b",
                 measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(self.v([run(), r2]), "invalid")
    def test_failed_attention(self):
        r = run(status="failed", reason="engine down", abbrev_cases=None,
                abbrev_kept=None, ambiguous_cases=None, ambiguous_safe=None,
                declared_abbrev_miss_rate=None, declared_ambiguous_unsafe_rate=None,
                abbrev_target=None, ambiguous_target=None, meets_target=None)
        res = tc.validate(doc([r]))
        self.assertEqual(res["verdict"], "abbrev_attention")
        self.assertEqual(res["attention_ids"], ["semantic-abbrev-1"])
    def test_failed_needs_reason(self):
        r = run(status="skipped", reason=None, abbrev_cases=None, abbrev_kept=None,
                ambiguous_cases=None, ambiguous_safe=None, declared_abbrev_miss_rate=None,
                declared_ambiguous_unsafe_rate=None, abbrev_target=None,
                ambiguous_target=None, meets_target=None)
        self.assertEqual(self.v([r]), "invalid")
    def test_forbidden(self):
        d = doc([run()]); d["runs"][0]["query_text"] = "x"
        d["abbrev_hash"] = tc.abbrev_hash(d["runs"])
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_bool_int(self): self.assertEqual(self.v([run(abbrev_cases=True)]), "invalid")
    def test_price(self):
        d = doc([run()]); d["price"] = 1
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_synthetic(self):
        d = doc([run()]); d["synthetic"] = True
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_hash_mismatch(self):
        d = doc([run()]); d["abbrev_hash"] = "b" * 64
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_no_timezone(self):
        self.assertEqual(self.v([run(measured_at="2026-12-24T23:00:00")]), "invalid")
    def test_flips_always_false(self):
        self.assertFalse(tc.validate(doc([run()]))["flips_true_number"])

    def test_ambiguous_unsafe_honest(self):
        self.assertEqual(self.v([run(ambiguous_safe=30, declared_ambiguous_unsafe_rate=0.25, meets_target=False)]), "valid")
    def test_ambiguous_unsafe_claim(self):
        self.assertEqual(self.v([run(ambiguous_safe=30, declared_ambiguous_unsafe_rate=0.25)]), "invalid")
    def test_forbidden_expansion(self):
        d = doc([run()]); d["runs"][0]["expansion_text"] = "x"
        d["abbrev_hash"] = tc.abbrev_hash(d["runs"])
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_counts_mismatch(self):
        d = doc([run()]); d["declared_counts"] = {"completed": 2, "failed": 0, "skipped": 0, "total": 1}
        self.assertEqual(tc.validate(d)["verdict"], "invalid")
    def test_dup_run_id(self):
        r2 = run(case_ref="abbrev-b", cohort_hash="b" * 64,
                 measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(self.v([run(), r2]), "invalid")
    def test_time_backwards(self):
        r2 = run(run_id="semantic-abbrev-2", case_ref="abbrev-b",
                 cohort_hash="b" * 64, measured_at="2026-12-24T22:59:00+08:00")
        self.assertEqual(self.v([run(), r2]), "invalid")

if __name__ == "__main__":
    unittest.main()
