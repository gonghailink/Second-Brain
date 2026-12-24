import copy, hashlib, unittest
from paraphrase_check import check_paraphrase, paraphrase_hash

def run(**kw):
    r={"run_id":"semantic-paraphrase-1","case_ref":"case-a","measured_at":"2026-12-24T23:00:00+08:00",
       "contains_credential":False,"contains_sealed_answer":False,"status":"completed","reason":None,
       "should_change":20,"changed":19,"should_stay":20,"stayed":18,
       "declared_missed_change_rate":0.05,"declared_false_change_rate":0.1,
       "target_max_missed_change_rate":0.1,"target_max_false_change_rate":0.2,
       "meets_target":True,"cohort_hash":"a"*64}
    r.update(kw); return r

def rec(runs=None,**kw):
    runs=runs if runs is not None else [run()]
    r={"item":"semantic_contrast100","price":None,"synthetic":False,"flips_true_number":False,
       "runs":runs,"declared_total":len(runs),
       "declared_completed":sum(1 for x in runs if x.get("status")=="completed"),
       "declared_failed":sum(1 for x in runs if x.get("status")=="failed"),
       "declared_skipped":sum(1 for x in runs if x.get("status")=="skipped"),
       "paraphrase_hash":paraphrase_hash(runs)}
    r.update(kw); return r

class T(unittest.TestCase):
    def v(self,r): return check_paraphrase(r)["verdict"]
    def test_valid(self): self.assertEqual(self.v(rec()),"paraphrase_valid")
    def test_none(self): self.assertEqual(self.v(None),"no_paraphrase_record")
    def test_empty(self): self.assertEqual(self.v(rec([])),"no_paraphrase_record")
    def test_price(self): self.assertEqual(self.v(rec(price=1)),"paraphrase_invalid")
    def test_synthetic(self): self.assertEqual(self.v(rec(synthetic=True)),"paraphrase_invalid")
    def test_flips_claim(self): self.assertEqual(self.v(rec(flips_true_number=True)),"paraphrase_invalid")
    def test_bad_rate(self): self.assertEqual(self.v(rec([run(declared_false_change_rate=0.5)])),"paraphrase_invalid")
    def test_exceeds(self): self.assertEqual(self.v(rec([run(changed=21,declared_missed_change_rate=0)])),"paraphrase_invalid")
    def test_small_sample_claim(self):
        r=run(should_change=5,changed=5,should_stay=5,stayed=5,declared_missed_change_rate=0,declared_false_change_rate=0)
        self.assertEqual(self.v(rec([r])),"paraphrase_invalid")
    def test_hidden_met(self): self.assertEqual(self.v(rec([run(meets_target=False)])),"paraphrase_invalid")
    def test_unmet_honest(self):
        r=run(changed=10,declared_missed_change_rate=0.5,meets_target=False)
        self.assertEqual(self.v(rec([r])),"paraphrase_valid")
    def test_dup_cohort(self):
        r2=run(run_id="semantic-paraphrase-2",case_ref="case-b",measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(self.v(rec([run(),r2])),"paraphrase_invalid")
    def test_dup_case(self):
        r2=run(run_id="semantic-paraphrase-2",cohort_hash="b"*64,measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(self.v(rec([run(),r2])),"paraphrase_invalid")
    def test_id_order(self):
        r2=run(run_id="semantic-paraphrase-1",case_ref="case-b",cohort_hash="b"*64,measured_at="2026-12-24T23:01:00+08:00")
        self.assertEqual(self.v(rec([run(),r2])),"paraphrase_invalid")
    def test_time_backwards(self):
        r2=run(run_id="semantic-paraphrase-2",case_ref="case-b",cohort_hash="b"*64,measured_at="2026-12-24T22:00:00+08:00")
        self.assertEqual(self.v(rec([run(),r2])),"paraphrase_invalid")
    def test_no_tz(self): self.assertEqual(self.v(rec([run(measured_at="2026-12-24T23:00:00")])),"paraphrase_invalid")
    def test_forbidden(self):
        r=run(); r["query_text"]="x"; self.assertEqual(self.v(rec([r])),"paraphrase_invalid")
    def test_bool_int(self): self.assertEqual(self.v(rec([run(changed=True)])),"paraphrase_invalid")
    def test_failed_attention(self):
        r=run(status="failed",reason="engine down",should_change=None,changed=None,should_stay=None,stayed=None,
              declared_missed_change_rate=None,declared_false_change_rate=None,
              target_max_missed_change_rate=None,target_max_false_change_rate=None,meets_target=None,cohort_hash=None)
        out=check_paraphrase(rec([r])); self.assertEqual(out["verdict"],"paraphrase_attention")
        self.assertEqual(out["attention_ids"],["semantic-paraphrase-1"])
    def test_failed_no_reason(self):
        r=run(status="skipped",reason=None,should_change=None,changed=None,should_stay=None,stayed=None,
              declared_missed_change_rate=None,declared_false_change_rate=None,
              target_max_missed_change_rate=None,target_max_false_change_rate=None,meets_target=None,cohort_hash=None)
        self.assertEqual(self.v(rec([r])),"paraphrase_invalid")
    def test_hash_tamper(self): self.assertEqual(self.v(rec(paraphrase_hash="0"*64)),"paraphrase_invalid")
    def test_counts_tamper(self): self.assertEqual(self.v(rec(declared_total=9)),"paraphrase_invalid")
    def test_true_number(self):
        out=check_paraphrase(rec()); self.assertEqual(out["true_number"],"0/68")
        self.assertFalse(out["flips_true_number"]); self.assertIsNone(out["price"])
if __name__=="__main__": unittest.main()
