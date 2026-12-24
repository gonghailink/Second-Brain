import unittest
from datetime import datetime, timedelta, timezone
import backup_objectives_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,22,0,tzinfo=CST)
PROOFS=["sync","decrypt","keep2","version"]
def entry(n,proof=None,rpo_m=30,rto_m=60):
    e={"objective_id":f"obj-item-{n}","proof_ref":proof or PROOFS[n-1],
      "asset":"brain package asset","owner_seat":"liudi-seat",
      "rpo_target_minutes":60,"rpo_measured_minutes":rpo_m,
      "rto_target_minutes":120,"rto_measured_minutes":rto_m,
      "status":"met","measured_at":"2026-12-24T20:30:00+08:00",
      "evidence_hash":f"{n:064x}"}
    e["status"]=m.derive_status(e)
    if rpo_m is None and rto_m is None:
        e["measured_at"]=None; e["evidence_hash"]=None
    return e
def reg(entries=None):
    entries=entries if entries is not None else [entry(i+1) for i in range(4)]
    covered={e["proof_ref"] for e in entries if e["proof_ref"] in PROOFS}
    r={"objectives_version":1,"kind":m.KIND,"register_id":"objectives-2026-12-24",
      "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
      "synthetic":False,"entries":entries,"declared_total":len(entries),
      "declared_met":sum(m.derive_status(e)=="met" for e in entries),
      "declared_breached":sum(m.derive_status(e)=="breached" for e in entries),
      "declared_unmeasured":sum(m.derive_status(e)=="unmeasured" for e in entries),
      "declared_missing_proofs":len(set(PROOFS)-covered) if entries else 4,
      "public_claim":False,"objectives_hash":"","price":None}
    r["objectives_hash"]=m.objectives_hash(entries); return r
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok_four_proofs_met(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[]))
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"])
        self.assertEqual(d["missing_proofs"],[])
    def test_missing_proof_named(self):
        e,w,d=self.chk(reg([entry(1),entry(2)]))
        self.assertIn("missing_proofs",str(w)); self.assertEqual(d["missing_proofs"],["keep2","version"])
    def test_breached_named(self):
        es=[entry(i+1) for i in range(4)]; es[0]=entry(1,rpo_m=61)
        e,w,d=self.chk(reg(es)); self.assertEqual(e,[])
        self.assertIn("breached_objectives",str(w))
    def test_breached_hidden_as_met_rejected(self):
        es=[entry(i+1) for i in range(4)]; es[0]=entry(1,rto_m=999); es[0]["status"]="met"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("status_mismatch" in x for x in e))
    def test_unmeasured_named(self):
        es=[entry(i+1) for i in range(4)]; es[3]=entry(4,rpo_m=None,rto_m=None)
        e,w,d=self.chk(reg(es)); self.assertEqual(e,[])
        self.assertIn("unmeasured_objectives",str(w))
    def test_unmeasured_as_met_rejected(self):
        es=[entry(i+1) for i in range(4)]; es[3]=entry(4,rpo_m=None,rto_m=10); es[3]["status"]="met"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("status_mismatch" in x for x in e))
    def test_measured_needs_hash(self):
        es=[entry(i+1) for i in range(4)]; es[0]["evidence_hash"]=None
        e,w,d=self.chk(reg(es)); self.assertTrue(any("evidence_hash_required" in x for x in e))
    def test_unmeasured_with_evidence_rejected(self):
        es=[entry(i+1) for i in range(4)]; es[3]=entry(4,rpo_m=None,rto_m=None)
        es[3]["evidence_hash"]="a"*64
        e,w,d=self.chk(reg(es)); self.assertTrue(any("unmeasured_must_not_have_evidence" in x for x in e))
    def test_duplicate_id_and_hash(self):
        a,b=entry(1),entry(1)
        e,w,d=self.chk(reg([a,b])); self.assertTrue(any("duplicate" in x for x in e))
    def test_target_bounds(self):
        es=[entry(i+1) for i in range(4)]; es[0]["rpo_target_minutes"]=0
        es[1]["rto_target_minutes"]=True
        e,w,d=self.chk(reg(es))
        self.assertTrue(any("rpo_target" in x for x in e))
        self.assertTrue(any("rto_target" in x for x in e))
    def test_measured_after_checked(self):
        es=[entry(i+1) for i in range(4)]; es[0]["measured_at"]="2026-12-24T21:30:00+08:00"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("measured_after_checked" in x for x in e))
    def test_bad_proof_owner_asset(self):
        es=[entry(i+1) for i in range(4)]
        es[0]["proof_ref"]="nope"; es[0]["owner_seat"]="nobody"; es[0]["asset"]="x"
        e,w,d=self.chk(reg(es))
        self.assertTrue(any("proof_ref" in x for x in e))
        self.assertTrue(any("owner_seat" in x for x in e))
        self.assertTrue(any("asset" in x for x in e))
    def test_declared_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=self.chk(r); self.assertTrue(any("not_int" in x for x in e))
    def test_hash_mismatch(self):
        r=reg(); r["entries"][0]["asset"]="tampered asset name"
        e,w,d=self.chk(r); self.assertTrue(any("objectives_hash" in x for x in e))
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["api_key"]="x"; r["objectives_hash"]=m.objectives_hash(r["entries"])
        e,w,d=self.chk(r); self.assertTrue(any("credential" in x for x in e))
        self.assertNotIn('"x"',str(e))
    def test_empty(self):
        e,w,d=self.chk(reg([])); self.assertIn("no_objectives_register",w)
        self.assertEqual(d["true_number"],"0/4"); self.assertIsNone(d["price"])
        self.assertEqual(d["missing_proofs"],sorted(PROOFS))
    def test_price_and_synthetic(self):
        r=reg(); r["price"]=1; r["synthetic"]=True
        e,w,d=self.chk(r)
        self.assertTrue(any("price" in x for x in e))
        self.assertTrue(any("synthetic" in x for x in e))
    def test_public_claim_blocked_breached(self):
        es=[entry(i+1) for i in range(4)]; es[0]=entry(1,rpo_m=600)
        r=reg(es); r["public_claim"]=True
        e,w,d=self.chk(r); self.assertTrue(any("public_claim" in x for x in e))
    def test_stale_register(self):
        r=reg(); r["checked_at"]="2026-12-20T21:00:00+08:00"
        e,w,d=self.chk(r); self.assertIn("stale_objectives_register",w)
if __name__=="__main__": unittest.main()
