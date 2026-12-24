import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_key_rotation_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,12,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"rotation_id":f"rotation-key{i}","proof_ref":proof,
       "old_key_fingerprint_hash":h(f"old{i}"),"new_key_fingerprint_hash":h(f"new{i}"),
       "objects_total":100,"rewrapped_objects":100,"pending_objects":0,"failed_objects":0,
       "key_age_days":90,"declared_rewrapped_pct":100.0,"declared_failed_pct":0.0,
       "declared_pending_objects":0,"measured_at":"2026-12-25T01:12:00+08:00",
       "declared_age_hours":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"key_rotation_version":1,"kind":"backup-key-rotation-register","register_id":"key-rotation-2026-12-25",
       "checked_at":"2026-12-25T02:12:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_rewrapped_pct":95,"max_failed_pct":5,"max_key_age_days":365,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"key_rotation_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    probe=copy.deepcopy(r); probe["key_rotation_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["key_rotation_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_key_rotation_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_objects_rejected(self):
        out=self.v(reg([entry(0,"sync",objects_total=0,rewrapped_objects=0,declared_rewrapped_pct=0)]))
        self.assertTrue(any("objects_total_must_be_positive" in x for x in out["errors"]),out)
    def test_objects_sum_mismatch(self):
        out=self.v(reg([entry(0,"sync",rewrapped_objects=99,declared_rewrapped_pct=99.0)]))
        self.assertTrue(any("objects_sum_mismatch" in x for x in out["errors"]),out)
    def test_new_equals_old_rejected(self):
        out=self.v(reg([entry(0,"sync",new_key_fingerprint_hash=h("old0"))]))
        self.assertTrue(any("new_equals_old_fingerprint" in x for x in out["errors"]),out)
    def test_duplicate_fingerprint_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",new_key_fingerprint_hash=h("new0"))]))
        self.assertTrue(any("duplicate_new_key_fingerprint_hash" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_rewrapped_pct=99.0)]))
        self.assertTrue(any("declared_rewrapped_pct_mismatch" in x for x in out["errors"]),out)
    def test_pending_hidden_rejected(self):
        e=entry(0,"sync",rewrapped_objects=99,pending_objects=1,declared_rewrapped_pct=99.0,declared_pending_objects=0)
        out=self.v(reg([e]))
        self.assertTrue(any("declared_pending_objects_mismatch" in x for x in out["errors"]),out)
    def test_pending_unready(self):
        e=entry(0,"sync",rewrapped_objects=99,pending_objects=1,declared_rewrapped_pct=99.0,declared_pending_objects=1)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["rotation-key0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_failed_over_limit_unready(self):
        e=entry(0,"sync",rewrapped_objects=90,failed_objects=10,declared_rewrapped_pct=90.0,declared_failed_pct=10.0)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["rotation-key0"])
    def test_key_age_over_limit_unready(self):
        out=self.v(reg([entry(0,"sync",key_age_days=366)]))
        self.assertEqual(out["unready_ids"],["rotation-key0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",rewrapped_objects=95,failed_objects=5,declared_rewrapped_pct=95.0,
                declared_failed_pct=5.0,key_age_days=365)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",rewrapped_objects=True)]))
        self.assertTrue(any("bad_rewrapped_objects" in x for x in out["errors"]),out)
    def test_draft_attention(self):
        e=entry(0,"sync",status="draft",note="rewrap rollout pending")
        out=self.v(reg([e])); self.assertEqual(out["attention_ids"],["rotation-key0"])
    def test_draft_note_required(self):
        out=self.v(reg([entry(0,"sync",status="draft",note=None)]))
        self.assertTrue(any("note_required" in x for x in out["errors"]),out)
    def test_sealed_note_rejected(self):
        out=self.v(reg([entry(0,"sync",note="oops")]))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in out["errors"]),out)
    def test_synthetic_rejected(self):
        out=self.v(reg(synthetic=True))
        self.assertTrue(any("synthetic_not_counted" in x for x in out["errors"]),out)
    def test_credential_field_rejected(self):
        e=entry(0,"sync"); e["key_material"]="x"
        out=self.v(reg([e]))
        self.assertTrue(any("credential_fields" in x for x in out["errors"]),out)
        self.assertNotIn('"x"',json.dumps(out))
    def test_hash_tamper_rejected(self):
        r=reg(); r["entries"][0]["key_age_days"]=91
        out=self.v(r); self.assertTrue(any("key_rotation_hash_mismatch" in x for x in out["errors"]),out)
    def test_public_claim_blocked_when_missing(self):
        out=self.v(reg([entry(0,"sync")],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in x for x in out["errors"]),out)
    def test_counts_toward_proof_must_be_false(self):
        out=self.v(reg([entry(0,"sync",counts_toward_proof=True)]))
        self.assertTrue(any("counts_toward_proof_must_be_false" in x for x in out["errors"]),out)
    def test_loose_threshold_rejected(self):
        out=self.v(reg(min_rewrapped_pct=80))
        self.assertTrue(any("bad_min_rewrapped_pct" in x for x in out["errors"]),out)
    def test_stale_register_warned(self):
        r=reg(checked_at="2026-12-23T02:12:00+08:00")
        out=self.v(r); self.assertIn("stale_key_rotation_register",out["warnings"])
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
