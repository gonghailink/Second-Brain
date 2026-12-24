import copy, unittest
from ndcg_check import check_ndcg, ndcg_hash
H="a"*64
def run(**kw):
 r={"run_id":"semantic-ndcg-1","case_ref":"case-1","measured_at":"2026-12-24T10:00:00+08:00","contains_credential":False,"contains_sealed_answer":False,"status":"completed","reason":None,"k":10,"queries_total":50,"dcg_sum":80.0,"ideal_dcg_sum":100.0,"declared_ndcg":0.8,"target_ndcg":0.7,"meets_target":True,"query_set_hash":H}
 r.update(kw); return r
def rec(runs):
 return {"item":"semantic_contrast100","price":None,"synthetic":False,"flips_true_number":False,"runs":runs,"declared_total":len(runs),"declared_completed":sum(x["status"]=="completed" for x in runs),"declared_failed":sum(x["status"]=="failed" for x in runs),"declared_skipped":sum(x["status"]=="skipped" for x in runs),"ndcg_hash":ndcg_hash(runs)}
class T(unittest.TestCase):
 def test_valid(self): self.assertEqual(check_ndcg(rec([run()]))["verdict"],"ndcg_valid")
 def test_none(self): self.assertEqual(check_ndcg(None)["verdict"],"no_ndcg_record")
 def test_empty(self): self.assertEqual(check_ndcg(rec([]))["verdict"],"no_ndcg_record")
 def test_declared_mismatch(self): self.assertEqual(check_ndcg(rec([run(declared_ndcg=0.9)]))["verdict"],"ndcg_invalid")
 def test_dcg_exceeds_ideal(self): self.assertEqual(check_ndcg(rec([run(dcg_sum=110.0,declared_ndcg=1.0)]))["verdict"],"ndcg_invalid")
 def test_ideal_zero(self): self.assertEqual(check_ndcg(rec([run(dcg_sum=0,ideal_dcg_sum=0,declared_ndcg=0,meets_target=False)]))["verdict"],"ndcg_invalid")
 def test_small_sample_claim(self): self.assertEqual(check_ndcg(rec([run(queries_total=5)]))["verdict"],"ndcg_invalid")
 def test_hide_met(self): self.assertEqual(check_ndcg(rec([run(meets_target=False)]))["verdict"],"ndcg_invalid")
 def test_below_target_ok(self): self.assertEqual(check_ndcg(rec([run(dcg_sum=50.0,declared_ndcg=0.5,meets_target=False)]))["verdict"],"ndcg_valid")
 def test_failed_attention(self):
  r=run(status="failed",reason="engine down",k=None,queries_total=None,dcg_sum=None,ideal_dcg_sum=None,declared_ndcg=None,target_ndcg=None,meets_target=None,query_set_hash=None)
  self.assertEqual(check_ndcg(rec([r]))["verdict"],"ndcg_attention")
 def test_failed_with_metrics(self): self.assertEqual(check_ndcg(rec([run(status="failed",reason="x")]))["verdict"],"ndcg_invalid")
 def test_dup_hash_k(self):
  r2=run(run_id="semantic-ndcg-2",case_ref="case-2",measured_at="2026-12-24T11:00:00+08:00")
  self.assertEqual(check_ndcg(rec([run(),r2]))["verdict"],"ndcg_invalid")
 def test_forbidden(self):
  r=run(); r["query_text"]="secret"; self.assertEqual(check_ndcg(rec([r]))["verdict"],"ndcg_invalid")
 def test_bool_int(self): self.assertEqual(check_ndcg(rec([run(k=True)]))["verdict"],"ndcg_invalid")
 def test_hash_mismatch(self):
  x=rec([run()]); x["ndcg_hash"]="b"*64; self.assertEqual(check_ndcg(x)["verdict"],"ndcg_invalid")
 def test_flips_price(self):
  x=rec([run()]); x["flips_true_number"]=True; x["price"]=1; v=check_ndcg(x); self.assertEqual(v["verdict"],"ndcg_invalid"); self.assertFalse(v["flips_true_number"]); self.assertIsNone(v["price"])
if __name__=="__main__": unittest.main()
