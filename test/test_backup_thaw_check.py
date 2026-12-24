import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_thaw_check as th
CST=timezone(timedelta(hours=8))
NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof,i,**kw):
    e={"thaw_id":f"thaw-{proof}","proof_ref":proof,
       "archive_hash":h(f"a{i}"),"thaw_receipt_hash":h(f"r{i}"),
       "retrieval_tier":"standard","total_objects":100,"thawed_objects":100,"pending_objects":0,
       "archive_bytes":1000000,"thawed_bytes":1000000,
       "thaw_elapsed_hours":12,"window_remaining_hours":72,
       "declared_thawed_pct":100.0,"declared_thawed_bytes_pct":100.0,"declared_pending_objects":0,
       "measured_at":(NOW-timedelta(hours=2)).isoformat(),"declared_age_hours":2,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    entries=entries if entries is not None else [entry(p,i) for i,p in enumerate(th.PROOFS)]
    r={"thaw_version":1,"kind":th.KIND,"register_id":"thaw-2026-12-25",
       "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"liudi-seat",
       "synthetic":False,"min_thawed_pct":95,"max_thaw_elapsed_hours":48,
       "min_window_remaining_hours":24,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),"declared_missing_proofs":[],
       "declared_attention":0,"declared_unready":0,"public_claim":True,
       "thaw_hash":"","price":None}
    r.update(kw); r["thaw_hash"]=th._hash(r); return r
def fix(r):
    out=th.validate(r,now=NOW)
    r["declared_missing_proofs"]=out["missing_proofs"]
    r["declared_attention"]=len(out["attention_ids"])
    r["declared_unready"]=len(out["unready_ids"])
    r["declared_total"]=len(r["entries"])
    if out["missing_proofs"] or out["attention_ids"] or out["unready_ids"]:
        r["public_claim"]=False
    r["thaw_hash"]=th._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return th.validate(r,now=NOW)
    def errs(self,r): return self.v(r)["errors"]
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(fix(reg([]))); self.assertFalse(o["valid"])
        self.assertIn("no_thaw_register",o["warnings"]); self.assertEqual(len(o["missing_proofs"]),4)
    def test_missing_proof(self):
        o=self.v(fix(reg([entry(p,i) for i,p in enumerate(th.PROOFS[:3])])))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_total_zero(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,total_objects=0,thawed_objects=0)
        self.assertTrue(any("total_must_be_positive" in e for e in self.errs(fix(reg(es)))))
    def test_objects_not_accounted(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,thawed_objects=90,declared_thawed_pct=90.0)
        self.assertTrue(any("objects_not_accounted" in e for e in self.errs(fix(reg(es)))))
    def test_thawed_below_min_unready(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,thawed_objects=90,pending_objects=10,declared_thawed_pct=90.0,declared_pending_objects=10)
        o=self.v(fix(reg(es))); self.assertIn("thaw-sync",o["unready_ids"]); self.assertIn("sync",o["missing_proofs"])
    def test_thawed_at_min_ok(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,thawed_objects=95,pending_objects=5,declared_thawed_pct=95.0,declared_pending_objects=5)
        self.assertTrue(self.v(reg(es))["valid"])
    def test_window_expired_unready(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,window_remaining_hours=0)
        o=self.v(fix(reg(es))); self.assertIn("thaw-sync",o["unready_ids"])
    def test_window_at_min_ok(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,window_remaining_hours=24)
        self.assertTrue(self.v(reg(es))["valid"])
    def test_elapsed_over_unready(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,thaw_elapsed_hours=49)
        o=self.v(fix(reg(es))); self.assertIn("thaw-sync",o["unready_ids"])
    def test_declared_pct_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,declared_thawed_pct=99.0)
        self.assertTrue(any("declared_thawed_pct_mismatch" in e for e in self.errs(fix(reg(es)))))
    def test_declared_bytes_pct_mismatch(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,declared_thawed_bytes_pct=50.0)
        self.assertTrue(any("declared_thawed_bytes_pct_mismatch" in e for e in self.errs(fix(reg(es)))))
    def test_thawed_bytes_exceeds(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,thawed_bytes=2000000,declared_thawed_bytes_pct=200.0)
        self.assertTrue(any("thawed_bytes_exceeds_archive" in e for e in self.errs(fix(reg(es)))))
    def test_bad_tier(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,retrieval_tier="instant")
        self.assertTrue(any("bad_retrieval_tier" in e for e in self.errs(fix(reg(es)))))
    def test_bool_impersonation(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,total_objects=True)
        self.assertTrue(any("total_must_be_positive" in e for e in self.errs(fix(reg(es)))))
    def test_duplicate_id_and_hash(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[1]=entry("decrypt",1,thaw_id="thaw-sync",archive_hash=h("a0"))
        es2=self.errs(fix(reg(es)))
        self.assertTrue(any("duplicate_thaw_id" in e for e in es2))
        self.assertTrue(any("duplicate_archive_hash" in e for e in es2))
    def test_receipt_equals_archive(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,thaw_receipt_hash=h("a0"))
        self.assertTrue(any("receipt_equals_archive" in e for e in self.errs(fix(reg(es)))))
    def test_draft_attention(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,status="draft",note="thaw pending vendor")
        o=self.v(fix(reg(es))); self.assertIn("thaw-sync",o["attention_ids"]); self.assertFalse(o["valid"])
    def test_draft_note_required(self):
        es=[entry(p,i) for i,p in enumerate(th.PROOFS)]
        es[0]=entry("sync",0,status="invalid",note=None)
        self.assertTrue(any("note_required" in e for e in self.errs(fix(reg(es)))))
    def test_synthetic_and_price(self):
        self.assertTrue(any("synthetic" in e for e in self.errs(reg(synthetic=True))))
        self.assertTrue(any("price" in e for e in self.errs(reg(price=1))))
    def test_host_limits_loose(self):
        self.assertTrue(any("bad_min_thawed_pct" in e for e in self.errs(reg(min_thawed_pct=10))))
        self.assertTrue(any("bad_min_window" in e for e in self.errs(reg(min_window_remaining_hours=0))))
        self.assertTrue(any("bad_max_thaw_elapsed" in e for e in self.errs(reg(max_thaw_elapsed_hours=9999))))
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["thaw_key"]="s3cr3t-value"
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("s3cr3t-value",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["entries"][0]["thawed_objects"]=99
        self.assertTrue(any("thaw_hash_mismatch" in e for e in self.errs(r)))
    def test_public_claim_blocked_when_missing(self):
        r=reg([entry(p,i) for i,p in enumerate(th.PROOFS[:3])])
        r["declared_missing_proofs"]=["version"]; r["declared_total"]=3; r["thaw_hash"]=th._hash(r)
        self.assertTrue(any("public_claim_not_allowed" in e for e in self.errs(r)))
    def test_stale(self):
        r=reg(checked_at=(NOW-timedelta(hours=40)).isoformat())
        # entries measured relative to NOW now after checked -> also errors; just check stale warning present
        o=self.v(r); self.assertIn("stale_thaw_register",o["warnings"])
    def test_no_network_imports(self):
        src=open(th.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(th.main([]),1)
if __name__=="__main__": unittest.main()
