import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_retention_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,24,23,55,tzinfo=CST)
def entry(rid,proof,**kw):
    e={"retention_id":rid,"proof_ref":proof,"retain_days":90,"min_generations":2,
       "current_generations":3,"oldest_age_days":30,"legal_hold":False,"hold_reason":None,
       "expiry_action":"flag_for_review","reviewed_at":"2026-12-24T20:00:00+08:00",
       "status":"sealed","note":None,"counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def register(entries=None,**kw):
    if entries is None:
        entries=[entry(f"ret-{p}-1",p) for p in m.PROOFS]
    r={"retention_version":1,"kind":m.KIND,"register_id":"retention-2026-12-24",
       "checked_at":"2026-12-24T23:00:00+08:00","compiled_by":"liudi-seat",
       "verified_by":"deeprhys-chair","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],
       "declared_over_retained":0,"declared_under_generation":0,
       "declared_attention":0,"declared_stale":0,"public_claim":True,
       "retention_hash":"","price":None}
    r.update(kw); r["retention_hash"]=m._hash(r); return r
def fix(r):
    r["retention_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        out=self.v(register()); self.assertTrue(out["valid"],out)
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["restorable"])
        self.assertFalse(out["flips_true_number"]); self.assertIsNone(out["price"])
    def test_empty(self):
        out=self.v(register([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(out["valid"]); self.assertIn("no_retention_register",out["warnings"])
    def test_missing_proof(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS[:3]]
        out=self.v(register(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(out["missing_proofs"],["version"]); self.assertFalse(out["valid"])
    def test_over_retained(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]
        es[0]["oldest_age_days"]=120
        out=self.v(register(es,declared_over_retained=1,public_claim=False))
        self.assertEqual(out["over_retained_ids"],["ret-sync-1"])
    def test_legal_hold_exempts_over(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]
        es[0].update(oldest_age_days=999,legal_hold=True,hold_reason="争议保全")
        self.assertTrue(self.v(register(es))["valid"])
    def test_hold_reason_required(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[0]["legal_hold"]=True
        out=self.v(register(es,public_claim=False))
        self.assertTrue(any("hold_reason_required" in e for e in out["errors"]))
    def test_hold_reason_must_be_null(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[0]["hold_reason"]="x"
        out=self.v(register(es,public_claim=False))
        self.assertTrue(any("hold_reason_must_be_null" in e for e in out["errors"]))
    def test_delete_action_rejected(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[0]["expiry_action"]="auto_delete"
        out=self.v(register(es,public_claim=False))
        self.assertTrue(any("bad_expiry_action" in e for e in out["errors"]))
    def test_under_generation(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[1]["current_generations"]=1
        out=self.v(register(es,declared_under_generation=1,public_claim=False))
        self.assertEqual(out["under_generation_ids"],["ret-decrypt-1"])
    def test_min_generations_floor(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[0]["min_generations"]=1
        out=self.v(register(es,public_claim=False))
        self.assertTrue(any("bad_min_generations" in e for e in out["errors"]))
    def test_retain_bounds_bool(self):
        for bad in (6,3651,True,"90"):
            es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[0]["retain_days"]=bad
            out=self.v(register(es,public_claim=False))
            self.assertTrue(any("bad_retain_days" in e for e in out["errors"]),bad)
    def test_draft_attention_not_cover(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]
        es[3].update(status="draft",note="待核")
        out=self.v(register(es,declared_missing_proofs=["version"],declared_attention=1,public_claim=False))
        self.assertEqual(out["attention_ids"],["ret-version-1"]); self.assertFalse(out["valid"])
    def test_stale_review(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]
        es[0]["reviewed_at"]="2026-11-01T20:00:00+08:00"
        out=self.v(register(es,declared_stale=1,public_claim=False))
        self.assertEqual(out["stale_ids"],["ret-sync-1"])
    def test_duplicate_id(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]; es[1]["retention_id"]="ret-sync-1"
        out=self.v(register(es,public_claim=False))
        self.assertTrue(any("duplicate" in e for e in out["errors"]))
    def test_declared_mismatch(self):
        out=self.v(register(declared_over_retained=2,public_claim=False))
        self.assertIn("declared_over_retained_mismatch",out["errors"])
    def test_hash_tamper(self):
        r=register(); r["entries"][0]["retain_days"]=91
        self.assertIn("retention_hash_mismatch",self.v(r)["errors"])
    def test_synthetic_price_claim(self):
        self.assertIn("synthetic_not_counted",self.v(register(synthetic=True,public_claim=False))["errors"])
        self.assertIn("price_must_be_null",self.v(register(price=1,public_claim=False))["errors"])
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS[:2]]
        out=self.v(register(es,declared_missing_proofs=["keep2","version"]))
        self.assertIn("public_claim_not_allowed",out["errors"])
    def test_credential_rejected_no_echo(self):
        r=register(); r["entries"][0]["api_key"]="should-not-echo"; fix(r)
        out=self.v(r)
        self.assertTrue(any(e.startswith("credential_fields:") for e in out["errors"]))
        self.assertNotIn("should-not-echo",str(out))
    def test_counts_deletion_must_false(self):
        es=[entry(f"ret-{p}-1",p) for p in m.PROOFS]
        es[0]["counts_toward_proof"]=True; es[1]["deletion_executed"]=True
        out=self.v(register(es,public_claim=False))
        self.assertTrue(any("counts_toward_proof" in e for e in out["errors"]))
        self.assertTrue(any("deletion_executed" in e for e in out["errors"]))
    def test_compiler_verifier(self):
        out=self.v(register(verified_by="liudi-seat",public_claim=False))
        self.assertIn("compiler_equals_verifier",out["errors"])
    def test_main_dry_run(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
