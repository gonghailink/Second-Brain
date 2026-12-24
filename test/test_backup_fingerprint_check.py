import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_fingerprint_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,matched=100,mismatched=0,missing=0,status="sealed",note=None,age_h=2):
    total=matched+mismatched+missing
    return {"fingerprint_id":f"fingerprint-{proof}-{i}","proof_ref":proof,"archive_hash":h(f"arch{proof}{i}"),"entry_fingerprint_hash":h(f"fp{proof}{i}"),"object_count":total,"matched_count":matched,"mismatched_count":mismatched,"missing_count":missing,"declared_matched_pct":matched*100/total if total else 0,"declared_mismatched_pct":mismatched*100/total if total else 0,"declared_missing_pct":missing*100/total if total else 0,"measured_at":(NOW-timedelta(hours=age_h)).isoformat(),"declared_age_hours":age_h,"status":status,"note":note,"counts_toward_proof":False,"deletion_executed":False}
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"fingerprint_version":1,"kind":m.KIND,"register_id":"fingerprint-2026-12-25","checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"liudi-seat","synthetic":False,"min_matched_pct":95,"max_age_hours":720,"entries":entries,"declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,"public_claim":True,"price":None}
    r.update(kw); r["fingerprint_hash"]=m._hash(r); return r
def fix(r):
    r["fingerprint_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertFalse(o["restorable"]); self.assertEqual(o["true_number"],"0/4")
    def test_empty(self):
        o=self.v(reg([])); self.assertFalse(o["valid"]); self.assertIn("no_fingerprint_register",o["warnings"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_objects_rejected(self):
        e=entry("sync",0,0,0,0); o=self.v(reg([e]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]))
        self.assertTrue(any("object_count_must_be_positive" in x for x in o["errors"]))
    def test_unaccounted(self):
        e=entry("sync",0); e["object_count"]=99; o=self.v(reg([e]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]))
        self.assertTrue(any("objects_not_accounted" in x for x in o["errors"]))
    def test_pct_mismatch(self):
        e=entry("sync",0); e["declared_matched_pct"]=50; o=self.v(reg([e]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]))
        self.assertTrue(any("declared_matched_pct_mismatch" in x for x in o["errors"]))
    def test_mismatch_zero_tolerance_unready(self):
        es=[entry("sync",0,99,1,0)]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]
        r=reg(es); r["declared_missing_proofs"]=["sync"]; r["declared_unready"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["unready_ids"],["fingerprint-sync-0"])
    def test_missing_zero_tolerance(self):
        es=[entry("sync",0,99,0,1)]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]
        r=reg(es); r["declared_missing_proofs"]=["sync"]; r["declared_unready"]=1; r["public_claim"]=False; fix(r)
        self.assertFalse(self.v(r)["valid"])
    def test_bool_rejected(self):
        e=entry("sync",0); e["matched_count"]=True; o=self.v(reg([e]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]))
        self.assertTrue(any("bad_matched_count" in x for x in o["errors"]))
    def test_duplicate_hash(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[1]["archive_hash"]=es[0]["archive_hash"]
        self.assertTrue(any("duplicate_archive_hash" in x for x in self.v(reg(es))["errors"]))
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["fingerprint_key"]="x"; fix(r)
        self.assertTrue(any("credential_fields" in x for x in self.v(r)["errors"]))
    def test_synthetic_and_price(self):
        self.assertFalse(self.v(reg(synthetic=True))["valid"]); self.assertFalse(self.v(reg(price=1))["valid"])
    def test_draft_attention(self):
        es=[entry("sync",0,status="draft",note="待验")]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]
        r=reg(es); r["declared_missing_proofs"]=["sync"]; r["declared_attention"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["attention_ids"],["fingerprint-sync-0"])
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        self.assertTrue(any("fingerprint_hash_mismatch" in x for x in self.v(r)["errors"]))
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess"): self.assertNotIn(bad,src)
    def test_main_no_arg(self): self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
