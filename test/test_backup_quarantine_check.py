import unittest
from datetime import datetime, timedelta, timezone
import backup_quarantine_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def entry(n=1,**kw):
    e={"quarantine_id":f"quar-pkg-{n}","proof_ref":"sync","package_hash":f"{n:064x}",
       "reason_code":"hash_mismatch","reason_detail":"package hash differs from manifest",
       "quarantined_at":"2026-12-24T10:00:00+08:00","quarantined_by":"sentinel",
       "status":"released","released_at":"2026-12-24T15:00:00+08:00",
       "released_by":"deeprhys-chair","release_note":"rehashed and matched manifest",
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def register(entries,**kw):
    r={"quarantine_version":1,"kind":"backup-quarantine-register","register_id":"quarantine-2026-12-24",
       "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
       "synthetic":False,"entries":entries,"declared_total":len(entries),
       "declared_quarantined":sum(1 for e in entries if e["status"]=="quarantined"),
       "declared_released":sum(1 for e in entries if e["status"]=="released"),
       "public_claim":False,"quarantine_hash":m.quarantine_hash(entries),"price":None}
    r.update(kw); return r
class QuarantineTest(unittest.TestCase):
    def check(self,reg): return m.check_register(reg,now=NOW)
    def test_ok_released(self):
        e,w,d=self.check(register([entry()])); self.assertEqual(e,[]); self.assertEqual(w,[])
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertEqual(d["true_number"],"0/4")
    def test_empty_warns(self):
        e,w,d=self.check(register([])); self.assertIn("no_quarantine_register",w)
    def test_active_named_and_blocks_claim(self):
        entries=[entry(status="quarantined",released_at=None,released_by=None,release_note=None)]
        e,w,d=self.check(register(entries,public_claim=True))
        self.assertTrue(any(x.startswith("active_quarantines") for x in w))
        self.assertIn("public_claim_not_allowed",e); self.assertEqual(d["active_quarantines"],["quar-pkg-1"])
    def test_quarantined_must_not_count_or_delete(self):
        e,w,d=self.check(register([entry(counts_toward_proof=True,deletion_executed=True)]))
        self.assertTrue(any("quarantined_must_not_count" in x for x in e))
        self.assertTrue(any("deletion_executed_forbidden" in x for x in e))
    def test_quarantined_with_release_fields_rejected(self):
        e,w,d=self.check(register([entry(status="quarantined")]))
        self.assertTrue(any("must_not_have_release_fields" in x for x in e))
    def test_releaser_must_be_chair_or_helmsman(self):
        e,w,d=self.check(register([entry(released_by="liudi-seat")]))
        self.assertTrue(any("releaser_not_authorized" in x for x in e))
    def test_releaser_equals_quarantiner_rejected(self):
        e,w,d=self.check(register([entry(quarantined_by="deeprhys-chair")]))
        self.assertTrue(any("releaser_equals_quarantiner" in x for x in e))
    def test_release_note_and_reason_detail_required(self):
        e,w,d=self.check(register([entry(release_note="",reason_detail="x")]))
        self.assertTrue(any("release_note_required" in x for x in e))
        self.assertTrue(any("reason_detail_required" in x for x in e))
    def test_bad_reason_proof_hash_rejected(self):
        e,w,d=self.check(register([entry(reason_code="vibes",proof_ref="nope",package_hash="xyz")]))
        self.assertTrue(any("reason_code_invalid" in x for x in e))
        self.assertTrue(any("proof_ref_invalid" in x for x in e))
        self.assertTrue(any("package_hash_invalid" in x for x in e))
    def test_duplicate_id_and_hash_rejected(self):
        e,w,d=self.check(register([entry(),entry()]))
        self.assertTrue(any("quarantine_id_duplicate" in x for x in e))
        self.assertTrue(any("package_hash_duplicate" in x for x in e))
    def test_time_order_rejected(self):
        e,w,d=self.check(register([entry(released_at="2026-12-24T09:00:00+08:00")]))
        self.assertTrue(any("released_before_quarantined" in x for x in e))
        e2,w2,d2=self.check(register([entry(quarantined_at="2026-12-24T21:30:00+08:00",
            released_at="2026-12-24T21:45:00+08:00")]))
        self.assertTrue(any("quarantined_after_checked" in x for x in e2))
        self.assertTrue(any("released_after_checked" in x for x in e2))
    def test_declared_bool_and_mismatch_rejected(self):
        e,w,d=self.check(register([entry()],declared_total=True,declared_released=9))
        self.assertTrue(any("declared_total_not_int" in x for x in e))
        self.assertTrue(any("declared_released_mismatch" in x for x in e))
    def test_hash_mismatch_rejected(self):
        e,w,d=self.check(register([entry()],quarantine_hash="0"*64))
        self.assertIn("quarantine_hash_mismatch",e)
    def test_credential_rejected_no_echo(self):
        r=register([entry()]); r["entries"][0]["api_key"]="should-not-echo"
        e,w,d=self.check(r); self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo",str(e))
    def test_synthetic_and_price_rejected(self):
        e,w,d=self.check(register([entry()],synthetic=True,price=9))
        self.assertIn("synthetic_never_counts",e); self.assertIn("price_must_be_null",e)
    def test_stale_named(self):
        e,w,d=self.check(register([entry()],checked_at="2026-12-20T10:00:00+08:00"))
        self.assertIn("stale_quarantine_register",w)
    def test_compiler_equals_verifier_rejected(self):
        e,w,d=self.check(register([entry()],compiled_by="sentinel"))
        self.assertIn("compiler_equals_verifier",e)
if __name__=="__main__": unittest.main()
