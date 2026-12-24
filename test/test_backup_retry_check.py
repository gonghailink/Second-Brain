import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_retry_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e={"retry_id":f"retry-{proof}-{n}","proof_ref":proof,"job_hash":h(f"job-{proof}-{n}"),
       "retry_receipt_hash":h(f"rep-{proof}-{n}"),"backoff_strategy":"exponential",
       "failed_jobs":100,"recovered_jobs":90,"exhausted_jobs":5,"pending_jobs":5,
       "attempts_cap":5,"max_attempts_observed":4,"backoff_base_seconds":60,"jitter_enabled":True,
       "declared_recovered_pct":90.0,"declared_exhausted_pct":5.0,"declared_pending_jobs":5,
       "measured_at":"2026-12-25T01:00:00+08:00","declared_age_hours":1,
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None: entries=[entry(p,i) for i,p in enumerate(m.PROOFS)]
    r={"retry_version":1,"kind":m.KIND,"register_id":"retry-2026-12-25",
       "checked_at":"2026-12-25T02:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"min_recovered_pct":80,
       "max_exhausted_pct":10,"min_backoff_base_seconds":30,"max_age_hours":24,
       "entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":True,"retry_hash":"","price":None}
    r.update(kw); r["retry_hash"]=m._hash(r); return r
def fix(r):
    # recompute declared counts from a probe validate, then rehash
    probe=m.validate(r, now=NOW)
    r["declared_total"]=len(r["entries"]); r["declared_missing_proofs"]=probe["missing_proofs"]
    r["declared_attention"]=len(probe["attention_ids"]); r["declared_unready"]=len(probe["unready_ids"])
    if probe["missing_proofs"] or probe["attention_ids"] or probe["unready_ids"]:
        r["public_claim"]=False
    r["retry_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r, now=NOW)
    def test_valid(self):
        out=self.v(reg()); self.assertTrue(out["valid"], out)
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["restorable"])
        self.assertFalse(out["flips_true_number"]); self.assertIsNone(out["price"])
    def test_empty(self):
        r=fix(reg([])); out=self.v(r); self.assertFalse(out["valid"])
        self.assertIn("no_retry_register", out["warnings"])
    def test_missing_proof(self):
        r=fix(reg([entry("sync",0)])); out=self.v(r)
        self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_failed(self):
        e=entry("sync",0,failed_jobs=0,recovered_jobs=0,exhausted_jobs=0,pending_jobs=0,
                declared_recovered_pct=0,declared_exhausted_pct=0,declared_pending_jobs=0)
        out=self.v(fix(reg([e]))); self.assertTrue(any("failed_must_be_positive" in x for x in out["errors"]))
    def test_not_accounted(self):
        e=entry("sync",0,pending_jobs=4,declared_pending_jobs=4)
        out=self.v(fix(reg([e]))); self.assertTrue(any("failed_not_accounted" in x for x in out["errors"]))
    def test_declared_pct_mismatch(self):
        e=entry("sync",0,declared_recovered_pct=99.0)
        out=self.v(fix(reg([e]))); self.assertTrue(any("declared_recovered_pct" in x for x in out["errors"]))
    def test_exhausted_pct_mismatch(self):
        e=entry("sync",0,declared_exhausted_pct=0.0)
        out=self.v(fix(reg([e]))); self.assertTrue(any("declared_exhausted_pct" in x for x in out["errors"]))
    def test_pending_mismatch(self):
        e=entry("sync",0,declared_pending_jobs=0)
        out=self.v(fix(reg([e]))); self.assertTrue(any("declared_pending_jobs" in x for x in out["errors"]))
    def test_low_recovered_unready(self):
        e=entry("sync",0,recovered_jobs=50,exhausted_jobs=5,pending_jobs=45,
                declared_recovered_pct=50.0,declared_pending_jobs=45)
        out=self.v(fix(reg([e]))); self.assertIn("retry-sync-0", out["unready_ids"])
    def test_high_exhausted_unready(self):
        e=entry("sync",0,recovered_jobs=85,exhausted_jobs=15,pending_jobs=0,
                declared_recovered_pct=85.0,declared_exhausted_pct=15.0,declared_pending_jobs=0)
        out=self.v(fix(reg([e]))); self.assertIn("retry-sync-0", out["unready_ids"])
    def test_backoff_too_small_unready(self):
        e=entry("sync",0,backoff_base_seconds=10)
        out=self.v(fix(reg([e]))); self.assertIn("retry-sync-0", out["unready_ids"])
    def test_no_jitter_unready(self):
        e=entry("sync",0,jitter_enabled=False)
        out=self.v(fix(reg([e]))); self.assertIn("retry-sync-0", out["unready_ids"])
    def test_boundary_ok(self):
        e=entry("sync",0,recovered_jobs=80,exhausted_jobs=10,pending_jobs=10,
                declared_recovered_pct=80.0,declared_exhausted_pct=10.0,declared_pending_jobs=10,
                backoff_base_seconds=30)
        entries=[e]+[entry(p,i+1) for i,p in enumerate(m.PROOFS[1:])]
        self.assertTrue(self.v(reg(entries))["valid"])
    def test_attempts_exceed_cap(self):
        e=entry("sync",0,max_attempts_observed=6)
        out=self.v(fix(reg([e]))); self.assertTrue(any("attempts_exceed_cap" in x for x in out["errors"]))
    def test_bad_strategy(self):
        e=entry("sync",0,backoff_strategy="immediate")
        out=self.v(fix(reg([e]))); self.assertTrue(any("backoff_strategy" in x for x in out["errors"]))
    def test_bool_not_int(self):
        e=entry("sync",0,failed_jobs=True)
        out=self.v(fix(reg([e]))); self.assertTrue(any("failed_must_be_positive" in x for x in out["errors"]))
    def test_duplicate_id(self):
        entries=[entry("sync",0),entry("decrypt",0,retry_id="retry-sync-0")]
        out=self.v(fix(reg(entries))); self.assertTrue(any("duplicate_retry_id" in x for x in out["errors"]))
    def test_receipt_equals_job(self):
        e=entry("sync",0); e["retry_receipt_hash"]=e["job_hash"]
        out=self.v(fix(reg([e]))); self.assertTrue(any("receipt_equals_job" in x for x in out["errors"]))
    def test_draft_attention(self):
        e=entry("sync",0,status="draft",note="retry register pending")
        out=self.v(fix(reg([e]))); self.assertIn("retry-sync-0", out["attention_ids"])
    def test_draft_note_required(self):
        e=entry("sync",0,status="draft",note=None)
        out=self.v(fix(reg([e]))); self.assertTrue(any("note_required" in x for x in out["errors"]))
    def test_synthetic(self):
        out=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in x for x in out["errors"]))
    def test_price(self):
        out=self.v(reg(price=1)); self.assertTrue(any("price" in x for x in out["errors"]))
    def test_credential_field(self):
        r=reg(); r["entries"][0]["retry_key"]="x"; r["retry_hash"]=m._hash(r)
        out=self.v(r); self.assertTrue(any("credential_fields" in x for x in out["errors"]))
        self.assertNotIn('"x"', json.dumps(out))
    def test_hash_mismatch(self):
        r=reg(); r["min_recovered_pct"]=81
        out=self.v(r); self.assertTrue(any("retry_hash_mismatch" in x for x in out["errors"]))
    def test_public_claim_blocked(self):
        r=reg([entry("sync",0)]); out=self.v(r)
        self.assertTrue(any("public_claim_not_allowed" in x for x in out["errors"]))
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess","os.remove","shutil"):
            self.assertNotIn(bad, src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/retry.json"]),2)
if __name__=="__main__": unittest.main()
