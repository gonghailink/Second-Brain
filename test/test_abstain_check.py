import copy, hashlib, unittest
from abstain_check import check_abstain, abstain_hash, main
def run(**kw):
    r={"run_id":"semantic-abstain-1","case_ref":"case-a","measured_at":"2026-12-24T23:00:00+08:00",
       "contains_credential":False,"contains_sealed_answer":False,"status":"completed","reason":None,
       "should_answer":100,"answered":95,"should_refuse":50,"refused":49,
       "declared_false_answer_rate":0.02,"declared_false_refuse_rate":0.05,
       "target_max_false_answer_rate":0.05,"target_max_false_refuse_rate":0.1,
       "meets_target":True,"cohort_hash":"a"*64}
    r.update(kw); return r
def rec(runs,**kw):
    r={"item":"semantic_contrast100","price":None,"synthetic":False,"flips_true_number":False,
       "runs":runs,"declared_total":len(runs),
       "declared_completed":sum(x.get("status")=="completed" for x in runs),
       "declared_failed":sum(x.get("status")=="failed" for x in runs),
       "declared_skipped":sum(x.get("status")=="skipped" for x in runs),
       "abstain_hash":abstain_hash(runs)}
    r.update(kw); return r
class T(unittest.TestCase):
    def v(self,r): return check_abstain(r)["verdict"]
    def test_valid(self): self.assertEqual(self.v(rec([run()])),"abstain_valid")
    def test_none(self): self.assertEqual(self.v(None),"no_abstain_record")
    def test_empty(self): self.assertEqual(self.v(rec([])),"no_abstain_record")
    def test_flips_always_false(self):
        self.assertFalse(check_abstain(rec([run()]))["flips_true_number"])
        self.assertEqual(self.v(rec([run()],flips_true_number=True)),"abstain_invalid")
    def test_synthetic_price(self):
        self.assertEqual(self.v(rec([run()],synthetic=True)),"abstain_invalid")
        self.assertEqual(self.v(rec([run()],price=1)),"abstain_invalid")
    def test_derived_mismatch(self):
        self.assertEqual(self.v(rec([run(declared_false_answer_rate=0.0)])),"abstain_invalid")
        self.assertEqual(self.v(rec([run(declared_false_refuse_rate=0.5)])),"abstain_invalid")
    def test_counts_exceed(self):
        self.assertEqual(self.v(rec([run(answered=101)])),"abstain_invalid")
        self.assertEqual(self.v(rec([run(refused=51)])),"abstain_invalid")
    def test_bool_not_int(self): self.assertEqual(self.v(rec([run(answered=True)])),"abstain_invalid")
    def test_zero_class(self): self.assertEqual(self.v(rec([run(should_refuse=0,refused=0)])),"abstain_invalid")
    def test_small_sample_cannot_claim(self):
        r=run(should_answer=10,answered=10,should_refuse=10,refused=10,
              declared_false_answer_rate=0.0,declared_false_refuse_rate=0.0,meets_target=True)
        self.assertEqual(self.v(rec([r])),"abstain_invalid")
        r["meets_target"]=False; self.assertEqual(self.v(rec([r])),"abstain_valid")
    def test_hidden_met(self): self.assertEqual(self.v(rec([run(meets_target=False)])),"abstain_invalid")
    def test_unmet_honest(self):
        r=run(refused=40,declared_false_answer_rate=0.2,meets_target=False)
        self.assertEqual(self.v(rec([r])),"abstain_valid")
    def test_dup_cohort(self):
        r2=run(run_id="semantic-abstain-2",case_ref="case-b",measured_at="2026-12-24T23:10:00+08:00")
        self.assertEqual(self.v(rec([run(),r2])),"abstain_invalid")
    def test_run_id_order(self):
        r2=run(run_id="semantic-abstain-1",case_ref="case-b",cohort_hash="b"*64,
               measured_at="2026-12-24T23:10:00+08:00")
        self.assertEqual(self.v(rec([run(),r2])),"abstain_invalid")
    def test_time_backwards_no_tz(self):
        self.assertEqual(self.v(rec([run(measured_at="2026-12-24T23:00:00")])),"abstain_invalid")
    def test_failed_attention(self):
        r=run(status="failed",reason="engine timeout",should_answer=None,answered=None,
              should_refuse=None,refused=None,declared_false_answer_rate=None,
              declared_false_refuse_rate=None,target_max_false_answer_rate=None,
              target_max_false_refuse_rate=None,meets_target=None,cohort_hash=None)
        out=check_abstain(rec([r]))
        self.assertEqual(out["verdict"],"abstain_attention")
        self.assertEqual(out["attention_ids"],["semantic-abstain-1"])
    def test_failed_needs_reason_null_metrics(self):
        r=run(status="skipped",reason=None)
        self.assertEqual(self.v(rec([r])),"abstain_invalid")
    def test_forbidden_not_echoed(self):
        r=run(); r["query_text"]="secret-question"
        out=check_abstain(rec([r]))
        self.assertEqual(out["verdict"],"abstain_invalid")
        self.assertNotIn("secret-question",str(out))
    def test_hash_and_counts(self):
        self.assertEqual(self.v(rec([run()],abstain_hash="0"*64)),"abstain_invalid")
        self.assertEqual(self.v(rec([run()],declared_total=9)),"abstain_invalid")
    def test_flags(self): self.assertEqual(self.v(rec([run(contains_sealed_answer=True)])),"abstain_invalid")
    def test_main_noarg(self): self.assertEqual(main([]),1)
if __name__=="__main__": unittest.main()
