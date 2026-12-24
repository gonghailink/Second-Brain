import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_access_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,22,0,tzinfo=CST)
def entry(**kw):
    e={"grant_id":"grant-001","package_id":"pkg-brain-001","seat":"liudi-seat","level":"verify_hash",
       "purpose":"核对加密包哈希","granted_by":"deeprhys-chair",
       "granted_at":"2026-12-24T10:00:00+08:00","expires_at":"2026-12-31T10:00:00+08:00",
       "status":"active","revoked_by":None,"revoked_at":None,"revoke_reason":None}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry()]
    r={"access_version":1,"kind":"backup-access-register","register_id":"access-2026-12-24",
       "checked_at":"2026-12-24T21:00:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"entries":entries,
       "declared_total":len(entries),
       "declared_active":sum(1 for e in entries if e.get("status")=="active"),
       "declared_revoked":sum(1 for e in entries if e.get("status")=="revoked"),
       "declared_expired":sum(1 for e in entries if e.get("status")=="expired"),
       "declared_overdue":0,"public_claim":False,"access_hash":m.access_hash(entries),"price":None}
    r.update(kw); return r
class T(unittest.TestCase):
    def ok(self,r): 
        e,w,d=m.check_register(r,now=NOW); self.assertEqual(e,[]); self.assertEqual(w,[]); return d
    def bad(self,r,needle):
        e,w,d=m.check_register(r,now=NOW); self.assertTrue(any(needle in x for x in e+w),e+w)
    def test_valid(self):
        d=self.ok(reg()); self.assertEqual(d["true_number"],"0/4"); self.assertFalse(d["restorable"])
    def test_sentinel_no_download(self):
        self.bad(reg([entry(seat="sentinel",level="download_encrypted")]),"sentinel_must_not_download")
    def test_self_grant(self):
        self.bad(reg([entry(seat="deeprhys-chair")]),"self_grant_forbidden")
    def test_grantor_invalid(self):
        self.bad(reg([entry(granted_by="liudi-seat")]),"grantor_invalid")
    def test_no_permanent(self):
        self.bad(reg([entry(expires_at=None)]),"expires_at_required")
    def test_too_long(self):
        self.bad(reg([entry(expires_at="2027-03-01T10:00:00+08:00")]),"grant_too_long")
    def test_overdue_active(self):
        r=reg([entry(expires_at="2026-12-24T20:00:00+08:00")],declared_overdue=1)
        e,w,d=m.check_register(r,now=NOW); self.assertTrue(any("overdue_active" in x for x in w))
    def test_active_duplicate(self):
        self.bad(reg([entry(),entry(grant_id="grant-002")]),"active_grant_duplicate")
    def test_revoked_ok(self):
        self.ok(reg([entry(status="revoked",revoked_by="sentinel",
            revoked_at="2026-12-24T12:00:00+08:00",revoke_reason="任务结束收回")]))
    def test_revoked_needs_reason(self):
        self.bad(reg([entry(status="revoked",revoked_by="sentinel",
            revoked_at="2026-12-24T12:00:00+08:00")]),"revoke_reason_required")
    def test_expired_before_expiry(self):
        self.bad(reg([entry(status="expired")]),"expired_before_expiry")
    def test_expired_ok(self):
        self.ok(reg([entry(status="expired",expires_at="2026-12-24T20:00:00+08:00")]))
    def test_credential_rejected(self):
        r=reg(); r["api_key"]="x"; self.bad(r,"credential_fields_rejected")
    def test_hash_mismatch(self):
        self.bad(reg(access_hash="0"*64),"access_hash_mismatch")
    def test_empty(self):
        e,w,d=m.check_register(reg([]),now=NOW); self.assertIn("no_access_register",w)
    def test_price_and_synthetic(self):
        self.bad(reg(price=1),"price_must_be_null"); self.bad(reg(synthetic=True),"synthetic_never_counts")
    def test_declared_bool(self):
        self.bad(reg(declared_total=True),"declared_total_not_int")
if __name__=="__main__": unittest.main()
