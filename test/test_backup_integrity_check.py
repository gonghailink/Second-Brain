import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_integrity_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,n,result="match"):
    exp=h(f"{proof}-expected-{n}")
    obs=exp if result=="match" else (h(f"{proof}-other-{n}") if result=="mismatch" else None)
    return {"check_id":f"integrity-{proof}{n}","proof_ref":proof,"package_hash":h(f"pkg-{proof}-{n}"),
            "expected_hash":exp,"observed_hash":obs,"algorithm":"sha256","result":result,
            "verified_at":None if result=="unchecked" else "2026-12-24T22:00:00+08:00",
            "note":"待复算" if result!="match" else None}
def reg(entries=None):
    entries=entries if entries is not None else [entry(p,1) for p in m.PROOFS]
    counts={r:sum(1 for e in entries if e["result"]==r) for r in m.RESULTS}
    return {"integrity_version":1,"kind":m.KIND,"register_id":"integrity-2026-12-24",
            "checked_at":"2026-12-24T22:30:00+08:00","compiled_by":"deeprhys-chair",
            "verified_by":"sentinel","synthetic":False,"entries":entries,
            "declared_total":len(entries),"declared_match":counts["match"],
            "declared_mismatch":counts["mismatch"],"declared_unchecked":counts["unchecked"],
            "public_claim":False,"integrity_hash":m.integrity_hash(entries),"price":None}
class T(unittest.TestCase):
    def chk(self,r): return m.check_register(r,now=NOW)
    def test_ok(self):
        e,w,d=self.chk(reg()); self.assertEqual((e,w),([],[])); self.assertEqual(d["true_number"],"0/4")
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertIsNone(d["price"])
    def test_empty(self):
        e,w,d=self.chk(reg([])); self.assertIn("no_integrity_register",w)
    def test_missing_proof(self):
        e,w,d=self.chk(reg([entry("sync",1)])); self.assertTrue(any("missing_proofs" in x for x in w))
    def test_mismatch_named(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]=entry("sync",1,"mismatch")
        e,w,d=self.chk(reg(es)); self.assertTrue(any("integrity_not_match" in x for x in w)); self.assertEqual(d["mismatch"],1)
    def test_result_lie(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["observed_hash"]=h("x")
        r=reg(es); e,w,d=self.chk(r); self.assertTrue(any("result_mismatch_derived" in x for x in e))
    def test_unchecked(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,"unchecked")
        e,w,d=self.chk(reg(es)); self.assertEqual(d["unchecked"],1); self.assertTrue(w)
    def test_unchecked_with_verified_at(self):
        es=[entry(p,1) for p in m.PROOFS]; es[1]=entry("decrypt",1,"unchecked"); es[1]["verified_at"]="2026-12-24T22:00:00+08:00"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("unchecked_must_not" in x for x in e))
    def test_dup_package(self):
        es=[entry(p,1) for p in m.PROOFS]+[entry("sync",1)]; es[-1]["check_id"]="integrity-sync9"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("duplicate_package" in x for x in e))
    def test_bad_hash(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["expected_hash"]="XYZ"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("expected_hash_invalid" in x for x in e))
    def test_algorithm(self):
        es=[entry(p,1) for p in m.PROOFS]; es[0]["algorithm"]="md5"
        e,w,d=self.chk(reg(es)); self.assertTrue(any("algorithm_invalid" in x for x in e))
    def test_counts_bool(self):
        r=reg(); r["declared_match"]=True; e,w,d=self.chk(r); self.assertIn("declared_match_not_int",e)
    def test_hash_tamper(self):
        r=reg(); r["entries"][0]["note"]="改"; e,w,d=self.chk(r); self.assertIn("integrity_hash_mismatch",e)
    def test_credential_rejected(self):
        r=reg(); r["entries"][0]["api_key"]="x"; e,w,d=self.chk(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
    def test_synthetic_price(self):
        r=reg(); r["synthetic"]=True; r["price"]=1; e,w,d=self.chk(r)
        self.assertIn("synthetic_never_counts",e); self.assertIn("price_must_be_null",e)
    def test_public_claim_blocked(self):
        r=reg([entry("sync",1)]); r["public_claim"]=True; e,w,d=self.chk(r); self.assertIn("public_claim_not_allowed",e)
    def test_stale(self):
        r=reg(); r["checked_at"]="2026-12-20T22:30:00+08:00"; e,w,d=self.chk(r); self.assertIn("stale_integrity_register",w)
    def test_compiler_equals_verifier(self):
        r=reg(); r["verified_by"]="deeprhys-chair"; e,w,d=self.chk(r); self.assertIn("compiler_equals_verifier",e)
    def test_main_no_arg(self): self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
