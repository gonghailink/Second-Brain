import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_catalog_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,10,tzinfo=CST)
def entry(i, proof, **kw):
    e={"catalog_id":f"cat-{proof}-001","proof_ref":proof,
       "package_hash":hashlib.sha256(proof.encode()).hexdigest(),
       "location_code":"r2-cold-a","indexed_at":"2026-12-24T23:00:00+08:00",
       "item_count":10+i,"total_bytes":1000+i,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(**kw):
    entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"catalog_version":1,"kind":m.KIND,"register_id":"catalog-2026-12-25",
       "checked_at":"2026-12-25T00:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":4,"declared_missing_proofs":[],"declared_attention":0,
       "public_claim":True,"price":None}
    r.update(kw); r["catalog_hash"]=m._hash(r); return r
def fix(r):
    r["declared_total"]=len(r["entries"])
    r["catalog_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg(entries=[],declared_total=0,declared_missing_proofs=list(m.PROOFS),public_claim=False); fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_catalog_register",o["warnings"])
    def test_missing_proof(self):
        r=reg(); r["entries"]=r["entries"][:3]; r["declared_missing_proofs"]=["version"]; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_duplicate_id(self):
        r=reg(); r["entries"][1]["catalog_id"]=r["entries"][0]["catalog_id"]; fix(r)
        self.assertTrue(any("duplicate_catalog_id" in e for e in self.v(r)["errors"]))
    def test_duplicate_package_hash(self):
        r=reg(); r["entries"][1]["package_hash"]=r["entries"][0]["package_hash"]; fix(r)
        self.assertTrue(any("duplicate_package_hash" in e for e in self.v(r)["errors"]))
    def test_bad_package_hash(self):
        r=reg(); r["entries"][0]["package_hash"]="xyz"; fix(r)
        self.assertTrue(any("bad_package_hash" in e for e in self.v(r)["errors"]))
    def test_bad_location_code_path(self):
        r=reg(); r["entries"][0]["location_code"]="/home/secret"; fix(r)
        self.assertTrue(any("bad_location_code" in e for e in self.v(r)["errors"]))
    def test_bool_item_count(self):
        r=reg(); r["entries"][0]["item_count"]=True; fix(r)
        self.assertTrue(any("bad_item_count" in e for e in self.v(r)["errors"]))
    def test_zero_total_bytes(self):
        r=reg(); r["entries"][0]["total_bytes"]=0; fix(r)
        self.assertTrue(any("bad_total_bytes" in e for e in self.v(r)["errors"]))
    def test_indexed_after_checked(self):
        r=reg(); r["entries"][0]["indexed_at"]="2026-12-25T01:00:00+08:00"; fix(r)
        self.assertTrue(any("indexed_after_checked" in e for e in self.v(r)["errors"]))
    def test_naive_indexed_at(self):
        r=reg(); r["entries"][0]["indexed_at"]="2026-12-24T23:00:00"; fix(r)
        self.assertTrue(any("bad_indexed_at" in e for e in self.v(r)["errors"]))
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
        self.assertIn("catalog_hash_mismatch",self.v(r)["errors"])
    def test_declared_mismatch(self):
        r=reg(declared_attention=2); fix(r)
        self.assertIn("declared_attention_mismatch",self.v(r)["errors"])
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
        for e in r["entries"]: e["indexed_at"]="2026-12-21T23:00:00+08:00"
        fix(r); o=self.v(r); self.assertIn("stale_catalog_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
