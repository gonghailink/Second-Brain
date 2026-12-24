import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_legal_hold_check as m
CST=timezone(timedelta(hours=8)); NOW=datetime(2026,12,25,2,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i,proof,**kw):
    e={"legal_hold_id":f"legal-hold-matter{i}","proof_ref":proof,"matter_hash":h(f"matter{i}"),"legal_hold_receipt_hash":h(f"rep{i}"),
       "total_objects":1000,"held_objects":100,"deletion_blocked_objects":100,
       "released_objects":0,"authorized_releases":0,"overdue_review_objects":0,
       "declared_blocked_pct":100.0,"declared_overdue_pct":0.0,"declared_unauthorized_releases":0,
       "measured_at":"2026-12-25T01:00:00+08:00","declared_age_hours":1,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(entries=None,**kw):
    r={"legal_hold_version":1,"kind":"backup-legal-hold-register","register_id":"legal-hold-2026-12-25",
       "checked_at":"2026-12-25T02:00:00+08:00","compiled_by":"deeprhys-chair","verified_by":"sentinel",
       "synthetic":False,"min_blocked_pct":95,"max_overdue_pct":5,"max_age_hours":24,
       "entries":entries if entries is not None else [entry(i,p) for i,p in enumerate(m.PROOFS)],
       "declared_total":0,"declared_missing_proofs":[],"declared_attention":0,"declared_unready":0,
       "public_claim":False,"legal_hold_hash":"","price":None}
    r.update(kw); r["declared_total"]=len(r["entries"])
    probe=copy.deepcopy(r); probe["legal_hold_hash"]=m._hash(probe)
    out=m.validate(probe,now=NOW)
    if "declared_missing_proofs" not in kw: r["declared_missing_proofs"]=out["missing_proofs"]
    if "declared_attention" not in kw: r["declared_attention"]=len(out["attention_ids"])
    if "declared_unready" not in kw: r["declared_unready"]=len(out["unready_ids"])
    r["legal_hold_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid_four_proofs(self):
        out=self.v(reg()); self.assertTrue(out["valid"],out); self.assertEqual(out["true_number"],"0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_no_register(self):
        out=self.v(reg([])); self.assertFalse(out["valid"]); self.assertIn("no_legal_hold_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        out=self.v(reg([entry(0,"sync")])); self.assertEqual(out["missing_proofs"],["decrypt","keep2","version"])
    def test_zero_held_rejected(self):
        e=entry(0,"sync",held_objects=0,deletion_blocked_objects=0,declared_blocked_pct=0)
        out=self.v(reg([e])); self.assertTrue(any("held_must_be_positive" in x for x in out["errors"]),out)
    def test_zero_total_rejected(self):
        out=self.v(reg([entry(0,"sync",total_objects=0)]))
        self.assertTrue(any("total_must_be_positive" in x for x in out["errors"]),out)
    def test_held_exceeds_total(self):
        out=self.v(reg([entry(0,"sync",total_objects=50)]))
        self.assertTrue(any("held_exceeds_total" in x for x in out["errors"]),out)
    def test_blocked_exceeds_held(self):
        out=self.v(reg([entry(0,"sync",deletion_blocked_objects=101,declared_blocked_pct=101.0)]))
        self.assertTrue(any("deletion_blocked_objects_exceeds_held" in x for x in out["errors"]),out)
    def test_declared_pct_mismatch(self):
        out=self.v(reg([entry(0,"sync",declared_blocked_pct=99.0)]))
        self.assertTrue(any("declared_blocked_pct_mismatch" in x for x in out["errors"]),out)
    def test_unauthorized_release_hidden_rejected(self):
        e=entry(0,"sync",released_objects=3,authorized_releases=1,declared_unauthorized_releases=0)
        out=self.v(reg([e]))
        self.assertTrue(any("declared_unauthorized_releases_mismatch" in x for x in out["errors"]),out)
    def test_unauthorized_release_unready(self):
        e=entry(0,"sync",released_objects=3,authorized_releases=1,declared_unauthorized_releases=2)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["legal-hold-matter0"])
        self.assertIn("sync",out["missing_proofs"])
    def test_authorized_release_covers(self):
        e=entry(0,"sync",released_objects=3,authorized_releases=3,declared_unauthorized_releases=0)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_blocked_below_min_unready(self):
        e=entry(0,"sync",deletion_blocked_objects=90,declared_blocked_pct=90.0)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["legal-hold-matter0"])
    def test_overdue_over_limit_unready(self):
        e=entry(0,"sync",overdue_review_objects=10,declared_overdue_pct=10.0)
        out=self.v(reg([e])); self.assertEqual(out["unready_ids"],["legal-hold-matter0"])
    def test_boundary_exact_covers(self):
        e=entry(0,"sync",deletion_blocked_objects=95,declared_blocked_pct=95.0,
                overdue_review_objects=5,declared_overdue_pct=5.0)
        out=self.v(reg([e])); self.assertNotIn("sync",out["missing_proofs"]); self.assertEqual(out["unready_ids"],[])
    def test_bool_rejected(self):
        out=self.v(reg([entry(0,"sync",released_objects=True)]))
        self.assertTrue(any("bad_released_objects" in x for x in out["errors"]),out)
    def test_duplicate_hash_rejected(self):
        out=self.v(reg([entry(0,"sync"),entry(1,"decrypt",matter_hash=h("matter0"))]))
        self.assertTrue(any("duplicate_matter_hash" in x for x in out["errors"]),out)
    def test_receipt_equals_matter(self):
        out=self.v(reg([entry(0,"sync",legal_hold_receipt_hash=h("matter0"))]))
        self.assertTrue(any("receipt_equals_matter" in x for x in out["errors"]),out)
    def test_draft_attention_needs_note(self):
        out=self.v(reg([entry(0,"sync",status="draft")]))
        self.assertEqual(out["attention_ids"],["legal-hold-matter0"])
        self.assertTrue(any("note_required" in x for x in out["errors"]),out)
    def test_synthetic_and_price_rejected(self):
        out=self.v(reg(synthetic=True,price=1))
        self.assertIn("synthetic_not_counted",out["errors"]); self.assertIn("price_must_be_null",out["errors"])
    def test_loose_thresholds_rejected(self):
        out=self.v(reg(min_blocked_pct=80)); self.assertIn("bad_min_blocked_pct",out["errors"])
        out=self.v(reg(max_overdue_pct=20)); self.assertIn("bad_max_overdue_pct",out["errors"])
    def test_credential_field_rejected_no_echo(self):
        e=entry(0,"sync"); e["legal_hold_key"]="should-not-echo"
        out=self.v(reg([e])); self.assertTrue(any(x.startswith("credential_fields") for x in out["errors"]),out)
        self.assertNotIn("should-not-echo",json.dumps(out))
    def test_counts_and_deletion_must_be_false(self):
        out=self.v(reg([entry(0,"sync",counts_toward_proof=True,deletion_executed=True)]))
        self.assertTrue(any("counts_toward_proof_must_be_false" in x for x in out["errors"]),out)
        self.assertTrue(any("deletion_executed_must_be_false" in x for x in out["errors"]),out)
    def test_public_claim_gate(self):
        out=self.v(reg([entry(0,"sync")],public_claim=True))
        self.assertIn("public_claim_not_allowed",out["errors"])
        out=self.v(reg(public_claim=True)); self.assertTrue(out["valid"],out)
    def test_hash_tamper_rejected(self):
        r=reg(); r["entries"][0]["held_objects"]=99
        out=self.v(r); self.assertIn("legal_hold_hash_mismatch",out["errors"])
    def test_no_network_imports(self):
        src=open(m.__file__,encoding="utf-8").read()
        for bad in ("urllib","requests","socket","subprocess"):
            self.assertNotIn(bad,src)
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
