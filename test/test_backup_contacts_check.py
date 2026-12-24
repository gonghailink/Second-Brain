import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_contacts_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)

def entry(i, proof, seat="liudi-seat", **kw):
    e = {"contact_id": f"contact-{i:04d}", "seat": seat,
         "proof_ref": proof, "channel": "ledger_letter",
         "channel_ref": f"mesh-{proof}-alert", "level": 1,
         "ack_sla_minutes": 60, "enabled": True, "disabled_reason": None,
         "last_verified_at": "2026-12-24T20:00:00+08:00"}
    e.update(kw); return e

def register(entries=None, **kw):
    entries = entries if entries is not None else [
        entry(1, "sync"), entry(2, "decrypt", "deeprhys-chair"),
        entry(3, "keep2"), entry(4, "version", "sentinel")]
    reg = {"contacts_version": 1, "kind": m.KIND,
           "register_id": "contacts-2026-12-24",
           "checked_at": "2026-12-24T21:00:00+08:00",
           "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
           "synthetic": False, "entries": entries,
           "declared_total": len(entries),
           "declared_enabled": sum(1 for e in entries if e["enabled"] is True),
           "declared_disabled": sum(1 for e in entries if e["enabled"] is False),
           "declared_stale": 0,
           "declared_missing_proofs": [
               p for p in m.CORE_PROOFS if not any(
                   e["proof_ref"] == p and e["enabled"] is True
                   and e["level"] == 1 for e in entries)],
           "public_claim": False, "contacts_hash": m.contacts_hash(entries),
           "price": None}
    reg.update(kw); return reg

class ContactsCheckTest(unittest.TestCase):
    def check(self, reg):
        return m.check_register(reg, now=NOW)
    def test_ok(self):
        errors, warnings, derived = self.check(register())
        self.assertEqual(errors, []); self.assertEqual(warnings, [])
        self.assertEqual(derived["missing_proofs"], [])
    def test_missing_proof_named(self):
        reg = register([entry(1, "sync")])
        errors, warnings, _ = self.check(reg)
        self.assertEqual(errors, [])
        self.assertTrue(any("missing_proofs" in w for w in warnings))
    def test_level2_does_not_cover(self):
        entries = [entry(1, "sync", level=2), entry(2, "decrypt"),
                   entry(3, "keep2"), entry(4, "version")]
        _, warnings, derived = self.check(register(entries))
        self.assertEqual(derived["missing_proofs"], ["sync"])
    def test_disabled_does_not_cover_and_needs_reason(self):
        entries = [entry(1, "sync", enabled=False, disabled_reason=None),
                   entry(2, "decrypt"), entry(3, "keep2"), entry(4, "version")]
        errors, _, derived = self.check(register(entries))
        self.assertTrue(any("disabled_without_reason" in e for e in errors))
        self.assertEqual(derived["missing_proofs"], ["sync"])
    def test_personal_channel_ref_rejected(self):
        entries = [entry(1, "sync", channel_ref="a@b.example"),
                   entry(2, "decrypt"), entry(3, "keep2"), entry(4, "version")]
        errors, _, _ = self.check(register(entries))
        self.assertTrue(any("personal_data" in e for e in errors))
    def test_duplicate_triple_rejected(self):
        entries = [entry(1, "sync"), entry(2, "sync"),
                   entry(3, "decrypt"), entry(4, "keep2"), entry(5, "version")]
        errors, _, _ = self.check(register(entries))
        self.assertTrue(any("duplicate" in e for e in errors))
    def test_bool_level_rejected(self):
        entries = [entry(1, "sync", level=True), entry(2, "decrypt"),
                   entry(3, "keep2"), entry(4, "version")]
        errors, _, _ = self.check(register(entries))
        self.assertTrue(any("level_invalid" in e for e in errors))
    def test_sla_bounds(self):
        entries = [entry(1, "sync", ack_sla_minutes=2000),
                   entry(2, "decrypt"), entry(3, "keep2"), entry(4, "version")]
        errors, _, _ = self.check(register(entries))
        self.assertTrue(any("ack_sla_invalid" in e for e in errors))
    def test_stale_contact_named(self):
        entries = [entry(1, "sync",
                         last_verified_at="2026-11-01T20:00:00+08:00"),
                   entry(2, "decrypt"), entry(3, "keep2"), entry(4, "version")]
        reg = register(entries); reg["declared_stale"] = 1
        errors, warnings, _ = self.check(reg)
        self.assertEqual(errors, [])
        self.assertTrue(any("stale_contacts" in w for w in warnings))
    def test_declared_mismatch_and_hash(self):
        reg = register(); reg["declared_total"] = 99
        errors, _, _ = self.check(reg)
        self.assertIn("declared_total_mismatch", errors)
        reg = register(); reg["entries"][0]["level"] = 2
        errors, _, _ = self.check(reg)
        self.assertIn("contacts_hash_mismatch", errors)
    def test_credential_field_rejected_no_echo(self):
        reg = register(); reg["entries"][0]["api_key"] = "should-not-echo"
        errors, _, _ = self.check(reg)
        self.assertTrue(any("credential_fields_rejected" in e for e in errors))
        self.assertNotIn("should-not-echo", str(errors))
    def test_synthetic_and_price_rejected(self):
        errors, _, _ = self.check(register(synthetic=True))
        self.assertIn("synthetic_never_counts", errors)
        errors, _, _ = self.check(register(price=1))
        self.assertIn("price_must_be_null", errors)
    def test_public_claim_gate(self):
        reg = register([entry(1, "sync")], public_claim=True)
        errors, _, _ = self.check(reg)
        self.assertIn("public_claim_not_allowed", errors)
    def test_empty_register(self):
        reg = register(); reg["entries"] = []
        reg["contacts_hash"] = m.contacts_hash([])
        errors, _, _ = self.check(reg)
        self.assertIn("no_contacts_register", errors)
    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)

if __name__ == "__main__":
    unittest.main()
