import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_encryption_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026,12,24,23,0,tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(i, proof, **kw):
    e={"encryption_id":f"enc-{i:03d}","proof_ref":proof,"algorithm":"aes-256-gcm",
       "kdf":"argon2id","kdf_iterations":None,"key_fingerprint":h("key1"),
       "key_age_days":10,"nonce_hash":h(f"nonce{i}"),"ciphertext_hash":h(f"cipher{i}"),
       "plaintext_bytes":1000,"ciphertext_bytes":1028,"declared_overhead_bytes":28,
       "status":"sealed","note":None,"counts_toward_proof":False,
       "deletion_executed":False,"decryption_executed":False}
    e.update(kw); return e
def reg(entries=None, **kw):
    if entries is None:
        entries=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]
    r={"encryption_version":1,"kind":m.KIND,"register_id":"encryption-2026-12-24",
       "checked_at":NOW.isoformat(),"compiled_by":"deeprhys-chair","verified_by":"liudi-seat",
       "synthetic":False,"entries":entries,"declared_total":len(entries),
       "declared_missing_proofs":[],"declared_attention":0,"declared_rotation_due":0,
       "public_claim":False,"encryption_hash":"","price":None}
    r.update(kw); r["encryption_hash"]=m._hash(r); return r
def fix(r):
    r["declared_total"]=len(r["entries"]); r["encryption_hash"]=m._hash(r); return r
class T(unittest.TestCase):
    def test_valid_four_proofs(self):
        out=m.validate(reg(),now=NOW); self.assertTrue(out["valid"],out)
        self.assertEqual(out["true_number"],"0/4"); self.assertFalse(out["flips_true_number"])
        self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_register(self):
        out=m.validate(reg([]),now=NOW); self.assertFalse(out["valid"])
        self.assertIn("no_encryption_register",out["warnings"])
        self.assertEqual(out["missing_proofs"],list(m.PROOFS))
    def test_missing_proof_named(self):
        r=reg([entry(1,"sync")]); r["declared_missing_proofs"]=["decrypt","keep2","version"]; fix(r)
        out=m.validate(r,now=NOW); self.assertIn("decrypt",out["missing_proofs"]); self.assertFalse(out["valid"])
    def test_weak_algorithm_rejected(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]; es[0]["algorithm"]="none"
        r=reg(es); r["declared_missing_proofs"]=["sync"]; fix(r)
        out=m.validate(r,now=NOW); self.assertTrue(any("weak_or_no_encryption" in e for e in out["errors"]))
    def test_nonce_reuse_rejected(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]; es[1]["nonce_hash"]=es[0]["nonce_hash"]
        out=m.validate(reg(es),now=NOW); self.assertTrue(any("nonce_reuse" in e for e in out["errors"]))
    def test_same_key_fingerprint_allowed(self):
        out=m.validate(reg(),now=NOW); self.assertTrue(out["valid"],out)
    def test_overhead_mismatch(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]; es[2]["declared_overhead_bytes"]=0
        out=m.validate(reg(es),now=NOW); self.assertTrue(any("declared_overhead_mismatch" in e for e in out["errors"]))
    def test_ciphertext_smaller(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]
        es[0].update(ciphertext_bytes=900,declared_overhead_bytes=0)
        out=m.validate(reg(es),now=NOW); self.assertTrue(any("ciphertext_smaller" in e for e in out["errors"]))
    def test_pbkdf2_floor(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]
        es[0].update(kdf="pbkdf2-sha256",kdf_iterations=1000)
        out=m.validate(reg(es),now=NOW); self.assertTrue(any("pbkdf2_iterations_too_low" in e for e in out["errors"]))
        es[0]["kdf_iterations"]=600000
        self.assertTrue(m.validate(reg(es),now=NOW)["valid"])
    def test_rotation_due_warning(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]; es[3]["key_age_days"]=120
        r=reg(es); r["declared_rotation_due"]=1; fix(r)
        out=m.validate(r,now=NOW); self.assertFalse(out["valid"])
        self.assertEqual(out["rotation_due_ids"],["enc-004"])
    def test_draft_attention_not_covering(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]
        es[1].update(status="draft",note="待封")
        r=reg(es); r["declared_attention"]=1; r["declared_missing_proofs"]=["decrypt"]; fix(r)
        out=m.validate(r,now=NOW); self.assertIn("decrypt",out["missing_proofs"])
        self.assertEqual(out["attention_ids"],["enc-002"])
    def test_credential_field_rejected_no_echo(self):
        r=reg(); r["entries"][0]["passphrase"]="should-not-echo"; fix(r)
        out=m.validate(r,now=NOW)
        self.assertTrue(any("credential_fields" in e for e in out["errors"]))
        self.assertNotIn("should-not-echo",str(out))
    def test_synthetic_and_price(self):
        out=m.validate(reg(synthetic=True),now=NOW)
        self.assertTrue(any("synthetic" in e for e in out["errors"]))
        out=m.validate(reg(price=1),now=NOW)
        self.assertTrue(any("price_must_be_null" in e for e in out["errors"]))
    def test_bool_not_int(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]; es[0]["key_age_days"]=True
        out=m.validate(reg(es),now=NOW); self.assertTrue(any("bad_key_age_days" in e for e in out["errors"]))
    def test_hash_tamper(self):
        r=reg(); r["declared_total"]=99
        out=m.validate(r,now=NOW); self.assertTrue(any("encryption_hash_mismatch" in e for e in out["errors"]))
    def test_decryption_executed_must_be_false(self):
        es=[entry(i+1,p) for i,p in enumerate(m.PROOFS)]; es[0]["decryption_executed"]=True
        out=m.validate(reg(es),now=NOW)
        self.assertTrue(any("decryption_executed_must_be_false" in e for e in out["errors"]))
    def test_public_claim_gate(self):
        self.assertTrue(m.validate(reg(public_claim=True),now=NOW)["valid"])
        out=m.validate(reg([],public_claim=True),now=NOW)
        self.assertTrue(any("public_claim_not_allowed" in e for e in out["errors"]))
    def test_stale_register(self):
        old=(NOW-timedelta(hours=40)).isoformat()
        out=m.validate(reg(checked_at=old),now=NOW)
        self.assertIn("stale_encryption_register",out["warnings"])
    def test_compiler_equals_verifier(self):
        out=m.validate(reg(verified_by="deeprhys-chair"),now=NOW)
        self.assertTrue(any("compiler_equals_verifier" in e for e in out["errors"]))
    def test_main_no_args(self):
        self.assertEqual(m.main([]),1)
if __name__=="__main__": unittest.main()
