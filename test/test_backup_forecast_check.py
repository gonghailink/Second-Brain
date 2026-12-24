import copy, unittest
from datetime import datetime, timedelta, timezone
from backup_forecast_check import check_register, forecast_hash, main
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,24,23,0,tzinfo=CST)
def entry(fid,proof,cur=100,cap=10000,growth=100):
    days=None if growth==0 else max(0,(cap-cur)//growth)
    status="unbounded" if growth==0 else "critical" if days<14 else "warning" if days<30 else "ok"
    return {"forecast_id":fid,"proof_ref":proof,"current_bytes":cur,"capacity_bytes":cap,
            "daily_growth_bytes":growth,"declared_days_left":days,"status":status}
def reg(entries=None):
    entries=entries if entries is not None else [entry(f"forecast-{p}",p) for p in ("sync","decrypt","keep2","version")]
    counts={s:sum(1 for e in entries if e["status"]==s) for s in ("ok","warning","critical","unbounded")}
    return {"forecast_version":1,"kind":"backup-forecast-register","register_id":"forecast-2026-12-24",
            "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"sentinel",
            "synthetic":False,"entries":entries,"declared_total":len(entries),
            "declared_ok":counts["ok"],"declared_warning":counts["warning"],
            "declared_critical":counts["critical"],"declared_unbounded":counts["unbounded"],
            "public_claim":False,"forecast_hash":forecast_hash(entries),"price":None}
def rehash(r):
    counts={s:sum(1 for e in r["entries"] if e.get("status")==s) for s in ("ok","warning","critical","unbounded")}
    r["declared_total"]=len(r["entries"]); r["declared_ok"]=counts["ok"]
    r["declared_warning"]=counts["warning"]; r["declared_critical"]=counts["critical"]
    r["declared_unbounded"]=counts["unbounded"]; r["forecast_hash"]=forecast_hash(r["entries"]); return r
class T(unittest.TestCase):
    def test_ok(self):
        e,w,d=check_register(reg(),NOW); self.assertEqual((e,w),([],[])); self.assertEqual(d["true_number"],"0/4")
        self.assertFalse(d["restorable"]); self.assertFalse(d["flips_true_number"]); self.assertIsNone(d["price"])
    def test_no_arg(self): self.assertEqual(main([]),1)
    def test_empty(self):
        e,w,d=check_register(reg([]),NOW); self.assertIn("no_forecast_register",w)
    def test_missing_proof(self):
        r=reg([entry("forecast-sync","sync")]); e,w,d=check_register(r,NOW)
        self.assertTrue(any("missing_proofs" in x for x in w))
    def test_critical_alert(self):
        es=[entry(f"forecast-{p}",p) for p in ("sync","decrypt","keep2","version")]
        es[0]=entry("forecast-sync","sync",9900,10000,100)
        e,w,d=check_register(reg(es),NOW); self.assertTrue(any("runway_alerts" in x for x in w)); self.assertEqual(d["critical"],1)
    def test_warning(self):
        es=[entry(f"forecast-{p}",p) for p in ("sync","decrypt","keep2","version")]
        es[0]=entry("forecast-sync","sync",8000,10000,100)
        e,w,d=check_register(reg(es),NOW); self.assertEqual(d["warning"],1)
    def test_unbounded(self):
        es=[entry(f"forecast-{p}",p,growth=0) for p in ("sync","decrypt","keep2","version")]
        e,w,d=check_register(reg(es),NOW); self.assertEqual((e,w),([],[])); self.assertEqual(d["unbounded"],4)
    def test_days_mismatch(self):
        r=reg(); r["entries"][0]["declared_days_left"]=999; rehash(r)
        e,w,d=check_register(r,NOW); self.assertTrue(any("declared_days_left_mismatch" in x for x in e))
    def test_status_hidden(self):
        es=[entry(f"forecast-{p}",p) for p in ("sync","decrypt","keep2","version")]
        es[0]=entry("forecast-sync","sync",9900,10000,100); es[0]["status"]="ok"
        r=rehash(reg(es)); e,w,d=check_register(r,NOW)
        self.assertTrue(any("status_mismatch" in x for x in e))
    def test_over_capacity(self):
        es=[entry(f"forecast-{p}",p) for p in ("sync","decrypt","keep2","version")]
        es[0]=entry("forecast-sync","sync",20000,10000,100)
        e,w,d=check_register(reg(es),NOW); self.assertTrue(any("over_capacity" in x for x in e))
    def test_bool_int(self):
        r=reg(); r["entries"][0]["current_bytes"]=True; rehash(r)
        e,w,d=check_register(r,NOW); self.assertTrue(any("current_bytes_invalid" in x for x in e))
    def test_duplicate(self):
        es=[entry("forecast-sync","sync"),entry("forecast-sync","decrypt"),
             entry("forecast-keep2","keep2"),entry("forecast-version","version")]
        e,w,d=check_register(reg(es),NOW); self.assertTrue(any("duplicate" in x for x in e))
    def test_credential(self):
        r=reg(); r["entries"][0]["api_key"]="x"; rehash(r)
        e,w,d=check_register(r,NOW); self.assertTrue(any("credential_fields_rejected" in x for x in e))
    def test_synthetic_price(self):
        r=reg(); r["synthetic"]=True; r["price"]=1
        e,w,d=check_register(r,NOW); self.assertIn("synthetic_never_counts",e); self.assertIn("price_must_be_null",e)
    def test_stale_public(self):
        r=reg(); r["checked_at"]=(NOW-timedelta(hours=40)).isoformat(); r["public_claim"]=True
        e,w,d=check_register(r,NOW); self.assertIn("stale_forecast_register",w); self.assertIn("public_claim_not_allowed",e)
    def test_hash(self):
        r=reg(); r["forecast_hash"]="0"*64
        e,w,d=check_register(r,NOW); self.assertIn("forecast_hash_mismatch",e)
    def test_counts_bool(self):
        r=reg(); r["declared_total"]=True
        e,w,d=check_register(r,NOW); self.assertIn("declared_total_not_int",e)
    def test_same_seat(self):
        r=reg(); r["verified_by"]="deeprhys-chair"
        e,w,d=check_register(r,NOW); self.assertIn("compiler_equals_verifier",e)
if __name__=="__main__": unittest.main()
