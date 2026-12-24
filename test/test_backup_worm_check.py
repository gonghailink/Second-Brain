import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_worm_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,20,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"worm_id":f"worm-bucket{i}","proof_ref":proof,"bucket_hash":h(f"bucket{i}"),"worm_receipt_hash":h(f"rep{i}"),
       "objects_total":10,"worm_locked_objects":10,"early_delete_blocked":2,"min_lock_days_remaining":365,
       "declared_locked_pct":100.0,"declared_unlocked_pct":0.0,"declared_unlocked_objects":0,
       "measured_at":"2026-12-25T01:20:00+08:00","declared_age_hours":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"worm_version":1,"kind":"backup-worm-register","register_id":"worm-2026-12-25",
       "checked_at":"2026-12-25T02:20:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_locked_pct":90,"max_unlocked_pct":10,"min_blocked_attempts":0,
       "min_lock_days":30,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"worm_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    probe=copy.deepcopy(r); probe["worm_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["worm_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_worm_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_objects_rejected(self):
        out=self.v(reg([entry(0,"sync",objects_total=0,worm_locked_objects=0,early_delete_blocked=0,declared_locked_pct=0,declared_unlocked_pct=100.0,declared_unlocked_objects=0)]))
        self.assertTrue(any("objects_total_must_be_positive" in x for x in out["errors"]),out)
    def test_locked_exceeds_total(self):
        out=self.v(reg([entry(0,"sync",worm_locked_objects=11,declared_locked_pct=110.0,declared_unlocked_pct=-10.0,declared_unlocked_objects=-1)]))
        self.assertTrue(any("locked_exceeds_total" in x for x in out["errors"]),out)
    def test_blocked_exceeds_total(self):
        out=self.v(reg([entry(0,"sync",early_delete_blocked=11)]))
        self.assertTrue(any("blocked_exceeds_total" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_locked_pct=99.0)]))
        self.assertTrue(any("declared_locked_pct_mismatch" in x for x in out["errors"]),out)
    def test_unlocked_hidden_rejected(self):
        out=self.v(reg([entry(0,"sync",worm_locked_objects=9,declared_locked_pct=90.0,declared_unlocked_pct=10.0,declared_unlocked_objects=0)]))
        self.assertTrue(any("declared_unlocked_objects_mismatch" in x for x in out["errors"]),out)
    def test_unlocked_zero_tolerance_unready(self):
        e=entry(0,"sync",worm_locked_objects=9,declared_locked_pct=90.0,declared_unlocked_pct=10.0,declared_unlocked_objects=1)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["worm-bucket0"]); self.assertIn("sync",out["missing_proofs"])
    def test_lock_too_short_unready(self):
        out=self.v(reg([entry(0,"sync",min_lock_days_remaining=29)]))
        self.assertEqual(out["unready_ids"],["worm-bucket0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",min_lock_days_remaining=30)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",worm_locked_objects=True)]))
        self.assertTrue(any("bad_worm_locked_objects" in x for x in out["errors"]),out)
    def test_duplicate_hash_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",bucket_hash=h("bucket0"))]))
        self.assertTrue(any("duplicate_bucket_hash" in x for x in out["errors"]),out)
    def test_receipt_equals_bucket(self):
        out=self.v(reg([entry(0,"sync",worm_receipt_hash=h("bucket0"))]))
        self.assertTrue(any("receipt_equals_bucket" in x for x in out["errors"]),out)
    def test_draft_attention(self):
        e=entry(0,"sync",status="draft",note="worm rollout pending")
        out=self.v(reg([e])); self.assertEqual(out["attention_ids"],["worm-bucket0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_synthetic_not_counted(self):
        out=self.v(reg(synthetic=True)); self.assertTrue(any("synthetic" in x for x in out["errors"]),out)
    def test_credential_field_rejected(self):
        e=entry(0,"sync"); e["worm_key"]="x"
        out=self.v(reg([e])); self.assertTrue(any("credential_fields" in x for x in out["errors"]),out)
        self.assertNotIn("worm_key=x",str(out))
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess"):
            self.assertNotIn(f"import {bad}",src)
    def test_dry_run(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
