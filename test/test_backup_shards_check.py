import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_shards_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 23, 0, tzinfo=CST)
def phash(seed): return hashlib.sha256(seed.encode()).hexdigest()
def entry(proof, idx, total=2, sbytes=None, pbytes=100, status="sealed", note=None, recorded="2026-12-24T22:00:00+08:00", seed=None):
    if sbytes is None: sbytes = 60 if idx == 0 else 40
    return {"shard_id": f"shard-{proof}-{idx}", "proof_ref": proof,
            "package_hash": phash(seed or f"pkg-{proof}"), "shard_index": idx,
            "shard_total": total, "shard_bytes": sbytes, "package_bytes": pbytes,
            "recorded_at": recorded, "status": status, "note": note,
            "counts_toward_proof": False, "deletion_executed": False}
def register(entries=None, **over):
    if entries is None:
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
    reg = {"shards_version": 1, "kind": m.KIND, "register_id": "shards-2026-12-24",
           "checked_at": "2026-12-24T23:00:00+08:00", "compiled_by": "liudi-seat",
           "verified_by": "deeprhys-chair", "synthetic": False, "entries": entries,
           "declared_total": len(entries), "declared_missing_proofs": [],
           "declared_incomplete_packages": 0, "declared_attention": 0,
           "declared_stale": 0, "public_claim": True, "price": None}
    reg.update(over)
    reg["shards_hash"] = m._hash(reg)
    return reg
def fix_declared(reg):
    out = m.validate({**reg, "shards_hash": "x"}, now=NOW)
    reg["declared_total"] = len(reg["entries"])
    reg["declared_missing_proofs"] = out["missing_proofs"]
    reg["declared_incomplete_packages"] = len(out["incomplete_packages"])
    reg["declared_attention"] = len(out["attention_ids"])
    reg["declared_stale"] = len(out["stale_ids"])
    reg["shards_hash"] = m._hash(reg)
    return reg
class ShardsTest(unittest.TestCase):
    def v(self, reg): return m.validate(reg, now=NOW)
    def test_complete_four_proofs_valid(self):
        out = self.v(register())
        self.assertTrue(out["valid"], out)
        self.assertEqual(out["true_number"], "0/4")
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"])
        self.assertIsNone(out["price"])
    def test_empty_register(self):
        reg = fix_declared(register(entries=[], public_claim=False))
        out = self.v(reg)
        self.assertFalse(out["valid"]); self.assertIn("no_shards_register", out["warnings"])
        self.assertEqual(out["missing_proofs"], list(m.PROOFS))
    def test_missing_one_shard_incomplete(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1) if not (p == "sync" and i == 1)]
        reg = fix_declared(register(entries=entries, public_claim=False))
        out = self.v(reg)
        self.assertFalse(out["valid"]); self.assertIn("sync", out["missing_proofs"])
        self.assertEqual(len(out["incomplete_packages"]), 1)
        self.assertIn("missing1", out["incomplete_packages"][0])
    def test_duplicate_shard_index(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        dup = entry("sync", 0); dup["shard_id"] = "shard-sync-dup"
        reg = fix_declared(register(entries=entries + [dup], public_claim=False))
        self.assertTrue(any("duplicate_shard_index" in e for e in self.v(reg)["errors"]))
    def test_duplicate_shard_id(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[1]["shard_id"] = entries[0]["shard_id"]
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("duplicate_shard_id" in e for e in self.v(reg)["errors"]))
    def test_bytes_sum_mismatch(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["shard_bytes"] = 61
        reg = fix_declared(register(entries=entries, public_claim=False))
        out = self.v(reg)
        self.assertTrue(any("shard_bytes_sum_mismatch" in e for e in out["errors"]))
        self.assertIn("sync", out["missing_proofs"])
    def test_package_proof_mismatch(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[2]["package_hash"] = phash("pkg-sync")
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("package_proof_mismatch" in e for e in self.v(reg)["errors"]))
    def test_package_total_mismatch(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[1]["shard_total"] = 3
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("package_total_mismatch" in e for e in self.v(reg)["errors"]))
    def test_index_out_of_range(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["shard_index"] = 2
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("bad_shard_index" in e for e in self.v(reg)["errors"]))
    def test_bool_not_int(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["shard_total"] = True
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("bad_shard_total" in e for e in self.v(reg)["errors"]))
    def test_bad_package_hash(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["package_hash"] = "XYZ"
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("bad_package_hash" in e for e in self.v(reg)["errors"]))
    def test_draft_not_coverage_attention(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["status"] = "draft"; entries[0]["note"] = "待封"
        reg = fix_declared(register(entries=entries, public_claim=False))
        out = self.v(reg)
        self.assertIn("sync", out["missing_proofs"])
        self.assertEqual(out["attention_ids"], ["shard-sync-0"])
    def test_draft_note_required(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["status"] = "invalid"
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("note_required" in e for e in self.v(reg)["errors"]))
    def test_sealed_note_forbidden(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["note"] = "x"
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("sealed_must_not_have_note" in e for e in self.v(reg)["errors"]))
    def test_stale_sealed(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["recorded_at"] = "2026-12-10T22:00:00+08:00"
        reg = fix_declared(register(entries=entries, public_claim=False))
        out = self.v(reg)
        self.assertEqual(out["stale_ids"], ["shard-sync-0"]); self.assertFalse(out["valid"])
    def test_recorded_after_checked(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["recorded_at"] = "2026-12-24T23:30:00+08:00"
        reg = fix_declared(register(entries=entries, public_claim=False))
        self.assertTrue(any("recorded_after_checked" in e for e in self.v(reg)["errors"]))
    def test_synthetic_rejected(self):
        reg = register(synthetic=True, public_claim=False)
        self.assertIn("synthetic_not_counted", self.v(reg)["errors"])
    def test_price_must_be_null(self):
        reg = register(price=15, public_claim=False)
        self.assertIn("price_must_be_null", self.v(reg)["errors"])
    def test_credential_field_rejected_no_echo(self):
        reg = register(public_claim=False)
        reg["entries"][0]["api_key"] = "should-not-echo"
        reg["shards_hash"] = m._hash(reg)
        out = self.v(reg)
        self.assertTrue(any("credential_fields" in e for e in out["errors"]))
        self.assertNotIn("should-not-echo", json.dumps(out))
    def test_hash_tamper(self):
        reg = register(); reg["declared_total"] = 999
        out = self.v(reg)
        self.assertIn("shards_hash_mismatch", out["errors"])
        self.assertIn("declared_total_mismatch", out["errors"])
    def test_public_claim_not_allowed_when_incomplete(self):
        entries = [entry("sync", 0)]
        reg = fix_declared(register(entries=entries, public_claim=True))
        self.assertIn("public_claim_not_allowed", self.v(reg)["errors"])
    def test_counts_and_deletion_must_be_false(self):
        entries = [entry(p, i) for p in m.PROOFS for i in (0, 1)]
        entries[0]["counts_toward_proof"] = True
        entries[1]["deletion_executed"] = True
        reg = fix_declared(register(entries=entries, public_claim=False))
        errs = self.v(reg)["errors"]
        self.assertTrue(any("counts_toward_proof" in e for e in errs))
        self.assertTrue(any("deletion_executed" in e for e in errs))
    def test_compiler_equals_verifier(self):
        reg = register(verified_by="liudi-seat", public_claim=False)
        self.assertIn("compiler_equals_verifier", self.v(reg)["errors"])
    def test_main_no_args(self):
        self.assertEqual(m.main([]), 1)
if __name__ == "__main__":
    unittest.main()
