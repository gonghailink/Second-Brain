import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_drills_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def entry(proof,n,status="passed"):
    return {"drill_id":f"drill-{proof}-{n}","package_id":"pkg-main-01","proof_ref":proof,
      "scenario":"restore drill scenario","run_by":"liudi-seat",
      "started_at":"2026-12-24T20:00:00+08:00","finished_at":"2026-12-24T20:30:00+08:00",
      "status":status,"evidence_hash":(f"{n:064x}" if status=="passed" else None),
      "findings":"drill findings recorded","destructive":False,"decrypts_real":False}
def reg(entries=None):
    entries=entries if entries is not None else [entry(p,i+1) for i,p in enumerate(m.PROOFS)]
    passed={e["proof_ref"] for e in entries if e["status"]=="passed"}
    r={"drills_version":1,"kind":m.KIND,"register_id":"drills-2026-12-24",
      "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
      "synthetic":False,"entries":entries,"declared_total":len(entries),
      "declared_passed":sum(e["status"]=="passed" for e in entries),
      "declared_failed":sum(e["status"]=="failed" for e in entries),
      "declared_aborted":sum(e["status"]=="aborted" for e in entries),
      "declared_missing_proofs":len(set(m.PROOFS)-passed) if entries else 4,
      "public_claim":False,"drills_hash":"","price":None}
    r["drills_hash"]=m.drills_hash(entries); return r
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[])); self.assertFalse(d["restorable"])
    def test_missing_proof(self):
        e,w,d=self.chk(reg([entry("sync",1)])); self.assertIn("missing_proofs",str(w))
    def test_failed_no_evidence(self):
        r=reg([entry(p,i+1) for i,p in enumerate(m.PROOFS)]+[entry("sync",9,"failed")])
        e,w,d=self.chk(r); self.assertEqual(e,[])
    def test_failed_with_evidence_rejected(self):
        en=entry("sync",9,"failed"); en["evidence_hash"]="a"*64
        e,w,d=self.chk(reg([en])); self.assertTrue(any("nonpassed" in x for x in e))
    def test_passed_needs_hash(self):
        en=entry("sync",1); en["evidence_hash"]=None
        e,w,d=self.chk(reg([en])); self.assertTrue(any("evidence_hash_required" in x for x in e))
    def test_duplicate_hash(self):
        a,b=entry("sync",1),entry("decrypt",2); b["evidence_hash"]=a["evidence_hash"]
        e,w,d=self.chk(reg([a,b])); self.assertTrue(any("duplicate" in x for x in e))
    def test_destructive_rejected(self):
        en=entry("sync",1); en["destructive"]=True
        e,w,d=self.chk(reg([en])); self.assertTrue(any("destructive" in x for x in e))
    def test_decrypts_real_rejected(self):
        en=entry("sync",1); en["decrypts_real"]=True
        e,w,d=self.chk(reg([en])); self.assertTrue(any("decrypts_real" in x for x in e))
    def test_time_order(self):
        en=entry("sync",1); en["finished_at"]=en["started_at"]
        e,w,d=self.chk(reg([en])); self.assertTrue(any("finished_not_after" in x for x in e))
    def test_stale_drill(self):
        en=entry("sync",1); en["started_at"]="2026-08-01T20:00:00+08:00"; en["finished_at"]="2026-08-01T20:30:00+08:00"
        e,w,d=self.chk(reg([en])); self.assertIn("stale_drills",str(w))
    def test_declared_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=self.chk(r); self.assertTrue(any("not_int" in x for x in e))
    def test_hash_mismatch(self):
        r=reg(); r["entries"][0]["findings"]="tampered findings"
        e,w,d=self.chk(r); self.assertTrue(any("drills_hash" in x for x in e))
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["api_key"]="x"; r["drills_hash"]=m.drills_hash(r["entries"])
        e,w,d=self.chk(r); self.assertTrue(any("credential" in x for x in e))
    def test_empty(self):
        e,w,d=self.chk(reg([])); self.assertIn("no_drills_register",w); self.assertEqual(d["true_number"],"0/4")
    def test_price(self):
        r=reg(); r["price"]=1
        e,w,d=self.chk(r); self.assertTrue(any("price" in x for x in e))
    def test_public_claim_blocked_missing(self):
        r=reg([entry("sync",1)]); r["public_claim"]=True
        e,w,d=self.chk(r); self.assertTrue(any("public_claim" in x for x in e))
if __name__=="__main__": unittest.main()
