import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_offline_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,25,0,30,tzinfo=CST)
CHECKED = "2026-12-25T00:00:00+08:00"
def entry(i, proof, **kw):
    e={"offline_id":f"offline-{proof}-01","proof_ref":proof,"media_kind":"removable_disk",
       "location_class":"offsite_vault","package_hash":hashlib.sha256(proof.encode()).hexdigest(),
       "sealed_at":"2026-12-20T00:00:00+08:00","last_verified_at":"2026-12-24T00:00:00+08:00",
       "verify_interval_days":30,"declared_verify_age_days":1.0,"declared_due":False,
       "network_reachable":False,"status":"sealed","note":None,
       "counts_toward_proof":False,"deletion_executed":False}
    e.update(kw); return e
def register(entries=None, **kw):
    if entries is None: entries=[entry(i,p) for i,p in enumerate(m.PROOFS)]
    r={"offline_version":1,"kind":m.KIND,"register_id":"offline-2026-12-25","checked_at":CHECKED,
       "compiled_by":"deeprhys-chair","verified_by":"sentinel","synthetic":False,"entries":entries,
       "declared_total":len(entries),"declared_missing_proofs":[],"declared_due":0,"declared_attention":0,
       "public_claim":True,"offline_hash":"","price":None}
    r.update(kw); r["offline_hash"]=m._hash(r); return r
def rehash(r):
    r["offline_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def v(self,r): return m.validate(r,now=NOW)
    def test_valid(self):
        o=self.v(register()); self.assertTrue(o["valid"],o); self.assertEqual(o["true_number"],"0/4")
        self.assertFalse(o["flips_true_number"]); self.assertFalse(o["restorable"]); self.assertIsNone(o["price"])
    def test_empty(self):
        o=self.v(register([],declared_missing_proofs=list(m.PROOFS),public_claim=False))
        self.assertFalse(o["valid"]); self.assertIn("no_offline_register",o["warnings"])
    def test_missing_proof(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS[:3])]
        o=self.v(register(es,declared_missing_proofs=["version"],public_claim=False))
        self.assertEqual(o["missing_proofs"],["version"]); self.assertFalse(o["valid"])
    def test_network_reachable_rejected_and_uncovered(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["network_reachable"]=True
        o=self.v(register(es,declared_missing_proofs=["sync"],public_claim=False))
        self.assertFalse(o["valid"]); self.assertEqual(o["missing_proofs"],["sync"])
        self.assertTrue(any("network_reachable" in e for e in o["errors"]))
    def test_due_uncovered(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]
        es[1].update(last_verified_at="2026-11-01T00:00:00+08:00",sealed_at="2026-10-01T00:00:00+08:00",
                     declared_verify_age_days=54.0,declared_due=True)
        o=self.v(register(es,declared_missing_proofs=["decrypt"],declared_due=1,public_claim=False))
        self.assertEqual(o["due_ids"],["offline-decrypt-01"]); self.assertEqual(o["missing_proofs"],["decrypt"])
    def test_due_boundary_equal_interval_not_due(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]
        es[0].update(last_verified_at="2026-11-25T00:00:00+08:00",sealed_at="2026-11-20T00:00:00+08:00",
                     declared_verify_age_days=30.0,declared_due=False)
        self.assertTrue(self.v(register(es))["valid"])
    def test_declared_age_lie(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["declared_verify_age_days"]=0.0
        o=self.v(register(es)); self.assertTrue(any("declared_verify_age" in e for e in o["errors"]))
    def test_declared_due_lie(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["declared_due"]=True
        o=self.v(register(es)); self.assertTrue(any("declared_due_mismatch" in e for e in o["errors"]))
    def test_bad_media_and_location(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["media_kind"]="usb_stick"; es[1]["location_class"]="home_address"
        o=self.v(register(es)); self.assertTrue(any("media_kind" in e for e in o["errors"]))
        self.assertTrue(any("location_class" in e for e in o["errors"]))
    def test_duplicate_id_and_hash(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]
        es[1]["offline_id"]=es[0]["offline_id"]; es[2]["package_hash"]=es[0]["package_hash"]
        o=self.v(register(es)); self.assertTrue(any("duplicate_offline_id" in e for e in o["errors"]))
        self.assertTrue(any("duplicate_package_hash" in e for e in o["errors"]))
    def test_bad_hash(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["package_hash"]="xyz"
        o=self.v(register(es)); self.assertTrue(any("bad_package_hash" in e for e in o["errors"]))
    def test_interval_bounds_bool(self):
        for bad in (0,366,True,"30"):
            es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["verify_interval_days"]=bad
            o=self.v(register(es)); self.assertTrue(any("verify_interval" in e for e in o["errors"]),bad)
    def test_verified_before_sealed_and_after_checked(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]
        es[0]["last_verified_at"]="2026-12-19T00:00:00+08:00"; es[0]["declared_verify_age_days"]=6.0
        es[1]["last_verified_at"]="2026-12-26T00:00:00+08:00"
        o=self.v(register(es)); self.assertTrue(any("verified_before_sealed" in e for e in o["errors"]))
        self.assertTrue(any("verified_after_checked" in e for e in o["errors"]))
    def test_naive_datetime_rejected(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["sealed_at"]="2026-12-20T00:00:00"
        o=self.v(register(es)); self.assertTrue(any("bad_sealed_at" in e for e in o["errors"]))
    def test_draft_attention_note_required(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0].update(status="draft",note=None)
        o=self.v(register(es,declared_missing_proofs=["sync"],declared_attention=1,public_claim=False))
        self.assertEqual(o["attention_ids"],["offline-sync-01"])
        self.assertTrue(any("note_required" in e for e in o["errors"]))
    def test_sealed_note_rejected(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]; es[0]["note"]="hi"
        o=self.v(register(es)); self.assertTrue(any("sealed_must_not_have_note" in e for e in o["errors"]))
    def test_counts_and_deletion_must_be_false(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS)]
        es[0]["counts_toward_proof"]=True; es[1]["deletion_executed"]=True
        o=self.v(register(es)); self.assertFalse(o["valid"])
    def test_synthetic_and_price(self):
        self.assertFalse(self.v(register(synthetic=True))["valid"])
        self.assertFalse(self.v(register(price=1))["valid"])
    def test_credential_field_rejected_no_echo(self):
        r=register(); r["entries"][0]["api_key"]="should-not-echo"; rehash(r)
        o=self.v(r); self.assertFalse(o["valid"]); self.assertNotIn("should-not-echo",json.dumps(o))
    def test_hash_tamper(self):
        r=register(); r["declared_total"]=99
        o=self.v(r); self.assertTrue(any("offline_hash_mismatch" in e for e in o["errors"]))
    def test_declared_counts_mismatch(self):
        o=self.v(register(declared_due=3)); self.assertTrue(any("declared_due_mismatch" in e for e in o["errors"]))
    def test_public_claim_gate(self):
        es=[entry(i,p) for i,p in enumerate(m.PROOFS[:2])]
        o=self.v(register(es,declared_missing_proofs=["keep2","version"],public_claim=True))
        self.assertTrue(any("public_claim_not_allowed" in e for e in o["errors"]))
    def test_compiler_equals_verifier(self):
        o=self.v(register(verified_by="deeprhys-chair"))
        self.assertTrue(any("compiler_equals_verifier" in e for e in o["errors"]))
    def test_stale_register_warning(self):
        o=m.validate(register(),now=NOW+timedelta(hours=40))
        self.assertIn("stale_offline_register",o["warnings"]); self.assertFalse(o["valid"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
