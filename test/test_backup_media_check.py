import hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_media_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,10,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, **kw):
    e={"media_id":f"med-{proof}-001","proof_ref":proof,
       "package_hash":h(f"pkg-{proof}"),"serial_hash":h(f"serial-{proof}"),
       "media_type":"ssd","rated_write_cycles":1000,"used_write_cycles":200,
       "declared_wear_pct":20.0,"installed_at":"2025-12-25T00:00:00+08:00",
       "declared_age_days":365,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def reg(**kw):
    entries=[entry(p) for p in m.PROOFS]
    r={"media_version":1,"kind":m.KIND,"register_id":"media-2026-12-25",
       "checked_at":"2026-12-25T00:00:00+08:00","compiled_by":"deeprhys-chair",
       "verified_by":"sentinel","synthetic":False,"max_wear_pct":80,
       "max_age_days":1095,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_attention":0,
       "declared_worn":0,"declared_aged":0,"public_claim":True,"price":None}
    r.update(kw); r["media_hash"]=m._hash(r); return r
def fix(r):
    r["declared_total"]=len(r["entries"])
    r["media_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(reg()); self.assertTrue(o["valid"],o)
        self.assertEqual(o["true_number"],"0/4"); self.assertFalse(o["restorable"]); self.assertFalse(o["flips_true_number"]); self.assertIsNone(o["price"])
    def test_empty(self):
        r=reg(entries=[],declared_total=0,declared_missing_proofs=list(m.PROOFS),public_claim=False); fix(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertIn("no_media_register",o["warnings"])
    def test_missing_proof(self):
        r=reg(); r["entries"]=[e for e in r["entries"] if e["proof_ref"]!="version"]
        r["declared_missing_proofs"]=["version"]; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_worn_not_cover(self):
        r=reg(); r["entries"][0].update(used_write_cycles=900,declared_wear_pct=90.0)
        r["declared_missing_proofs"]=["sync"]; r["declared_worn"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["worn_ids"],["med-sync-001"]); self.assertIn("sync",o["missing_proofs"])
    def test_wear_at_limit_covers(self):
        r=reg(); r["entries"][0].update(used_write_cycles=800,declared_wear_pct=80.0); fix(r)
        self.assertTrue(self.v(r)["valid"],self.v(r))
    def test_wear_over_100_worn(self):
        r=reg(); r["entries"][0].update(used_write_cycles=1500,declared_wear_pct=150.0)
        r["declared_missing_proofs"]=["sync"]; r["declared_worn"]=1; r["public_claim"]=False; fix(r)
        self.assertEqual(self.v(r)["worn_ids"],["med-sync-001"])
    def test_declared_wear_mismatch(self):
        r=reg(); r["entries"][0]["declared_wear_pct"]=5.0; fix(r)
        self.assertTrue(any("declared_wear_pct_mismatch" in e for e in self.v(r)["errors"]))
    def test_aged_not_cover(self):
        r=reg(max_age_days=365); r["entries"][0].update(installed_at="2025-12-24T00:00:00+08:00",declared_age_days=366)
        r["declared_missing_proofs"]=["sync"]; r["declared_aged"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["aged_ids"],["med-sync-001"]); self.assertIn("sync",o["missing_proofs"])
    def test_declared_age_mismatch(self):
        r=reg(); r["entries"][0]["declared_age_days"]=10; fix(r)
        self.assertTrue(any("declared_age_days_mismatch" in e for e in self.v(r)["errors"]))
    def test_bad_media_type(self):
        r=reg(); r["entries"][0]["media_type"]="cloud"; fix(r)
        self.assertTrue(any("bad_media_type" in e for e in self.v(r)["errors"]))
    def test_bool_cycles(self):
        r=reg(); r["entries"][0]["rated_write_cycles"]=True; fix(r)
        self.assertTrue(any("bad_rated_write_cycles" in e for e in self.v(r)["errors"]))
        r=reg(); r["entries"][0]["used_write_cycles"]=False; fix(r)
        self.assertTrue(any("bad_used_write_cycles" in e for e in self.v(r)["errors"]))
    def test_zero_rated(self):
        r=reg(); r["entries"][0]["rated_write_cycles"]=0; fix(r)
        self.assertTrue(any("bad_rated_write_cycles" in e for e in self.v(r)["errors"]))
    def test_duplicate_serial(self):
        r=reg(); r["entries"][1]["serial_hash"]=r["entries"][0]["serial_hash"]; fix(r)
        self.assertTrue(any("duplicate_serial_hash" in e for e in self.v(r)["errors"]))
    def test_serial_equals_package(self):
        r=reg(); r["entries"][0]["serial_hash"]=r["entries"][0]["package_hash"]; fix(r)
        self.assertTrue(any("serial_equals_package" in e for e in self.v(r)["errors"]))
    def test_duplicate_id_and_package(self):
        r=reg(); r["entries"][1]["media_id"]=r["entries"][0]["media_id"]; fix(r)
        self.assertTrue(any("duplicate_media_id" in e for e in self.v(r)["errors"]))
        r=reg(); r["entries"][1]["package_hash"]=r["entries"][0]["package_hash"]; fix(r)
        self.assertTrue(any("duplicate_package_hash" in e for e in self.v(r)["errors"]))
    def test_bad_max_wear(self):
        for bad in (0,100,True):
            r=reg(max_wear_pct=bad); fix(r)
            self.assertIn("bad_max_wear_pct",self.v(r)["errors"])
    def test_bad_max_age(self):
        for bad in (29,3651,True):
            r=reg(max_age_days=bad); fix(r)
            self.assertIn("bad_max_age_days",self.v(r)["errors"])
    def test_installed_after_checked(self):
        r=reg(); r["entries"][0].update(installed_at="2026-12-25T01:00:00+08:00",declared_age_days=0); fix(r)
        self.assertTrue(any("installed_after_checked" in e for e in self.v(r)["errors"]))
    def test_naive_installed_at(self):
        r=reg(); r["entries"][0]["installed_at"]="2025-12-25T00:00:00"; fix(r)
        self.assertTrue(any("bad_installed_at" in e for e in self.v(r)["errors"]))
    def test_draft_attention_not_cover(self):
        r=reg(); r["entries"][3].update(status="draft",note="待核")
        r["declared_missing_proofs"]=["version"]; r["declared_attention"]=1; r["public_claim"]=False; fix(r)
        o=self.v(r); self.assertEqual(o["missing_proofs"],["version"]); self.assertEqual(o["attention_ids"],["med-version-001"])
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
        self.assertIn("media_hash_mismatch",self.v(r)["errors"])
    def test_declared_worn_mismatch(self):
        r=reg(declared_worn=2); fix(r)
        self.assertIn("declared_worn_mismatch",self.v(r)["errors"])
    def test_compiler_equals_verifier(self):
        r=reg(verified_by="deeprhys-chair"); fix(r)
        self.assertIn("compiler_equals_verifier",self.v(r)["errors"])
    def test_public_claim_gate(self):
        r=reg(); r["entries"]=r["entries"][:2]; r["declared_missing_proofs"]=["keep2","version"]; fix(r)
        self.assertIn("public_claim_not_allowed",self.v(r)["errors"])
    def test_counts_and_deletion_must_false(self):
        r=reg(); r["entries"][0]["counts_toward_proof"]=True; fix(r)
        self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in self.v(r)["errors"]))
        r=reg(); r["entries"][0]["deletion_executed"]=True; fix(r)
        self.assertTrue(any("deletion_executed_must_be_false" in e for e in self.v(r)["errors"]))
    def test_stale_register_warning(self):
        r=reg(checked_at="2026-12-22T00:00:00+08:00",public_claim=False)
        for e in r["entries"]: e["declared_age_days"]=362
        fix(r); o=self.v(r); self.assertIn("stale_media_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
