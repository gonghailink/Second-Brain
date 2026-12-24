import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_backpressure_check as bp
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"backpressure_id":f"backpressure-{proof}","proof_ref":proof,
       "queue_hash":h(f"q{i}"),"backpressure_receipt_hash":h(f"r{i}"),
       "offered_items":1000,"accepted_items":1000,"dropped_items":0,
       "queue_capacity":500,"queue_depth":100,"producer_pauses_on_full":True,
       "declared_backlog_pct":20.0,"declared_drop_rate_pct":0.0,
       "declared_headroom_items":400,
       "measured_at":(NOW-timedelta(hours=2)).isoformat(),"declared_age_hours":2,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(bp.PROOFS)]
    r={"backpressure_version":1,"kind":bp.KIND,"register_id":"backpressure-2026-12-25",
       "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"liudi-seat",
       "synthetic":False,"max_backlog_pct":80,"max_drop_rate_pct":1,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "backpressure_hash":"","price":None}
    r.update(kw); r["backpressure_hash"]=bp._hash(r); return r
def fix(r):
    # recompute declared summaries from a validate pass then rehash
    out=bp.validate(r,now=NOW)
    r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"])
    r["declared_unready"]=len(out["unready_ids"])
    r["declared_total"]=len(r["entries"])
    if out["missing_proofs"] or out["attention_ids"] or out["unready_ids"]:
        r["public_claim"]=False
    r["backpressure_hash"]=bp._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return bp.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=fix(reg([])); o=self.v(r); self.assertFalse(o["valid"])
        self.assertIn("no_backpressure_register",o["warnings"]); self.assertEqual(len(o["missing_proofs"]),4)
    def test_missing_proof(self):
        r=fix(reg([entry(p,i) for i,p in enumerate(bp.PROOFS[:3])]))
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_offered_zero(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,offered_items=0,accepted_items=0)
        o=self.v(fix(reg(es))); self.assertTrue(any("offered_must_be_positive" in e for e in o["errors"]))
    def test_offered_not_accounted(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,accepted_items=900)  # 900+0 != 1000 vanished
        o=self.v(fix(reg(es))); self.assertTrue(any("offered_not_accounted" in e for e in o["errors"]))
    def test_drop_over_limit_unready(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,accepted_items=950,dropped_items=50,declared_drop_rate_pct=5.0)
        o=self.v(fix(reg(es))); self.assertIn("backpressure-sync",o["unready_ids"])
        self.assertIn("sync",o["missing_proofs"])
    def test_drop_at_limit_ok(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,accepted_items=990,dropped_items=10,declared_drop_rate_pct=1.0)
        self.assertTrue(self.v(reg(es))["valid"])
    def test_backlog_over_unready(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[1]=entry("decrypt",1,queue_depth=450,declared_backlog_pct=90.0,declared_headroom_items=50)
        o=self.v(fix(reg(es))); self.assertIn("backpressure-decrypt",o["unready_ids"])
    def test_no_pause_unready(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[2]=entry("keep2",2,producer_pauses_on_full=False)
        o=self.v(fix(reg(es))); self.assertIn("backpressure-keep2",o["unready_ids"])
    def test_depth_exceeds_capacity(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,queue_depth=501)
        o=self.v(fix(reg(es))); self.assertTrue(any("depth_exceeds_capacity" in e for e in o["errors"]))
    def test_declared_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,declared_backlog_pct=10.0)
        o=self.v(fix(reg(es))); self.assertTrue(any("declared_backlog_pct_mismatch" in e for e in o["errors"]))
        es[0]=entry("sync",0,declared_headroom_items=399)
        o=self.v(fix(reg(es))); self.assertTrue(any("declared_headroom_items_mismatch" in e for e in o["errors"]))
    def test_bool_rejected(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,queue_depth=True)
        o=self.v(fix(reg(es))); self.assertTrue(any("bad_queue_depth" in e for e in o["errors"]))
    def test_host_bounds(self):
        for kw in ({"max_backlog_pct":95},{"max_backlog_pct":5},{"max_drop_rate_pct":6},{"max_age_hours":721}):
            o=self.v(reg(**kw)); self.assertFalse(o["valid"],kw)
    def test_draft_attention(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[3]=entry("version",3,status="draft",note="待测")
        o=self.v(fix(reg(es))); self.assertIn("backpressure-version",o["attention_ids"])
        self.assertIn("version",o["missing_proofs"])
    def test_synthetic_and_price(self):
        self.assertFalse(self.v(reg(synthetic=True))["valid"])
        self.assertFalse(self.v(reg(price=1))["valid"])
    def test_credential_rejected_no_echo(self):
        r=reg(); r["entries"][0]["queue_key"]="shh-value"
        r["backpressure_hash"]=bp._hash(r); o=self.v(r)
        self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("shh-value",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["max_backlog_pct"]=70
        o=self.v(r); self.assertTrue(any("backpressure_hash_mismatch" in e for e in o["errors"]))
    def test_duplicate_hash(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[1]=entry("decrypt",1,queue_hash=es[0]["queue_hash"])
        o=self.v(fix(reg(es))); self.assertTrue(any("duplicate_queue_hash" in e for e in o["errors"]))
    def test_stale_age_unready(self):
        es=[entry(p,i) for i,p in enumerate(bp.PROOFS)]
        es[0]=entry("sync",0,measured_at=(NOW-timedelta(hours=30)).isoformat(),declared_age_hours=30)
        o=self.v(fix(reg(es))); self.assertIn("backpressure-sync",o["unready_ids"])
    def test_no_network_imports(self):
        src=open(bp.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_noarg(self):
        self.assertEqual(bp.main([]),1)
if __name__=="__main__": unittest.main()
