import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_sampling_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 25, 0, 30, tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(proof, n, **kw):
    e = {"sample_id": f"sample-{proof}-{n}", "proof_ref": proof,
         "package_hash": h(f"pkg-{proof}-{n}"), "seed_hash": h(f"seed-{proof}-{n}"),
         "population_size": 1000, "sample_size": 100, "defective_count": 1,
         "declared_defect_rate": 0.01, "max_defect_rate": 0.02, "min_sample_size": 50,
         "sampled_at": "2026-12-25T00:10:00+08:00", "status": "sealed", "note": None,
         "counts_toward_proof": False, "deletion_executed": False}
    e.update(kw); return e
def register(entries=None, **kw):
    if entries is None:
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
    reg = {"sampling_version": 1, "kind": m.KIND, "register_id": "sampling-2026-12-25",
           "checked_at": "2026-12-25T00:20:00+08:00", "compiled_by": "liudi-seat",
           "verified_by": "sentinel", "synthetic": False, "entries": entries,
           "declared_total": len(entries), "declared_missing_proofs": [],
           "declared_attention": 0, "declared_undersampled": 0, "declared_over_defect": 0,
           "public_claim": False, "sampling_hash": "", "price": None}
    reg.update(kw)
    reg["sampling_hash"] = m._hash(reg)
    return reg
def reseal(reg):
    reg["sampling_hash"] = m._hash(reg); return reg
class SamplingCheckTest(unittest.TestCase):
    def test_valid_four_proofs(self):
        out = m.validate(register(), now=NOW)
        self.assertTrue(out["valid"], out)
        self.assertEqual(out["true_number"], "0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"])
        self.assertIsNone(out["price"])
    def test_empty_register(self):
        reg = register([], declared_missing_proofs=list(m.PROOFS))
        out = m.validate(reg, now=NOW)
        self.assertFalse(out["valid"]); self.assertIn("no_sampling_register", out["warnings"])
        self.assertEqual(out["missing_proofs"], list(m.PROOFS))
    def test_missing_proof_named(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS[:3])]
        reg = register(entries, declared_missing_proofs=["version"])
        out = m.validate(reg, now=NOW)
        self.assertEqual(out["missing_proofs"], ["version"]); self.assertFalse(out["valid"])
    def test_undersampled_not_cover(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, sample_size=10, defective_count=0, declared_defect_rate=0.0)
        reg = register(entries, declared_missing_proofs=["sync"], declared_undersampled=1)
        out = m.validate(reg, now=NOW)
        self.assertIn("sync", out["missing_proofs"])
        self.assertEqual(out["undersampled_ids"], ["sample-sync-0"])
        self.assertTrue(any("sealed_but_undersampled" in e for e in out["errors"]))
    def test_over_defect_not_cover(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[1] = entry("decrypt", 1, defective_count=5, declared_defect_rate=0.05)
        reg = register(entries, declared_missing_proofs=["decrypt"], declared_over_defect=1)
        out = m.validate(reg, now=NOW)
        self.assertIn("decrypt", out["missing_proofs"])
        self.assertEqual(out["over_defect_ids"], ["sample-decrypt-1"])
    def test_declared_rate_recomputed(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, declared_defect_rate=0.0)
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("declared_defect_rate_mismatch" in e for e in out["errors"]))
    def test_sample_exceeds_population(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, population_size=50)
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("sample_exceeds_population" in e for e in out["errors"]))
    def test_defective_exceeds_sample(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, defective_count=101, declared_defect_rate=1.0)
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("defective_exceeds_sample" in e for e in out["errors"]))
    def test_bool_rejected(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, sample_size=True)
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("bad_sample_size" in e for e in out["errors"]))
    def test_duplicate_seed_and_package(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[1] = entry("decrypt", 1, seed_hash=entries[0]["seed_hash"],
                           package_hash=entries[0]["package_hash"])
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("duplicate_seed_hash" in e for e in out["errors"]))
        self.assertTrue(any("duplicate_package_hash" in e for e in out["errors"]))
    def test_seed_equals_package(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, seed_hash=entries[0]["package_hash"])
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("seed_hash_equals_package_hash" in e for e in out["errors"]))
    def test_draft_attention_note_required(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries.append(entry("sync", 9, status="draft", note=None))
        reg = register(entries, declared_attention=1)
        out = m.validate(reg, now=NOW)
        self.assertEqual(out["attention_ids"], ["sample-sync-9"])
        self.assertTrue(any("note_required" in e for e in out["errors"]))
    def test_sealed_note_forbidden(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, note="oops")
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("sealed_must_not_have_note" in e for e in out["errors"]))
    def test_synthetic_and_price_rejected(self):
        out = m.validate(register(synthetic=True, price=15), now=NOW)
        self.assertIn("synthetic_not_counted", out["errors"])
        self.assertIn("price_must_be_null", out["errors"])
    def test_compiler_equals_verifier(self):
        out = m.validate(register(verified_by="liudi-seat"), now=NOW)
        self.assertIn("compiler_equals_verifier", out["errors"])
    def test_hash_tamper_detected(self):
        reg = register(); reg["entries"][0]["defective_count"] = 0
        reg["entries"][0]["declared_defect_rate"] = 0.0
        out = m.validate(reg, now=NOW)
        self.assertIn("sampling_hash_mismatch", out["errors"])
    def test_credential_field_rejected_no_echo(self):
        reg = register(); reg["entries"][0]["api_key"] = "should-not-echo"
        reseal(reg); out = m.validate(reg, now=NOW)
        self.assertTrue(any(e.startswith("credential_fields:") for e in out["errors"]))
        self.assertNotIn("should-not-echo", json.dumps(out))
    def test_public_claim_gate(self):
        self.assertTrue(m.validate(register(public_claim=True), now=NOW)["valid"])
        reg = register([], declared_missing_proofs=list(m.PROOFS), public_claim=True)
        out = m.validate(reg, now=NOW)
        self.assertIn("public_claim_not_allowed", out["errors"])
    def test_stale_register_warning(self):
        reg = register(checked_at="2026-12-23T00:20:00+08:00")
        for e in reg["entries"]: e["sampled_at"] = "2026-12-23T00:10:00+08:00"
        reseal(reg); out = m.validate(reg, now=NOW)
        self.assertIn("stale_sampling_register", out["warnings"]); self.assertFalse(out["valid"])
    def test_sampled_after_checked(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, sampled_at="2026-12-25T00:25:00+08:00")
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("sampled_after_checked" in e for e in out["errors"]))
    def test_declared_counts_mismatch(self):
        reg = register(declared_total=99, declared_undersampled=2)
        out = m.validate(reg, now=NOW)
        self.assertIn("declared_total_mismatch", out["errors"])
        self.assertIn("declared_undersampled_mismatch", out["errors"])
    def test_counts_toward_proof_must_be_false(self):
        entries = [entry(p, i) for i, p in enumerate(m.PROOFS)]
        entries[0] = entry("sync", 0, counts_toward_proof=True, deletion_executed=True)
        out = m.validate(register(entries), now=NOW)
        self.assertTrue(any("counts_toward_proof_must_be_false" in e for e in out["errors"]))
        self.assertTrue(any("deletion_executed_must_be_false" in e for e in out["errors"]))
    def test_main_no_args(self):
        self.assertEqual(m.main([]), 1)
    def test_main_unreadable(self):
        self.assertEqual(m.main(["/nonexistent/sampling.json"]), 2)
if __name__ == "__main__":
    unittest.main()
