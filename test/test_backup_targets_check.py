import unittest
from datetime import datetime, timedelta, timezone
import backup_targets_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 30, tzinfo=CST)
CHECKED = "2026-12-24T22:00:00+08:00"
VERIFIED = "2026-12-24T21:00:00+08:00"


def entry(i, proof, status="active"):
    e = {"target_id": f"target-{i:04d}", "target_name": f"cold-store-{i}",
         "proof_ref": proof, "store_kind": "r2", "region": "apac-east",
         "encrypted_at_rest": True, "immutable": True, "status": status,
         "last_verified_at": VERIFIED, "retire_reason": None,
         "owner_seat": "liudi-seat"}
    if status == "retired":
        e["retire_reason"] = "旧目标已迁移退役说明"
    return e


def reg(entries=None):
    if entries is None:
        entries = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
    active = sum(1 for e in entries if e["status"] == "active")
    degraded = sum(1 for e in entries if e["status"] == "degraded")
    retired = sum(1 for e in entries if e["status"] == "retired")
    ap = {e["proof_ref"] for e in entries if e["status"] == "active"}
    return {"targets_version": 1, "kind": m.KIND,
            "register_id": "targets-2026-12-24", "checked_at": CHECKED,
            "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
            "synthetic": False, "entries": entries,
            "declared_total": len(entries), "declared_active": active,
            "declared_degraded": degraded, "declared_retired": retired,
            "declared_missing_proofs": [p for p in m.CORE_PROOFS
                                        if p not in ap],
            "public_claim": False, "targets_hash": m.targets_hash(entries),
            "price": None}


class TargetsTest(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok_all_proofs_active(self):
        errors, warnings, derived = self.check(reg())
        self.assertEqual(errors, []); self.assertEqual(warnings, [])
        self.assertEqual(derived["missing_proofs"], [])

    def test_empty_register(self):
        r = reg(); r["entries"] = []
        errors, _, _ = self.check(r)
        self.assertIn("no_targets_register", errors)

    def test_synthetic_and_price(self):
        r = reg(); r["synthetic"] = True; r["price"] = 1
        errors, _, _ = self.check(r)
        self.assertIn("synthetic_never_counts", errors)
        self.assertIn("price_must_be_null", errors)

    def test_duplicate_name(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[1]["target_name"] = es[0]["target_name"]
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("target_name_duplicate" in e for e in errors))

    def test_missing_proof_named(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS[:3])]
        errors, warnings, derived = self.check(reg(es))
        self.assertEqual(errors, [])
        self.assertEqual(derived["missing_proofs"], ["version"])
        self.assertTrue(any("missing_proofs" in w for w in warnings))

    def test_degraded_does_not_cover(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[3] = entry(4, "version", "degraded")
        errors, warnings, derived = self.check(reg(es))
        self.assertEqual(errors, [])
        self.assertEqual(derived["missing_proofs"], ["version"])
        self.assertTrue(any("degraded_targets" in w for w in warnings))

    def test_unencrypted_and_mutable_named(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["encrypted_at_rest"] = False
        es[1]["immutable"] = False
        errors, warnings, derived = self.check(reg(es))
        self.assertEqual(errors, [])
        self.assertEqual(derived["unencrypted_targets"], ["target-0001"])
        self.assertEqual(derived["mutable_targets"], ["target-0002"])

    def test_retired_requires_reason(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es.append(entry(9, "general", "retired"))
        es[-1]["retire_reason"] = None
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("retired_without_reason" in e for e in errors))

    def test_active_with_retire_reason_rejected(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["retire_reason"] = "不该出现的退役理由"
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("active_with_retire_reason" in e for e in errors))

    def test_stale_target_named(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["last_verified_at"] = "2026-12-10T21:00:00+08:00"
        errors, warnings, derived = self.check(reg(es))
        self.assertEqual(errors, [])
        self.assertEqual(derived["stale_targets"], ["target-0001"])

    def test_unknown_store_kind(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["store_kind"] = "usb_stick"
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("store_kind_invalid" in e for e in errors))

    def test_declared_mismatch_and_hash(self):
        r = reg(); r["declared_active"] = 99; r["targets_hash"] = "0" * 64
        errors, _, _ = self.check(r)
        self.assertIn("declared_active_mismatch", errors)
        self.assertIn("targets_hash_mismatch", errors)

    def test_public_claim_blocked_unencrypted(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["encrypted_at_rest"] = False
        r = reg(es); r["public_claim"] = True
        errors, _, _ = self.check(r)
        self.assertIn("public_claim_not_allowed", errors)

    def test_credential_field_rejected_not_echoed(self):
        r = reg(); r["entries"][0]["api_key"] = "should-not-echo"
        errors, _, _ = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in e for e in errors))
        self.assertNotIn("should-not-echo", str(errors))

    def test_compiler_equals_verifier(self):
        r = reg(); r["verified_by"] = r["compiled_by"]
        errors, _, _ = self.check(r)
        self.assertIn("compiler_equals_verifier", errors)

    def test_main_no_args(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
