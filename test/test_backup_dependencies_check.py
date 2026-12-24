import unittest
from datetime import datetime, timedelta, timezone
import backup_dependencies_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,22,0,tzinfo=CST)
PROOFS=["sync","decrypt","keep2","version"]
def entry(n,proof=None,status="available",critical=True,fallback="second storage bucket"):
    e={"dependency_id":f"dep-item-{n}","proof_ref":proof or PROOFS[n-1],
      "dependency":"object storage service","kind":"storage","owner_seat":"liudi-seat",
      "critical":critical,"fallback":fallback,"status":status,
      "note":None,"checked_at":"2026-12-24T20:30:00+08:00",
      "evidence_hash":f"{n:064x}"}
    if status in ("degraded","unavailable"): e["note"]="service returning errors"
    if status=="unknown": e["checked_at"]=None; e["evidence_hash"]=None
    return e
def reg(entries=None):
    entries=entries if entries is not None else [entry(i+1) for i in range(4)]
    covered={e["proof_ref"] for e in entries if e["proof_ref"] in PROOFS}
    r={"dependencies_version":1,"kind":m.KIND,"register_id":"dependencies-2026-12-24",
      "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
      "synthetic":False,"entries":entries,"declared_total":len(entries),
      "declared_available":sum(e["status"]=="available" for e in entries),
      "declared_degraded":sum(e["status"]=="degraded" for e in entries),
      "declared_unavailable":sum(e["status"]=="unavailable" for e in entries),
      "declared_unknown":sum(e["status"]=="unknown" for e in entries),
      "declared_missing_proofs":len(set(PROOFS)-covered) if entries else 4,
      "declared_critical_without_fallback":sum(
          e["critical"] is True and not (isinstance(e["fallback"],str) and len(e["fallback"].strip())>=4)
          for e in entries),
      "public_claim":False,"dependencies_hash":"","price":None}
    r["dependencies_hash"]=m.dependencies_hash(entries); return r
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok_four_proofs_available(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[]))
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"])
        self.assertEqual(d["missing_proofs"],[])
    def test_missing_proof_named(self):
        e,w,d=self.chk(reg([entry(1),entry(2)]))
        self.assertIn("missing_proofs",str(w)); self.assertEqual(d["missing_proofs"],["keep2","version"])
    def test_critical_without_fallback_rejected(self):
        es=[entry(i+1) for i in range(4)]; es[0]=entry(1,fallback=None)
        e,w,d=self.chk(reg(es))
        self.assertTrue(any("critical_without_fallback" in x for x in e))
        self.assertEqual(d["critical_without_fallback"],["dep-item-1"])
    def test_noncritical_without_fallback_ok(self):
        es=[entry(i+1) for i in range(4)]; es[0]=entry(1,critical=False,fallback=None)
        e,w,d=self.chk(reg(es)); self.assertEqual((e,w),([],[]))
    def test_degraded_named_needs_note(self):
        es=[entry(i+1) for i in range(4)]; es[1]=entry(2,status="degraded"); es[1]["note"]=None
        e,w,d=self.chk(reg(es))
        self.assertIn("degraded_dependencies",str(w))
        self.assertTrue(any("note_required" in x for x in e))
    def test_unavailable_named(self):
        es=[entry(i+1) for i in range(4)]; es[2]=entry(3,status="unavailable")
        e,w,d=self.chk(reg(es)); self.assertEqual(e,[])
        self.assertIn("unavailable_dependencies",str(w))
    def test_unknown_named_no_evidence(self):
        es=[entry(i+1) for i in range(4)]; es[3]=entry(4,status="unknown")
        es[3]["evidence_hash"]="a"*64
        e,w,d=self.chk(reg(es)); self.assertIn("unknown_dependencies",str(w))
        self.assertTrue(any("unknown_must_not_have_evidence" in x for x in e))
    def test_available_needs_hash(self):
        es=[entry(i+1) for i in range(4)]; es[0]["evidence_hash"]=None
        e,w,d=self.chk(reg(es)); self.assertTrue(any("evidence_hash_required" in x for x in e))
    def test_duplicate_id_and_hash(self):
        e,w,d=self.chk(reg([entry(1),entry(1)]))
        self.assertTrue(any("duplicate" in x for x in e))
    def test_bad_proof_kind_owner(self):
        es=[entry(i+1) for i in range(4)]
        es[0]["proof_ref"]="nope"; es[0]["kind"]="magic"; es[0]["owner_seat"]="nobody"
        e,w,d=self.chk(reg(es))
        self.assertTrue(any("proof_ref" in x for x in e))
        self.assertTrue(any("kind_invalid" in x for x in e))
        self.assertTrue(any("owner_seat" in x for x in e))
    def test_critical_not_bool(self):
        es=[entry(i+1) for i in range(4)]; es[0]["critical"]="yes"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("critical_not_bool" in x for x in e))
    def test_entry_checked_after_register(self):
        es=[entry(i+1) for i in range(4)]; es[0]["checked_at"]="2026-12-24T21:30:00+08:00"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("entry_checked_after_register" in x for x in e))
    def test_declared_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=self.chk(r); self.assertTrue(any("not_int" in x for x in e))
    def test_hash_mismatch(self):
        r=reg(); r["entries"][0]["dependency"]="tampered dependency"
        e,w,d=self.chk(r); self.assertTrue(any("dependencies_hash" in x for x in e))
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["api_key"]="x"; r["dependencies_hash"]=m.dependencies_hash(r["entries"])
        e,w,d=self.chk(r); self.assertTrue(any("credential" in x for x in e))
        self.assertNotIn('"x"',str(e))
    def test_empty(self):
        e,w,d=self.chk(reg([])); self.assertIn("no_dependencies_register",w)
        self.assertEqual(d["true_number"],"0/4"); self.assertIsNone(d["price"])
        self.assertEqual(d["missing_proofs"],sorted(PROOFS))
    def test_price_and_synthetic(self):
        r=reg(); r["price"]=1; r["synthetic"]=True
        e,w,d=self.chk(r)
        self.assertTrue(any("price" in x for x in e))
        self.assertTrue(any("synthetic" in x for x in e))
    def test_public_claim_blocked_unavailable(self):
        es=[entry(i+1) for i in range(4)]; es[0]=entry(1,status="unavailable")
        r=reg(es); r["public_claim"]=True
        e,w,d=self.chk(r); self.assertTrue(any("public_claim" in x for x in e))
    def test_stale_register(self):
        r=reg(); r["checked_at"]="2026-12-20T21:00:00+08:00"
        e,w,d=self.chk(r); self.assertIn("stale_dependencies_register",w)
if __name__=="__main__": unittest.main()
