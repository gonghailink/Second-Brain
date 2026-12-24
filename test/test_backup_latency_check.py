import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_latency_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,45,tzinfo=CST)
def entry(proof,i,**kw):
    e={"latency_id":f"lat-{proof}-{i}","proof_ref":proof,"operation":"restore_probe","sample_count":4,"total_ms":4000,"max_ms":1500,"declared_mean_ms":1000,"budget_ms":2000,"measured_at":"2026-12-24T23:00:00+08:00","status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries,**kw):
    r={"latency_version":1,"kind":m.KIND,"register_id":"latency-2026-12-24","checked_at":"2026-12-24T23:40:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel","synthetic":False,"entries":entries,"declared_total":len(entries),"declared_over_budget":0,"declared_missing_proofs":[],"declared_attention":0,"declared_stale":0,"public_claim":False,"price":None}
    r.update(kw); r["latency_hash"]=m._hash(r); return r
def full(**kw): return reg([entry(p,i) for i,p in enumerate(m.PROOFS)],**kw)
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_ok(self): self.assertTrue(self.v(full())["valid"])
    def test_public_claim_ok(self): self.assertTrue(self.v(full(public_claim=True))["valid"])
    def test_empty(self):
        o=self.v(reg([],declared_missing_proofs=list(m.PROOFS))); self.assertFalse(o["valid"]); self.assertIn("no_latency_register",o["warnings"])
    def test_missing_proof(self):
        o=self.v(reg([entry("sync",0)],declared_missing_proofs=["decrypt","keep2","version"])); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_mean_mismatch(self):
        r=full(); r["entries"][0]["declared_mean_ms"]=999; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_max_exceeds_total(self):
        r=full(); r["entries"][0]["max_ms"]=9999; r["latency_hash"]=m._hash(r); self.assertTrue(any("max_exceeds" in e for e in self.v(r)["errors"]))
    def test_single_sample(self):
        r=full(); r["entries"][0].update(sample_count=1,total_ms=800,max_ms=700,declared_mean_ms=800); r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_over_budget(self):
        r=full(); r["entries"][0]["budget_ms"]=500; r["declared_over_budget"]=1; r["latency_hash"]=m._hash(r); o=self.v(r); self.assertEqual(o["over_budget_ids"],["lat-sync-0"]); self.assertFalse(o["valid"])
    def test_budget_bounds(self):
        r=full(); r["entries"][0]["budget_ms"]=0; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_duplicate_id(self):
        r=full(); r["entries"][1]["latency_id"]=r["entries"][0]["latency_id"]; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_bad_operation(self):
        r=full(); r["entries"][0]["operation"]="delete"; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_draft_attention(self):
        r=full(); r["entries"][0].update(status="draft",note="pending"); r["declared_attention"]=1; r["declared_missing_proofs"]=["sync"]; r["latency_hash"]=m._hash(r); o=self.v(r); self.assertEqual(o["attention_ids"],["lat-sync-0"]); self.assertEqual(o["missing_proofs"],["sync"])
    def test_draft_note_required(self):
        r=full(); r["entries"][0].update(status="invalid",note=None); r["declared_attention"]=1; r["declared_missing_proofs"]=["sync"]; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_stale_measured(self):
        r=full(); r["entries"][0]["measured_at"]="2026-12-10T23:00:00+08:00"; r["declared_stale"]=1; r["latency_hash"]=m._hash(r); o=self.v(r); self.assertEqual(o["stale_ids"],["lat-sync-0"])
    def test_measured_after_checked(self):
        r=full(); r["entries"][0]["measured_at"]="2026-12-24T23:50:00+08:00"; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_synthetic(self): self.assertFalse(self.v(full(synthetic=True))["valid"])
    def test_price(self): self.assertFalse(self.v(full(price=1))["valid"])
    def test_hash_tamper(self):
        r=full(); r["declared_total"]=99; self.assertFalse(self.v(r)["valid"])
    def test_credential_rejected(self):
        r=full(); r["entries"][0]["api_key"]="x"; r["latency_hash"]=m._hash(r); o=self.v(r); self.assertTrue(any("credential" in e for e in o["errors"])); self.assertNotIn('"x"',str(o))
    def test_bool_sample(self):
        r=full(); r["entries"][0]["sample_count"]=True; r["latency_hash"]=m._hash(r); self.assertFalse(self.v(r)["valid"])
    def test_flags(self):
        o=self.v(full()); self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertEqual(o["true_number"],"0/4")
if __name__=="__main__": unittest.main()
