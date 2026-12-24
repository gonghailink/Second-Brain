import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_sla_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,0,tzinfo=CST)
def entry(proof,i,**kw):
    e={"sla_id":f"sla-{proof}-{i}","proof_ref":proof,"rpo_target_hours":24,"rto_target_hours":4,
       "observed_rpo_hours":12,"observed_rto_hours":2,"window_days":30,"declared_breach":False,
       "measured_at":"2026-12-24T20:00:00+08:00","status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"sla_version":1,"kind":m.KIND,"register_id":"sla-2026-12-24","checked_at":"2026-12-24T22:00:00+08:00",
       "compiled_by":"liudi-seat","verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_breaches":0,"declared_missing_proofs":[],
       "declared_attention":0,"declared_stale":0,"public_claim":False,"sla_hash":"","price":None}
    r.update(kw); r["sla_hash"]=m._hash(r); return r
def fix(r):
    r["sla_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_ok(self): self.assertTrue(self.v(reg())["valid"])
    def test_public_claim_ok(self): self.assertTrue(self.v(reg(public_claim=True))["valid"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_breach_named(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,observed_rpo_hours=30,declared_breach=True)
        r=reg(es); r["declared_breaches"]=1; fix(r); o=self.v(r)
        self.assertFalse(o["valid"]); self.assertEqual(o["breach_ids"],["sla-sync-0"])
    def test_breach_hidden(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,observed_rto_hours=9,declared_breach=False)
        o=self.v(reg(es)); self.assertTrue(any("declared_breach_mismatch" in e for e in o["errors"]))
    def test_breach_invented(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,declared_breach=True)
        o=self.v(reg(es)); self.assertTrue(any("declared_breach_mismatch" in e for e in o["errors"]))
    def test_equal_target_not_breach(self):
        es=[entry(p,i,observed_rpo_hours=24,observed_rto_hours=4) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_bad_targets(self):
        for kw in ({"rpo_target_hours":0},{"rpo_target_hours":721},{"rto_target_hours":169},{"observed_rpo_hours":-1},{"window_days":True},{"window_days":91}):
            es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,**kw)
            self.assertFalse(self.v(reg(es))["valid"],kw)
    def test_duplicate_id(self):
        es=[entry(p,0) for p in m.PROOFS]; es[1]["sla_id"]=es[0]["sla_id"]
        self.assertFalse(self.v(reg(es))["valid"])
    def test_draft_attention(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es.append(entry("sync",9,status="draft",note="待核"))
        r=reg(es); r["declared_attention"]=1; fix(r); o=self.v(r)
        self.assertFalse(o["valid"]); self.assertEqual(o["attention_ids"],["sla-sync-9"])
    def test_draft_no_note(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es.append(entry("sync",9,status="invalid"))
        r=reg(es); r["declared_attention"]=1; fix(r); self.assertFalse(self.v(r)["valid"])
    def test_sealed_note(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,note="x")
        self.assertFalse(self.v(reg(es))["valid"])
    def test_stale_entry(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,measured_at="2026-12-10T20:00:00+08:00")
        r=reg(es); r["declared_stale"]=1; fix(r); o=self.v(r)
        self.assertFalse(o["valid"]); self.assertEqual(o["stale_ids"],["sla-sync-0"])
    def test_synthetic(self): self.assertFalse(self.v(reg(synthetic=True))["valid"])
    def test_price(self): self.assertFalse(self.v(reg(price=1))["valid"])
    def test_credential(self):
        r=reg(); r["entries"][0]["api_token"]="x"; fix(r); o=self.v(r)
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        self.assertTrue(any("sla_hash_mismatch" in e for e in self.v(r)["errors"]))
    def test_declared_mismatch(self):
        r=reg(); r["declared_breaches"]=3; fix(r); self.assertFalse(self.v(r)["valid"])
    def test_empty(self):
        r=reg([]); r["declared_missing_proofs"]=list(m.PROOFS); fix(r); o=self.v(r)
        self.assertFalse(o["valid"]); self.assertIn("no_sla_register",o["warnings"])
    def test_counts_flags(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,counts_toward_proof=True)
        self.assertFalse(self.v(reg(es))["valid"])
    def test_never_flips(self):
        o=self.v(reg()); self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"])
        self.assertEqual(o["true_number"],"0/4"); self.assertIsNone(o["price"])
if __name__=="__main__": unittest.main()
