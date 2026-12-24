import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_waivers_check as m
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def entry(**kw):
    e={"waiver_id":"waiver-sync-1","proof_ref":"sync","requested_by":"liudi-seat",
       "approved_by":"deeprhys-chair","reason":"handler not wired yet",
       "compensating_control":"daily manual export kept",
       "granted_at":"2026-12-20T10:00:00+08:00","expires_at":"2027-01-20T10:00:00+08:00",
       "status":"active","revoked_at":None,"revoke_note":None}
    e.update(kw); return e
def register(entries,**kw):
    expired=sum(1 for e in entries if e["status"]=="active" and e["expires_at"]<"2026-12-24T21:00:00+08:00")
    r={"waivers_version":1,"kind":"backup-waivers-register","register_id":"waivers-2026-12-24",
       "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"liudi-seat","verified_by":"sentinel",
       "synthetic":False,"entries":entries,"declared_total":len(entries),
       "declared_active":sum(1 for e in entries if e["status"]=="active"),
       "declared_revoked":sum(1 for e in entries if e["status"]=="revoked"),
       "declared_expired":expired,"public_claim":False,
       "waivers_hash":m.waivers_hash(entries),"price":None}
    r.update(kw); return r
class WaiversTest(unittest.TestCase):
    def check(self,reg): return m.check_register(reg,now=NOW)
    def test_ok_active(self):
        e,w,d=self.check(register([entry()])); self.assertEqual(e,[]); self.assertEqual(w,[])
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertEqual(d["true_number"],"0/4")
    def test_empty_warns(self):
        e,w,d=self.check(register([])); self.assertIn("no_waivers_register",w)
    def test_expired_named(self):
        e,w,d=self.check(register([entry(expires_at="2026-12-23T10:00:00+08:00")]))
        self.assertTrue(any(x.startswith("expired_waivers") for x in w)); self.assertEqual(d["expired_waivers"],["waiver-sync-1"])
    def test_self_approval_rejected(self):
        e,w,d=self.check(register([entry(requested_by="deeprhys-chair")])); self.assertTrue(any("self_approval" in x for x in e))
    def test_approver_must_be_chair_or_helmsman(self):
        e,w,d=self.check(register([entry(approved_by="sentinel")])); self.assertTrue(any("approved_by_invalid" in x for x in e))
    def test_term_over_90_days_rejected(self):
        e,w,d=self.check(register([entry(expires_at="2027-06-01T10:00:00+08:00")])); self.assertTrue(any("over_90" in x for x in e))
    def test_duplicate_active_same_proof_rejected(self):
        e,w,d=self.check(register([entry(),entry(waiver_id="waiver-sync-2")])); self.assertTrue(any("duplicate_active" in x for x in e))
    def test_revoked_ok(self):
        e,w,d=self.check(register([entry(status="revoked",revoked_at="2026-12-22T10:00:00+08:00",revoke_note="proof landed early")]))
        self.assertEqual(e,[])
    def test_revoked_needs_note(self):
        e,w,d=self.check(register([entry(status="revoked",revoked_at="2026-12-22T10:00:00+08:00")])); self.assertTrue(any("revoke_note" in x for x in e))
    def test_active_must_not_have_revoke_fields(self):
        e,w,d=self.check(register([entry(revoke_note="oops note")])); self.assertTrue(any("active_must_not" in x for x in e))
    def test_reason_and_control_required(self):
        e,w,d=self.check(register([entry(reason="",compensating_control="")])); self.assertTrue(any("reason_required" in x for x in e)); self.assertTrue(any("compensating" in x for x in e))
    def test_declared_bool_rejected(self):
        e,w,d=self.check(register([entry()],declared_total=True)); self.assertTrue(any("declared_total_not_int" in x for x in e))
    def test_declared_mismatch_rejected(self):
        e,w,d=self.check(register([entry()],declared_active=5)); self.assertTrue(any("declared_active_mismatch" in x for x in e))
    def test_hash_mismatch_rejected(self):
        e,w,d=self.check(register([entry()],waivers_hash="0"*64)); self.assertIn("waivers_hash_mismatch",e)
    def test_credential_rejected_no_echo(self):
        r=register([entry()]); r["entries"][0]["api_key"]="should-not-echo"
        e,w,d=self.check(r); self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo",str(e))
    def test_synthetic_and_price_rejected(self):
        e,w,d=self.check(register([entry()],synthetic=True,price=9)); self.assertIn("synthetic_never_counts",e); self.assertIn("price_must_be_null",e)
    def test_stale_register_warns(self):
        e,w,d=self.check(register([entry()],checked_at="2026-12-20T10:00:00+08:00")); self.assertIn("stale_waivers_register",w)
    def test_public_claim_blocked_when_expired(self):
        e,w,d=self.check(register([entry(expires_at="2026-12-23T10:00:00+08:00")],public_claim=True))
        self.assertIn("public_claim_not_allowed",e)
if __name__=="__main__": unittest.main()
