import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_jitter_check as bj
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"jitter_id":f"jitter-{proof}","proof_ref":proof,
       "window_hash":h(f"w{i}"),"jitter_receipt_hash":h(f"r{i}"),
       "total_starts":100,"on_time_starts":90,"early_starts":5,"late_starts":5,
       "distinct_start_slots":40,"max_concurrent_starts":10,
       "declared_on_time_pct":90.0,"declared_late_pct":5.0,
       "declared_concurrent_pct":10.0,
       "measured_at":(NOW-timedelta(hours=2)).isoformat(),"declared_age_hours":2,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(bj.PROOFS)]
    r={"jitter_version":1,"kind":bj.KIND,"register_id":"jitter-2026-12-25",
       "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"liudi-seat",
       "synthetic":False,"min_on_time_pct":80,"max_late_pct":10,
       "max_concurrent_pct":25,"min_distinct_slots":10,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "jitter_hash":"","price":None}
    r.update(kw); r["jitter_hash"]=bj._hash(r); return r
def fix(r):
    out=bj.validate(r,now=NOW)
    r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"])
    r["declared_unready"]=len(out["unready_ids"])
    r["declared_total"]=len(r["entries"])
    if out["missing_proofs"] or out["attention_ids"] or out["unready_ids"]:
        r["public_claim"]=False
    r["jitter_hash"]=bj._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return bj.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=fix(reg([])); o=self.v(r); self.assertFalse(o["valid"])
        self.assertIn("no_jitter_register",o["warnings"]); self.assertEqual(len(o["missing_proofs"]),4)
    def test_missing_proof(self):
        r=fix(reg([entry(p,i) for i,p in enumerate(bj.PROOFS[:3])]))
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_total_zero(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,total_starts=0,on_time_starts=0,early_starts=0,late_starts=0)
        o=self.v(fix(reg(es))); self.assertTrue(any("total_must_be_positive" in e for e in o["errors"]))
    def test_starts_not_accounted(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,on_time_starts=80)  # 80+5+5 != 100 vanished
        o=self.v(fix(reg(es))); self.assertTrue(any("starts_not_accounted" in e for e in o["errors"]))
    def test_late_over_unready(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,on_time_starts=80,early_starts=0,late_starts=20,
                    declared_on_time_pct=80.0,declared_late_pct=20.0)
        o=self.v(fix(reg(es))); self.assertIn("jitter-sync",o["unready_ids"])
        self.assertIn("sync",o["missing_proofs"])
    def test_late_at_limit_ok(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,on_time_starts=85,early_starts=5,late_starts=10,
                    declared_on_time_pct=85.0,declared_late_pct=10.0)
        self.assertTrue(self.v(reg(es))["valid"])
    def test_thundering_herd_unready(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[1]=entry("decrypt",1,max_concurrent_starts=60,declared_concurrent_pct=60.0)
        o=self.v(fix(reg(es))); self.assertIn("jitter-decrypt",o["unready_ids"])
    def test_single_slot_unready(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[2]=entry("keep2",2,distinct_start_slots=1)
        o=self.v(fix(reg(es))); self.assertIn("jitter-keep2",o["unready_ids"])
    def test_slots_exceed_total(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,distinct_start_slots=101)
        o=self.v(fix(reg(es))); self.assertTrue(any("slots_exceed_total" in e for e in o["errors"]))
    def test_concurrent_exceeds_total(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,max_concurrent_starts=101)
        o=self.v(fix(reg(es))); self.assertTrue(any("concurrent_exceeds_total" in e for e in o["errors"]))
    def test_declared_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,declared_on_time_pct=50.0)
        o=self.v(fix(reg(es))); self.assertTrue(any("declared_on_time_pct_mismatch" in e for e in o["errors"]))
        es[0]=entry("sync",0,declared_concurrent_pct=99.0)
        o=self.v(fix(reg(es))); self.assertTrue(any("declared_concurrent_pct_mismatch" in e for e in o["errors"]))
    def test_bool_rejected(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,total_starts=True)
        o=self.v(fix(reg(es))); self.assertTrue(any("total_must_be_positive" in e for e in o["errors"]))
    def test_host_bounds(self):
        for kw in ({"min_on_time_pct":40},{"max_late_pct":60},{"max_concurrent_pct":80},
                   {"min_distinct_slots":1},{"max_age_hours":721}):
            o=self.v(reg(**kw)); self.assertFalse(o["valid"],kw)
    def test_draft_attention(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[3]=entry("version",3,status="draft",note="待测")
        o=self.v(fix(reg(es))); self.assertIn("jitter-version",o["attention_ids"])
        self.assertIn("version",o["missing_proofs"])
    def test_synthetic_and_price(self):
        self.assertFalse(self.v(reg(synthetic=True))["valid"])
        self.assertFalse(self.v(reg(price=1))["valid"])
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["window_key"]="shh-value"
        r["jitter_hash"]=bj._hash(r); o=self.v(r)
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("shh-value",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["min_on_time_pct"]=70
        o=self.v(r); self.assertTrue(any("jitter_hash_mismatch" in e for e in o["errors"]))
    def test_duplicate_hash(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[1]=entry("decrypt",1,window_hash=es[0]["window_hash"])
        o=self.v(fix(reg(es))); self.assertTrue(any("duplicate_window_hash" in e for e in o["errors"]))
    def test_stale_age_unready(self):
        es=[entry(p,i) for i,p in enumerate(bj.PROOFS)]
        es[0]=entry("sync",0,measured_at=(NOW-timedelta(hours=30)).isoformat(),declared_age_hours=30)
        o=self.v(fix(reg(es))); self.assertIn("jitter-sync",o["unready_ids"])
    def test_no_network_imports(self):
        src=open(bj.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_noarg(self):
        self.assertEqual(bj.main([]),1)
if __name__=="__main__": unittest.main()
