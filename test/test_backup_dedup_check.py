#!/usr/bin/env python3
import copy, hashlib, json, unittest
from datetime import datetime, timedelta, timezone
import backup_dedup_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 23, 0, tzinfo=CST)
def entry(did, proof, logical=1000, stored=400, status="sealed", note=None, measured="2026-12-24T20:00:00+08:00"):
    return {"dedup_id": did, "proof_ref": proof, "logical_bytes": logical,
            "stored_bytes": stored, "declared_savings_ratio": round(1 - stored / logical, 6),
            "measured_at": measured, "status": status, "note": note,
            "counts_toward_proof": False, "deletion_executed": False}
def register(entries=None, **over):
    entries = entries if entries is not None else [
        entry("dd-sync1", "sync"), entry("dd-dec1", "decrypt"),
        entry("dd-keep1", "keep2"), entry("dd-ver1", "version")]
    sealed = [e for e in entries if e["status"] == "sealed"]
    logical = sum(e["logical_bytes"] for e in sealed if isinstance(e["logical_bytes"], int) and not isinstance(e["logical_bytes"], bool) and e["logical_bytes"] > 0)
    stored = sum(e["stored_bytes"] for e in sealed if isinstance(e["stored_bytes"], int) and not isinstance(e["stored_bytes"], bool) and e["stored_bytes"] > 0)
    reg = {"dedup_version": 1, "kind": "backup-dedup-register",
           "register_id": "dedup-2026-12-24", "checked_at": "2026-12-24T22:00:00+08:00",
           "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
           "synthetic": False, "entries": entries,
           "declared_total": len(entries), "declared_sealed": len(sealed),
           "declared_missing_proofs": [p for p in m.PROOFS if not any(e["proof_ref"] == p for e in sealed)],
           "declared_stale": 0, "declared_logical_bytes": logical,
           "declared_stored_bytes": stored,
           "declared_overall_savings_ratio": round(1 - stored / logical, 6) if logical else 0,
           "public_claim": True, "price": None}
    reg.update(over)
    body = {k: v for k, v in reg.items() if k != "dedup_hash"}
    reg["dedup_hash"] = hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
    return reg
