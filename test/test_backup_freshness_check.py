import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_freshness_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,0,30,tzinfo=CST)
# checked 2026-12-25T00:00+08:00; sealed 20:00 前一日 => age 4.0h, max 24 => fresh
def entry(proof,i,**kw):
    e={"freshness_id":f"fresh-{proof}-{i}","proof_ref":proof,
       "sealed_at":"2026-12-24T20:00:00+08:00","max_age_hours":24,
       "declared_age_hours":4.0,"declared_fresh":True,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"freshness_version":1,"kind":m.KIND,"register_id":"fresh-2026-12-25",
       "checked_at":"2026-12-25T00:00:00+08:00",
       "compiled_by":"liudi-seat","verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_stale":0,"declared_attention":0,"public_claim":False,"freshness_hash":"","price":None}
    r.update(kw); r["freshness_hash"]=m._hash(r); return r
def fix(r):
    r["freshness_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_ok(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"])
    def test_public_claim_ok(self): self.assertTrue(self.v(reg(public_claim=True))["valid"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_stale_named_and_not_covered(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        # sealed 2026-12-23T00:00 => age 48h > max 24, honestly declared not fresh
        es[0]=entry("sync",0,sealed_at="2026-12-23T00:00:00+08:00",declared_age_hours=48.0,declared_fresh=False)
        r=reg(es); r["declared_stale"]=1; r["declared_missing_proofs"]=["sync"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["stale_ids"],["fresh-sync-0"])
        self.assertEqual(o["missing_proofs"],["sync"])
    def test_stale_hidden(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,sealed_at="2026-12-23T00:00:00+08:00",declared_age_hours=48.0,declared_fresh=True)
        o=self.v(reg(es)); self.assertTrue(any("declared_fresh_mismatch" in e for e in o["errors"]))
    def test_age_lie(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,declared_age_hours=1.0)
        o=self.v(reg(es)); self.assertTrue(any("declared_age_hours_mismatch" in e for e in o["errors"]))
    def test_equal_max_is_fresh(self):
        es=[entry(p,i,sealed_at="2026-12-24T00:00:00+08:00",declared_age_hours=24.0) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_bad_max_age(self):
        for kw in ({"max_age_hours":0},{"max_age_hours":721},{"max_age_hours":True},{"max_age_hours":"24"}):
            es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,**kw)
            self.assertFalse(self.v(reg(es))["valid"],kw)
    def test_duplicate_id(self):
        es=[entry(p,0) for p in m.PROOFS]; es[1]["freshness_id"]=es[0]["freshness_id"]
        self.assertFalse(self.v(reg(es))["valid"])
    def test_draft_attention_not_covered(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,status="draft",note="待核")
        r=reg(es); r["declared_attention"]=1; r["declared_missing_proofs"]=["sync"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["attention_ids"],["fresh-sync-0"])
    def test_draft_no_note(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es.append(entry("sync",9,status="invalid"))
        r=reg(es); r["declared_attention"]=1; fix(r); self.assertFalse(self.v(r)["valid"])
    def test_sealed_note(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,note="x")
        self.assertFalse(self.v(reg(es))["valid"])
    def test_sealed_after_checked(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,sealed_at="2026-12-25T01:00:00+08:00")
        o=self.v(reg(es)); self.assertTrue(any("sealed_after_checked" in e for e in o["errors"]))
    def test_naive_sealed_at(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,sealed_at="2026-12-24T20:00:00")
        self.assertFalse(self.v(reg(es))["valid"])
    def test_synthetic(self): self.assertFalse(self.v(reg(synthetic=True))["valid"])
    def test_price(self): self.assertFalse(self.v(reg(price=1))["valid"])
    def test_empty(self):
        r=reg([]); r["declared_missing_proofs"]=list(m.PROOFS); fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_freshness_register",o["warnings"])
    def test_credential_rejected_not_echoed(self):
        r=reg(); r["entries"][0]["api_key"]="should-not-echo"; fix(r)
        o=self.v(r); self.assertFalse(o["valid"])
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("should-not-echo",str(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        o=self.v(r); self.assertTrue(any("freshness_hash_mismatch" in e for e in o["errors"]))
    def test_counts_toward_proof(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,counts_toward_proof=True)
        self.assertFalse(self.v(reg(es))["valid"])
    def test_compiler_equals_verifier(self):
        self.assertFalse(self.v(reg(verified_by="liudi-seat"))["valid"])
    def test_declared_counts_mismatch(self):
        r=reg(); r["declared_stale"]=3; fix(r); self.assertFalse(self.v(r)["valid"])
if __name__=="__main__": unittest.main()
