import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_portability_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
def entry(i, proof, **kw):
    e={"port_id":f"port-{proof}-001","proof_ref":proof,
       "package_hash":hashlib.sha256(("pkg-"+proof).encode()).hexdigest(),
       "reader_hash":hashlib.sha256(("reader-"+proof).encode()).hexdigest(),
       "format_code":"tar-zst","format_version":1,
       "independent_reader":True,"vendor_lock":False,"export_complete":True,
       "verified_at":"2026-12-24T23:00:00+08:00",
       "status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(**kw):
    entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"portability_version":1,"kind":m.KIND,"register_id":"portability-2026-12-25",
       "checked_at":"2026-12-25T00:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":4,"declared_missing_proofs":[],"declared_attention":0,
       "declared_locked":0,"public_claim":True,"price":None}
    r.update(kw); r["portability_hash"]=m._hash(r); return r
def fix(r):
    r["declared_total"]=len(r["entries"])
    r["portability_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"])
        self.assertFalse(o["flips_true_number"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg(entries=[],declared_total=0,declared_missing_proofs=list(m.PROOFS),public_claim=False); fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_portability_register",o["warnings"])
    def test_missing_proof(self):
        r=reg(); r["entries"]=r["entries"][:3]; r["declared_missing_proofs"]=["version"]; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_proprietary_format_rejected_and_locked(self):
        r=reg(); r["entries"][0]["format_code"]="vendor-proprietary"
        r["declared_missing_proofs"]=["sync"]; r["declared_locked"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertTrue(any("proprietary_or_unknown_format" in e for e in o["errors"]))
        self.assertTrue(any("sealed_but_locked" in e for e in o["errors"])); self.assertEqual(len(o["locked_ids"]),1)
    def test_vendor_lock_not_cover(self):
        r=reg(); r["entries"][1]["vendor_lock"]=True
        r["declared_missing_proofs"]=["decrypt"]; r["declared_locked"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["decrypt"]); self.assertEqual(len(o["locked_ids"]),1)
    def test_no_independent_reader_not_cover(self):
        r=reg(); r["entries"][2]["independent_reader"]=False
        r["declared_missing_proofs"]=["keep2"]; r["declared_locked"]=1; r["public_claim"]=False; fix(r)
        self.assertEqual(self.v(r)["missing_proofs"],["keep2"])
    def test_export_incomplete_not_cover(self):
        r=reg(); r["entries"][3]["export_complete"]=False
        r["declared_missing_proofs"]=["version"]; r["declared_locked"]=1; r["public_claim"]=False; fix(r)
        self.assertEqual(self.v(r)["missing_proofs"],["version"])
    def test_duplicate_id(self):
        r=reg(); r["entries"][1]["port_id"]=r["entries"][0]["port_id"]; fix(r)
        self.assertTrue(any("duplicate_port_id" in e for e in self.v(r)["errors"]))
    def test_duplicate_package_hash(self):
        r=reg(); r["entries"][1]["package_hash"]=r["entries"][0]["package_hash"]; fix(r)
        self.assertTrue(any("duplicate_package_hash" in e for e in self.v(r)["errors"]))
    def test_reader_hash_equals_package(self):
        r=reg(); r["entries"][0]["reader_hash"]=r["entries"][0]["package_hash"]; fix(r)
        self.assertTrue(any("reader_hash_equals_package_hash" in e for e in self.v(r)["errors"]))
    def test_bool_format_version(self):
        r=reg(); r["entries"][0]["format_version"]=True; fix(r)
        self.assertTrue(any("bad_format_version" in e for e in self.v(r)["errors"]))
    def test_non_bool_vendor_lock(self):
        r=reg(); r["entries"][0]["vendor_lock"]="no"; fix(r)
        self.assertTrue(any("bad_vendor_lock" in e for e in self.v(r)["errors"]))
    def test_verified_after_checked(self):
        r=reg(); r["entries"][0]["verified_at"]="2026-12-25T01:00:00+08:00"; fix(r)
        self.assertTrue(any("verified_after_checked" in e for e in self.v(r)["errors"]))
    def test_naive_verified_at(self):
        r=reg(); r["entries"][0]["verified_at"]="2026-12-24T23:00:00"; fix(r)
        self.assertTrue(any("bad_verified_at" in e for e in self.v(r)["errors"]))
    def test_draft_attention_not_cover(self):
        r=reg(); r["entries"][3].update(status="draft",note="待核")
        r["declared_missing_proofs"]=["version"]; r["declared_attention"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertEqual(len(o["attention_ids"]),1)
    def test_draft_note_required(self):
        r=reg(); r["entries"][0].update(status="invalid",note=None); fix(r)
        self.assertTrue(any("note_required" in e for e in self.v(r)["errors"]))
    def test_sealed_note_forbidden(self):
        r=reg(); r["entries"][0]["note"]="x"; fix(r)
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(r)["errors"]))
    def test_synthetic_rejected(self):
        r=reg(synthetic=True); fix(r)
        self.assertIn("synthetic_not_counted",self.v(r)["errors"])
    def test_price_rejected(self):
        r=reg(price=9); fix(r)
        self.assertIn("price_must_be_null",self.v(r)["errors"])
    def test_credential_field_no_echo(self):
        r=reg(); r["entries"][0]["api_key"]="SHOULD_NOT_ECHO"; fix(r)
        o=self.v(r); self.assertTrue(any("credential_fields" in e for e in o["errors"]))
        self.assertNotIn("SHOULD_NOT_ECHO",json.dumps(o))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        self.assertIn("portability_hash_mismatch",self.v(r)["errors"])
    def test_declared_locked_mismatch(self):
        r=reg(declared_locked=2); fix(r)
        self.assertIn("declared_locked_mismatch",self.v(r)["errors"])
    def test_compiler_equals_verifier(self):
        r=reg(verified_by="deeprhys-chair"); fix(r)
        self.assertIn("compiler_equals_verifier",self.v(r)["errors"])
    def test_public_claim_gate(self):
        r=reg(); r["entries"]=r["entries"][:2]; r["declared_missing_proofs"]=["keep2","version"]; fix(r)
        self.assertIn("public_claim_not_allowed",self.v(r)["errors"])
    def test_counts_toward_proof_must_false(self):
        r=reg(); r["entries"][0]["counts_toward_proof"]=True; fix(r)
        self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in self.v(r)["errors"]))
    def test_stale_register_warning(self):
        r=reg(checked_at="2026-12-22T00:00:00+08:00",public_claim=False)
        for e in r["entries"]: e["verified_at"]="2026-12-21T23:00:00+08:00"
        fix(r); o=self.v(r); self.assertIn("stale_portability_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