class DedupCheck(unittest.TestCase):
    def v(self, reg): return m.validate(reg, now=NOW)
    def test_valid_register(self):
        out = self.v(register()); self.assertTrue(out["valid"], out)
        self.assertEqual(out["true_number"], "0/4"); self.assertFalse(out["flips_true_number"])
        self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty_register(self):
        out = self.v(register([], public_claim=False))
        self.assertFalse(out["valid"]); self.assertIn("no_dedup_register", out["warnings"])
        self.assertEqual(out["missing_proofs"], list(m.PROOFS))
    def test_missing_proof_named(self):
        out = self.v(register([entry("dd-sync1", "sync")], public_claim=False))
        self.assertEqual(out["missing_proofs"], ["decrypt", "keep2", "version"])
    def test_ratio_mismatch_rejected(self):
        e = entry("dd-sync1", "sync"); e["declared_savings_ratio"] = 0.9
        out = self.v(register([e], public_claim=False))
        self.assertTrue(any("savings_ratio_mismatch" in x for x in out["errors"]))
    def test_stored_exceeds_logical(self):
        e = entry("dd-sync1", "sync", logical=100, stored=100)
        e["stored_bytes"] = 200; e["declared_savings_ratio"] = 0
        out = self.v(register([e], public_claim=False, declared_stored_bytes=200,
                              declared_overall_savings_ratio=0))
        self.assertTrue(any("stored_exceeds_logical" in x for x in out["errors"]))
    def test_bool_bytes_rejected(self):
        e = entry("dd-sync1", "sync"); e["logical_bytes"] = True
        out = self.v(register([e], public_claim=False, declared_logical_bytes=0,
                              declared_overall_savings_ratio=0))
        self.assertTrue(any("bad_logical_bytes" in x for x in out["errors"]))
    def test_suspicious_savings_warned(self):
        entries = [entry("dd-sync1", "sync", logical=100000, stored=100),
                   entry("dd-dec1", "decrypt"), entry("dd-keep1", "keep2"),
                   entry("dd-ver1", "version")]
        out = self.v(register(entries, public_claim=False))
        self.assertFalse(out["valid"]); self.assertEqual(out["suspicious_ids"], ["dd-sync1"])
    def test_draft_needs_note_and_attention(self):
        entries = [entry("dd-sync1", "sync", status="draft", note="待复测"),
                   entry("dd-dec1", "decrypt"), entry("dd-keep1", "keep2"),
                   entry("dd-ver1", "version")]
        out = self.v(register(entries, public_claim=False))
        self.assertEqual(out["attention_ids"], ["dd-sync1"])
        self.assertEqual(out["missing_proofs"], ["sync"])
    def test_sealed_must_not_have_note(self):
        e = entry("dd-sync1", "sync", note="不该有")
        out = self.v(register([e], public_claim=False))
        self.assertTrue(any("sealed_must_not_have_note" in x for x in out["errors"]))
    def test_stale_sealed_named(self):
        entries = [entry("dd-sync1", "sync", measured="2026-12-10T20:00:00+08:00"),
                   entry("dd-dec1", "decrypt"), entry("dd-keep1", "keep2"),
                   entry("dd-ver1", "version")]
        out = self.v(register(entries, public_claim=False, declared_stale=1))
        self.assertEqual(out["stale_ids"], ["dd-sync1"]); self.assertFalse(out["valid"])
    def test_duplicate_id_rejected(self):
        entries = [entry("dd-sync1", "sync"), entry("dd-sync1", "decrypt"),
                   entry("dd-keep1", "keep2"), entry("dd-ver1", "version")]
        out = self.v(register(entries, public_claim=False))
        self.assertTrue(any("duplicate_dedup_id" in x for x in out["errors"]))
    def test_bad_proof_ref(self):
        e = entry("dd-x1", "sync"); e["proof_ref"] = "other"
        out = self.v(register([e], public_claim=False, declared_sealed=1,
                              declared_missing_proofs=list(m.PROOFS),
                              declared_logical_bytes=0, declared_stored_bytes=0,
                              declared_overall_savings_ratio=0))
        self.assertTrue(any("bad_proof_ref" in x for x in out["errors"]))
    def test_synthetic_not_counted(self):
        out = self.v(register(synthetic=True, public_claim=False))
        self.assertIn("synthetic_not_counted", out["errors"])
    def test_price_must_be_null(self):
        out = self.v(register(price=15, public_claim=False))
        self.assertIn("price_must_be_null", out["errors"])
    def test_compiler_equals_verifier(self):
        out = self.v(register(verified_by="liudi-seat", public_claim=False))
        self.assertIn("compiler_equals_verifier", out["errors"])
    def test_counts_toward_proof_must_be_false(self):
        e = entry("dd-sync1", "sync"); e["counts_toward_proof"] = True
        out = self.v(register([e], public_claim=False))
        self.assertTrue(any("counts_toward_proof_must_be_false" in x for x in out["errors"]))
    def test_deletion_executed_must_be_false(self):
        e = entry("dd-sync1", "sync"); e["deletion_executed"] = True
        out = self.v(register([e], public_claim=False))
        self.assertTrue(any("deletion_executed_must_be_false" in x for x in out["errors"]))
    def test_declared_totals_mismatch(self):
        out = self.v(register(declared_logical_bytes=1, public_claim=False))
        self.assertIn("declared_logical_bytes_mismatch", out["errors"])
    def test_overall_ratio_mismatch(self):
        out = self.v(register(declared_overall_savings_ratio=0.99, public_claim=False))
        self.assertIn("declared_overall_savings_ratio_mismatch", out["errors"])
    def test_credential_field_rejected_not_echoed(self):
        reg = register(public_claim=False); reg["api_key"] = "should-not-echo"
        out = self.v(reg)
        self.assertTrue(any(x.startswith("credential_fields:") for x in out["errors"]))
        self.assertNotIn("should-not-echo", json.dumps(out))
    def test_hash_tamper_rejected(self):
        reg = register(); reg["declared_total"] = 99
        out = self.v(reg)
        self.assertIn("dedup_hash_mismatch", out["errors"])
    def test_public_claim_blocked_when_missing(self):
        out = self.v(register([entry("dd-sync1", "sync")], public_claim=True))
        self.assertIn("public_claim_not_allowed", out["errors"])
    def test_measured_after_checked(self):
        e = entry("dd-sync1", "sync", measured="2026-12-24T23:30:00+08:00")
        out = self.v(register([e], public_claim=False))
        self.assertTrue(any("measured_after_checked" in x for x in out["errors"]))
if __name__ == "__main__":
    unittest.main()
