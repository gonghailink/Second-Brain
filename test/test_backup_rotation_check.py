import unittest
from datetime import datetime, timedelta, timezone
import backup_rotation_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def entry(proof="sync",n=1,**kw):
    e={"slot_id":f"slot-{proof}-{n}","proof_ref":proof,"tier":"daily",
       "package_hash":f"{abs(hash((proof,n)))%16**64:064x}",
       "created_at":"2026-12-24T10:00:00+08:00","status":"protected",
       "expire_reason":None,"deletion_executed":False}
    e.update(kw); return e
def base_entries():
    return [entry(p) for p in ("sync","decrypt","keep2","version")]
def register(entries,**kw):
    r={"rotation_version":1,"kind":"backup-rotation-register","register_id":"rotation-2026-12-24",
       "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
       "synthetic":False,"caps":{"daily":7,"weekly":4,"monthly":3},"entries":entries,
       "declared_total":len(entries),
       "declared_retained":sum(1 for e in entries if e["status"]=="retained"),
       "declared_protected":sum(1 for e in entries if e["status"]=="protected"),
       "declared_expired_candidates":sum(1 for e in entries if e["status"]=="expired_candidate"),
       "public_claim":False,"rotation_hash":m.rotation_hash(entries),"price":None}
    r.update(kw); return r
class RotationTest(unittest.TestCase):
    def check(self,reg): return m.check_register(reg,now=NOW)
    def test_ok_four_proofs_protected(self):
        e,w,d=self.check(register(base_entries())); self.assertEqual(e,[]); self.assertEqual(w,[])
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertEqual(d["true_number"],"0/4")
    def test_empty_warns(self):
        e,w,d=self.check(register([])); self.assertIn("no_rotation_register",w)
    def test_missing_proof_named(self):
        e,w,d=self.check(register(base_entries()[:3]))
        self.assertTrue(any(x.startswith("missing_proofs") for x in w)); self.assertEqual(d["missing_proofs"],["version"])
    def test_newest_must_be_protected(self):
        entries=base_entries(); entries[0]=entry("sync",status="retained")
        e,w,d=self.check(register(entries)); self.assertTrue(any("newest_not_protected:sync" in x for x in e))
    def test_older_expired_candidate_ok(self):
        entries=base_entries()+[entry("sync",2,created_at="2026-12-01T10:00:00+08:00",
            status="expired_candidate",expire_reason="superseded by newer daily")]
        e,w,d=self.check(register(entries)); self.assertEqual(e,[]); self.assertEqual(w,[])
    def test_expired_candidate_needs_reason(self):
        entries=base_entries()+[entry("sync",2,created_at="2026-12-01T10:00:00+08:00",status="expired_candidate")]
        e,w,d=self.check(register(entries)); self.assertTrue(any("expire_reason_required" in x for x in e))
    def test_kept_must_not_have_expire_reason(self):
        entries=base_entries(); entries[1]=entry("decrypt",expire_reason="oops reason")
        e,w,d=self.check(register(entries)); self.assertTrue(any("kept_must_not" in x for x in e))
    def test_deletion_executed_forbidden(self):
        entries=base_entries(); entries[0]=entry("sync",deletion_executed=True)
        e,w,d=self.check(register(entries)); self.assertTrue(any("deletion_executed_forbidden" in x for x in e))
    def test_over_cap_named(self):
        e,w,d=self.check(register(base_entries(),caps={"daily":2,"weekly":4,"monthly":3}))
        self.assertTrue(any(x.startswith("over_cap_tiers") for x in w)); self.assertEqual(d["over_cap_tiers"],["daily"])
    def test_cap_bool_rejected(self):
        e,w,d=self.check(register(base_entries(),caps={"daily":True,"weekly":4,"monthly":3}))
        self.assertTrue(any("cap_invalid:daily" in x for x in e))
    def test_duplicate_slot_and_hash_rejected(self):
        entries=base_entries()+[entry("sync",1,created_at="2026-12-20T10:00:00+08:00",status="retained")]
        e,w,d=self.check(register(entries))
        self.assertTrue(any("slot_id_duplicate" in x for x in e)); self.assertTrue(any("package_hash_duplicate" in x for x in e))
    def test_bad_hash_and_tier_rejected(self):
        entries=base_entries(); entries[0]=entry("sync",package_hash="xyz",tier="hourly")
        e,w,d=self.check(register(entries))
        self.assertTrue(any("package_hash_invalid" in x for x in e)); self.assertTrue(any("tier_invalid" in x for x in e))
    def test_created_after_checked_rejected(self):
        entries=base_entries(); entries[0]=entry("sync",created_at="2026-12-24T21:30:00+08:00")
        e,w,d=self.check(register(entries)); self.assertTrue(any("created_after_checked" in x for x in e))
    def test_declared_bool_and_mismatch_rejected(self):
        e,w,d=self.check(register(base_entries(),declared_total=True,declared_protected=9))
        self.assertTrue(any("declared_total_not_int" in x for x in e)); self.assertTrue(any("declared_protected_mismatch" in x for x in e))
    def test_hash_mismatch_rejected(self):
        e,w,d=self.check(register(base_entries(),rotation_hash="0"*64)); self.assertIn("rotation_hash_mismatch",e)
    def test_credential_rejected_no_echo(self):
        r=register(base_entries()); r["entries"][0]["api_key"]="should-not-echo"
        e,w,d=self.check(r); self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo",str(e))
    def test_synthetic_and_price_rejected(self):
        e,w,d=self.check(register(base_entries(),synthetic=True,price=9))
        self.assertIn("synthetic_never_counts",e); self.assertIn("price_must_be_null",e)
    def test_stale_and_public_claim_blocked(self):
        e,w,d=self.check(register(base_entries()[:3],checked_at="2026-12-20T10:00:00+08:00",public_claim=True))
        self.assertIn("stale_rotation_register",w); self.assertIn("public_claim_not_allowed",e)
if __name__=="__main__": unittest.main()
