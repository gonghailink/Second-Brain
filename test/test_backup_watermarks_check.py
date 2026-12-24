import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_watermarks_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,0,tzinfo=CST)
def entry(wid,proof,covered_h=1,seq=100,lag=24):
    cov=NOW-timedelta(hours=covered_h); rec=cov+timedelta(minutes=5)
    return {"watermark_id":wid,"proof_ref":proof,"covered_until":cov.isoformat(),"source_seq":seq,
            "recorded_at":rec.isoformat(),"max_lag_hours":lag,"counts_toward_proof":False,"deletion_executed":False}
def reg(entries=None):
    entries=entries if entries is not None else [entry(f"wm-{p}-1",p) for p in m.PROOFS]
    r={"watermark_version":1,"kind":m.KIND,"register_id":"watermark-2026-12-24","checked_at":NOW.isoformat(),
       "compiled_by":"liudi-seat","verified_by":"deeprhys-chair","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_stale":0,"declared_missing_proofs":[],
       "declared_latest_ids":{p:f"wm-{p}-1" for p in m.PROOFS},"public_claim":True,"price":None}
    r["watermark_hash"]=m._hash(r); return r
def rehash(r): r["watermark_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg([]); r["declared_latest_ids"]={}; r["declared_missing_proofs"]=list(m.PROOFS); r["public_claim"]=False; rehash(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_watermark_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(f"wm-{p}-1",p) for p in m.PROOFS[:3]]; r=reg(es)
        r["declared_missing_proofs"]=["version"]; r["declared_latest_ids"]={p:f"wm-{p}-1" for p in m.PROOFS[:3]}; r["public_claim"]=False; rehash(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_stale_latest(self):
        es=[entry(f"wm-{p}-1",p,covered_h=30,lag=24) if p=="sync" else entry(f"wm-{p}-1",p) for p in m.PROOFS]
        r=reg(es); r["declared_stale"]=1; r["public_claim"]=False; rehash(r)
        o=self.v(r); self.assertEqual(o["stale_proofs"],["sync"])
    def test_covered_regression(self):
        es=[entry("wm-sync-1","sync",covered_h=1,seq=100),entry("wm-sync-2","sync",covered_h=5,seq=90)]
        es+=[entry(f"wm-{p}-1",p) for p in m.PROOFS[1:]]
        r=reg(es); r["declared_latest_ids"]["sync"]="wm-sync-2"; r["public_claim"]=False; rehash(r)
        o=self.v(r); self.assertTrue(any("regression" in e for e in o["errors"]),o)
    def test_seq_bool_rejected(self):
        r=reg(); r["entries"][0]["source_seq"]=True; rehash(r)
        self.assertTrue(any("bad_source_seq" in e for e in self.v(r)["errors"]))
    def test_covered_after_recorded(self):
        r=reg(); e=r["entries"][0]; e["covered_until"]=(NOW+timedelta(hours=1)).isoformat(); rehash(r)
        self.assertTrue(any("covered_after_recorded" in x for x in self.v(r)["errors"]))
    def test_duplicate_id(self):
        r=reg(); r["entries"][1]["watermark_id"]=r["entries"][0]["watermark_id"]; rehash(r)
        self.assertTrue(any("duplicate_watermark_id" in e for e in self.v(r)["errors"]))
    def test_duplicate_triple(self):
        es=[entry("wm-sync-1","sync"),entry("wm-sync-2","sync")]+[entry(f"wm-{p}-1",p) for p in m.PROOFS[1:]]
        r=reg(es); r["declared_latest_ids"]["sync"]="wm-sync-2"; rehash(r)
        self.assertTrue(any("duplicate_watermark" in e for e in self.v(r)["errors"]))
    def test_declared_mismatch(self):
        r=reg(); r["declared_total"]=99; rehash(r)
        self.assertIn("declared_total_mismatch",self.v(r)["errors"])
    def test_latest_ids_mismatch(self):
        r=reg(); r["declared_latest_ids"]["sync"]="wm-nope"; rehash(r)
        self.assertIn("declared_latest_ids_mismatch",self.v(r)["errors"])
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=4; r["entries"][0]["source_seq"]=999
        self.assertIn("watermark_hash_mismatch",self.v(r)["errors"])
    def test_synthetic(self):
        r=reg(); r["synthetic"]=True; rehash(r); self.assertIn("synthetic_not_counted",self.v(r)["errors"])
    def test_price(self):
        r=reg(); r["price"]=1; rehash(r); self.assertIn("price_must_be_null",self.v(r)["errors"])
    def test_credential_field(self):
        r=reg(); r["entries"][0]["api_token"]="x"; rehash(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"])); self.assertNotIn('"x"',json.dumps(o))
    def test_counts_toward_proof(self):
        r=reg(); r["entries"][0]["counts_toward_proof"]=True; rehash(r)
        self.assertTrue(any("counts_toward_proof" in e for e in self.v(r)["errors"]))
    def test_lag_bounds(self):
        r=reg(); r["entries"][0]["max_lag_hours"]=999; rehash(r)
        self.assertTrue(any("bad_max_lag_hours" in e for e in self.v(r)["errors"]))
    def test_compiler_equals_verifier(self):
        r=reg(); r["verified_by"]=r["compiled_by"]; rehash(r)
        self.assertIn("compiler_equals_verifier",self.v(r)["errors"])
    def test_public_claim_blocked_when_stale(self):
        es=[entry(f"wm-{p}-1",p,covered_h=30) if p=="sync" else entry(f"wm-{p}-1",p) for p in m.PROOFS]
        r=reg(es); r["declared_stale"]=1; rehash(r)
        self.assertIn("public_claim_not_allowed",self.v(r)["errors"])
    def test_forward_progress_ok(self):
        es=[entry("wm-sync-1","sync",covered_h=5,seq=90),entry("wm-sync-2","sync",covered_h=1,seq=100)]
        es+=[entry(f"wm-{p}-1",p) for p in m.PROOFS[1:]]
        r=reg(es); r["declared_latest_ids"]["sync"]="wm-sync-2"; rehash(r)
        o=self.v(r); self.assertTrue(o["valid"],o)
if __name__=="__main__": unittest.main()
