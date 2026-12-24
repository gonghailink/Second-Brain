import unittest
from datetime import datetime, timedelta, timezone
import backup_timestamps_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,0,30,tzinfo=CST)
# sealed 20:00, recorded 20:05 => skew 300s, max 3600 => within
def entry(proof,i,**kw):
    e={"timestamp_id":f"tstamp-{proof}-{i}","proof_ref":proof,
       "sealed_at":"2026-12-24T20:00:00+08:00","recorded_at":"2026-12-24T20:05:00+08:00",
       "max_skew_seconds":3600,"declared_skew_seconds":300,"declared_within_skew":True,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"timestamps_version":1,"kind":m.KIND,"register_id":"tstamp-2026-12-25",
       "checked_at":"2026-12-25T00:00:00+08:00",
       "compiled_by":"liudi-seat","verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_skew_exceeded":0,"declared_attention":0,"public_claim":False,"timestamps_hash":"","price":None}
    r.update(kw); r["timestamps_hash"]=m._hash(r); return r
def fix(r):
    r["timestamps_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_ok(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"])
    def test_public_claim_ok(self): self.assertTrue(self.v(reg(public_claim=True))["valid"])
    def test_missing_proof(self):
        r=reg([entry("sync",0)]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["missing_proofs"],["decrypt","keep2","version"])
    def test_skew_exceeded_named_not_covered(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,recorded_at="2026-12-24T22:00:00+08:00",declared_skew_seconds=7200,declared_within_skew=False)
        r=reg(es); r["declared_skew_exceeded"]=1; r["declared_missing_proofs"]=["sync"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["skew_exceeded_ids"],["tstamp-sync-0"])
        self.assertEqual(o["missing_proofs"],["sync"])
    def test_skew_hidden(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,recorded_at="2026-12-24T22:00:00+08:00",declared_skew_seconds=7200,declared_within_skew=True)
        o=self.v(reg(es)); self.assertTrue(any("declared_within_skew_mismatch" in e for e in o["errors"]))
    def test_skew_lie(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,declared_skew_seconds=10)
        o=self.v(reg(es)); self.assertTrue(any("declared_skew_seconds_mismatch" in e for e in o["errors"]))
    def test_equal_max_within(self):
        es=[entry(p,i,recorded_at="2026-12-24T21:00:00+08:00",declared_skew_seconds=3600) for i,p in enumerate(m.PROOFS)]
        self.assertTrue(self.v(reg(es))["valid"])
    def test_bad_max_skew(self):
        for kw in ({"max_skew_seconds":-1},{"max_skew_seconds":86401},{"max_skew_seconds":True},{"max_skew_seconds":"3600"}):
            es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,**kw)
            self.assertFalse(self.v(reg(es))["valid"],kw)
    def test_duplicate_id(self):
        es=[entry(p,0) for p in m.PROOFS]; es[1]["timestamp_id"]=es[0]["timestamp_id"]
        self.assertFalse(self.v(reg(es))["valid"])
    def test_draft_attention_not_covered(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,status="draft",note="待核")
        r=reg(es); r["declared_attention"]=1; r["declared_missing_proofs"]=["sync"]; fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertEqual(o["attention_ids"],["tstamp-sync-0"])
    def test_draft_no_note(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es.append(entry("sync",9,status="invalid",sealed_at="2026-12-24T21:00:00+08:00",recorded_at="2026-12-24T21:05:00+08:00"))
        r=reg(es); r["declared_attention"]=1; fix(r); self.assertFalse(self.v(r)["valid"])
    def test_sealed_note(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,note="x")
        self.assertFalse(self.v(reg(es))["valid"])
    def test_sealed_after_recorded(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,sealed_at="2026-12-24T20:10:00+08:00")
        o=self.v(reg(es)); self.assertTrue(any("sealed_after_recorded" in e for e in o["errors"]))
    def test_recorded_after_checked(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es[0]=entry("sync",0,recorded_at="2026-12-25T01:00:00+08:00",declared_skew_seconds=18000,declared_within_skew=False)
        o=self.v(reg(es)); self.assertTrue(any("recorded_after_checked" in e for e in o["errors"]))
    def test_not_monotonic(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]
        es.append(entry("sync",9,sealed_at="2026-12-24T19:00:00+08:00",recorded_at="2026-12-24T19:05:00+08:00"))
        o=self.v(reg(es)); self.assertTrue(any("not_monotonic" in e for e in o["errors"]))
    def test_naive_timestamps(self):
        for kw in ({"sealed_at":"2026-12-24T20:00:00"},{"recorded_at":"2026-12-24T20:05:00"}):
            es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,**kw)
            self.assertFalse(self.v(reg(es))["valid"],kw)
    def test_synthetic(self): self.assertFalse(self.v(reg(synthetic=True))["valid"])
    def test_price(self): self.assertFalse(self.v(reg(price=1))["valid"])
    def test_empty(self):
        r=reg([]); r["declared_missing_proofs"]=list(m.PROOFS); fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_timestamps_register",o["warnings"])
    def test_credential_rejected_not_echoed(self):
        r=reg(); r["entries"][0]["api_key"]="should-not-echo"; fix(r)
        o=self.v(r); self.assertFalse(o["valid"])
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("should-not-echo",str(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        o=self.v(r); self.assertTrue(any("timestamps_hash_mismatch" in e for e in o["errors"]))
    def test_counts_toward_proof(self):
        es=[entry(p,i) for i,p in enumerate(m.PROOFS)]; es[0]=entry("sync",0,counts_toward_proof=True)
        self.assertFalse(self.v(reg(es))["valid"])
    def test_compiler_equals_verifier(self):
        self.assertFalse(self.v(reg(verified_by="liudi-seat"))["valid"])
    def test_declared_counts_mismatch(self):
        r=reg(); r["declared_skew_exceeded"]=3; fix(r); self.assertFalse(self.v(r)["valid"])
if __name__=="__main__": unittest.main()
