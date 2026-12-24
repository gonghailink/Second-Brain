import copy, hashlib, unittest
from junshi_encryption_check import check_registry, registry_digest, main, GATES

def entry(i, gate):
    return {"entry_id": f"junshi-enc-{i}", "gate": gate,
            "artifact_ref": f"gate-{gate}-artifact-v1", "scope": "both",
            "algorithm": "AES-256-GCM", "key_bits": 256, "kdf": "argon2id",
            "key_custodian": "deeprhys-chair",
            "nonce_hash": hashlib.sha256(f"nonce-{i}".encode()).hexdigest(),
            "rotated_at": "2026-12-01T00:00:00+08:00",
            "rotation_due_at": "2027-06-01T00:00:00+08:00",
            "plaintext_stored": False, "tls_version": "1.3",
            "status": "active", "recorded_by": "liudi-seat",
            "verified_by": "sentinel",
            "recorded_at": "2026-12-20T00:00:00+08:00",
            "retired_reason": None, "contains_answer_key": False,
            "contains_sealed_content": False}

def reg(entries=None):
    entries = entries if entries is not None else [entry(i+1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(entries),
              "active": sum(e["status"] == "active" for e in entries),
              "retired": sum(e["status"] == "retired" for e in entries),
              "proposed": sum(e["status"] == "proposed" for e in entries),
              "uncovered": 0, "incomplete": 0, "weak": 0}
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-encryption-1",
         "declared_at": "2026-12-24T00:00:00+08:00", "declared_by": "deeprhys-chair",
         "entries": entries, "declared_counts": counts, "registry_hash": "",
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r)
    return r

def mutate(fn):
    r = reg(); fn(r["entries"][0]); r["registry_hash"] = registry_digest(r); return r

class T(unittest.TestCase):
    def test_valid(self):
        r = check_registry(reg())
        self.assertEqual(r["status"], "valid"); self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/31"); self.assertIsNone(r["price"])
    def test_empty_pending(self):
        r = check_registry(reg([])); self.assertEqual(r["status"], "pending")
        self.assertEqual(len(r["uncovered_gates"]), 8)
    def test_missing_gate(self):
        r = check_registry(reg([entry(i+1, g) for i, g in enumerate(sorted(GATES)[:-1])]))
        self.assertEqual(r["status"], "pending"); self.assertEqual(len(r["uncovered_gates"]), 1)
    def test_weak_never_covers(self):
        r = check_registry(mutate(lambda e: e.update(algorithm="AES-128-GCM", key_bits=128)))
        self.assertEqual(r["status"], "invalid"); self.assertEqual(r["counts"]["weak"], 1)
        self.assertIn("junshi-enc-1", r["incomplete_ids"])
    def test_forbidden_ecb(self):
        r = check_registry(mutate(lambda e: e.update(algorithm="AES-256-ECB")))
        self.assertEqual(r["status"], "invalid")
    def test_key_bits_mismatch(self):
        r = check_registry(mutate(lambda e: e.update(key_bits=128)))
        self.assertEqual(r["status"], "invalid")
    def test_key_bits_bool(self):
        r = check_registry(mutate(lambda e: e.update(key_bits=True)))
        self.assertEqual(r["status"], "invalid")
    def test_plaintext_stored(self):
        r = check_registry(mutate(lambda e: e.update(plaintext_stored=True)))
        self.assertEqual(r["status"], "invalid")
    def test_nonce_reuse(self):
        r = reg(); r["entries"][1]["nonce_hash"] = r["entries"][0]["nonce_hash"]
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_rotation_overdue(self):
        r = check_registry(mutate(lambda e: e.update(rotation_due_at="2026-12-10T00:00:00+08:00")))
        self.assertEqual(r["status"], "invalid")
    def test_rotation_interval_too_long(self):
        r = check_registry(mutate(lambda e: e.update(rotation_due_at="2028-06-01T00:00:00+08:00")))
        self.assertEqual(r["status"], "invalid")
    def test_tls_old(self):
        r = check_registry(mutate(lambda e: e.update(tls_version="1.1")))
        self.assertEqual(r["status"], "invalid")
    def test_at_rest_tls_claim(self):
        r = check_registry(mutate(lambda e: e.update(scope="at_rest")))
        self.assertEqual(r["status"], "invalid")
    def test_at_rest_ok(self):
        r = check_registry(mutate(lambda e: e.update(scope="at_rest", tls_version=None)))
        self.assertEqual(r["status"], "valid")
    def test_weak_kdf(self):
        r = check_registry(mutate(lambda e: e.update(kdf="pbkdf2-sha1")))
        self.assertEqual(r["status"], "invalid")
    def test_custodian_pipeline(self):
        r = check_registry(mutate(lambda e: e.update(key_custodian="junshi-pipeline")))
        self.assertEqual(r["status"], "invalid")
    def test_self_verified(self):
        r = check_registry(mutate(lambda e: e.update(verified_by="liudi-seat")))
        self.assertEqual(r["status"], "invalid")
    def test_proposed_pending(self):
        def f(e): e.update(status="proposed", verified_by=None)
        r = check_registry(mutate(f)); self.assertEqual(r["status"], "pending")
    def test_retired_needs_reason(self):
        r = check_registry(mutate(lambda e: e.update(status="retired")))
        self.assertEqual(r["status"], "invalid")
    def test_duplicate_active_gate(self):
        r = reg(); r["entries"][1]["gate"] = r["entries"][0]["gate"]
        r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_credential_field_rejected_no_echo(self):
        r = reg(); r["entries"][0]["key_material"] = "SHOULD-NOT-ECHO"
        r["registry_hash"] = registry_digest(r)
        out = check_registry(r); self.assertEqual(out["status"], "invalid")
        self.assertNotIn("SHOULD-NOT-ECHO", str(out))
    def test_synthetic_and_flips(self):
        r = reg(); r["synthetic"] = True; r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
        r = reg(); r["flips_true_number"] = True; r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_hash_tamper(self):
        r = reg(); r["entries"][0]["algorithm"] = "ChaCha20-Poly1305"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["active"] = 7; r["registry_hash"] = registry_digest(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_sealed_content_flag(self):
        r = check_registry(mutate(lambda e: e.update(contains_sealed_content=True)))
        self.assertEqual(r["status"], "invalid")
    def test_main_no_arg(self):
        self.assertEqual(main([]), 1)

if __name__ == "__main__":
    unittest.main()
