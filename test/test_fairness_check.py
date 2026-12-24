import copy, unittest
from fairness_check import check_fairness, fairness_hash
H="a"*64; H2="b"*64
def run(**kw):
    r={"run_id":"semantic-fairness-1","case_ref":"case-fair-1","measured_at":"2026-12-24T23:00:00+08:00","contains_credential":False,"contains_sealed_answer":False,"status":"completed","reason":None,"groups":[{"group_code":"g-a","queries":100,"hits":80},{"group_code":"g-b","queries":100,"hits":70}],"declared_disparity":0.1,"declared_min_ratio":0.875,"target_max_disparity":0.15,"meets_target":True,"cohort_hash":H}
    r.update(kw); return r
def rec(runs,**kw):
    r={"item":"semantic_contrast100","price":None,"synthetic":False,"flips_true_number":False,"runs":runs,"declared_total":len(runs),"declared_completed":sum(x["status"]=="completed" for x in runs),"declared_failed":sum(x["status"]=="failed" for x in runs),"declared_skipped":sum(x["status"]=="skipped" for x in runs),"fairness_hash":fairness_hash(runs)}
    r.update(kw); return r
class FairnessTest(unittest.TestCase):
    def v(self,r): return check_fairness(r)["verdict"]
    def test_valid(self): self.assertEqual(self.v(rec([run()])),"fairness_valid")
    def test_empty(self): self.assertEqual(self.v(rec([])),"no_fairness_record")
    def test_none(self): self.assertEqual(check_fairness(None)["verdict"],"no_fairness_record")
    def test_disparity_lie(self): self.assertEqual(self.v(rec([run(declared_disparity=0.01)])),"fairness_invalid")
    def test_ratio_lie(self): self.assertEqual(self.v(rec([run(declared_min_ratio=1.0)])),"fairness_invalid")
    def test_unmet_claim(self): self.assertEqual(self.v(rec([run(target_max_disparity=0.05)])),"fairness_invalid")
    def test_hidden_met(self): self.assertEqual(self.v(rec([run(meets_target=False)])),"fairness_invalid")
    def test_small_group_claim(self):
        g=[{"group_code":"g-a","queries":10,"hits":8},{"group_code":"g-b","queries":100,"hits":70}]
        self.assertEqual(self.v(rec([run(groups=g)])),"fairness_invalid")
    def test_honest_unmet_valid(self): self.assertEqual(self.v(rec([run(target_max_disparity=0.05,meets_target=False)])),"fairness_valid")
    def test_one_group(self): self.assertEqual(self.v(rec([run(groups=[{"group_code":"g-a","queries":100,"hits":80}])])),"fairness_invalid")
    def test_dup_code(self):
        g=[{"group_code":"g-a","queries":100,"hits":80},{"group_code":"g-a","queries":100,"hits":70}]
        self.assertEqual(self.v(rec([run(groups=g)])),"fairness_invalid")
    def test_hits_over(self):
        g=[{"group_code":"g-a","queries":100,"hits":101},{"group_code":"g-b","queries":100,"hits":70}]
        self.assertEqual(self.v(rec([run(groups=g)])),"fairness_invalid")
    def test_bool_int(self):
        g=[{"group_code":"g-a","queries":True,"hits":1},{"group_code":"g-b","queries":100,"hits":70}]
        self.assertEqual(self.v(rec([run(groups=g)])),"fairness_invalid")
    def test_same_cohort_twice(self):
        r2=run(run_id="semantic-fairness-2",case_ref="case-fair-2")
        self.assertEqual(self.v(rec([run(),r2])),"fairness_invalid")
    def test_failed_attention(self):
        r=run(status="failed",reason="collector down",groups=None,declared_disparity=None,declared_min_ratio=None,target_max_disparity=None,meets_target=None,cohort_hash=None)
        out=check_fairness(rec([r])); self.assertEqual(out["verdict"],"fairness_attention"); self.assertEqual(out["attention_ids"],["semantic-fairness-1"])
    def test_failed_with_metrics(self): self.assertEqual(self.v(rec([run(status="failed",reason="x")])),"fairness_invalid")
    def test_query_text_forbidden(self):
        r=run(); r["query_text"]="secret"
        self.assertEqual(self.v(rec([r])),"fairness_invalid")
    def test_synthetic(self): self.assertEqual(self.v(rec([run()],synthetic=True)),"fairness_invalid")
    def test_price(self): self.assertEqual(self.v(rec([run()],price=1)),"fairness_invalid")
    def test_hash_tamper(self): self.assertEqual(self.v(rec([run()],fairness_hash=H2)),"fairness_invalid")
    def test_zero_rates(self):
        g=[{"group_code":"g-a","queries":100,"hits":0},{"group_code":"g-b","queries":100,"hits":0}]
        self.assertEqual(self.v(rec([run(groups=g,declared_disparity=0,declared_min_ratio=1.0)])),"fairness_valid")
if __name__=="__main__": unittest.main()
