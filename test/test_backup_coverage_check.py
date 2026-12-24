import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_coverage_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 30, tzinfo=CST)
CHECKED = "2026-12-24T22:00:00+08:00"
VERIFIED = "2026-12-24T21:00:00+08:00"


def h(n):
    return hashlib.sha256(f"ev-{n}".encode()).hexdigest()


def entry(i, proof, status="covered", asset="brain-db"):
    e = {"coverage_id": f"coverage-{i:04d}", "asset_name": asset,
         "proof_ref": proof, "status": status,
         "evidence_hash": h(i), "last_verified_at": VERIFIED,
         "gap_note": None, "owner_seat": "liudi-seat"}
    if status in ("partial", "missing"):
        e["gap_note"] = "覆盖缺口待补齐说明"
    if status == "missing":
        e["evidence_hash"] = None
        e["last_verified_at"] = None
    return e


def reg(entries=None):
    if entries is None:
        entries = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
    covered = sum(1 for e in entries if e["status"] == "covered")
    partial = sum(1 for e in entries if e["status"] == "partial")
    missing = sum(1 for e in entries if e["status"] == "missing")
    cp = {e["proof_ref"] for e in entries if e["status"] == "covered"}
    return {"coverage_version": 1, "kind": m.KIND,
            "register_id": "coverage-2026-12-24", "checked_at": CHECKED,
            "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
            "synthetic": False, "entries": entries,
            "declared_total": len(entries), "declared_covered": covered,
            "declared_partial": partial, "declared_missing": missing,
            "declared_missing_proofs": [p for p in m.CORE_PROOFS
                                        if p not in cp],
            "public_claim": False, "coverage_hash": m.coverage_hash(entries),
            "price": None}


class CoverageTest(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok_full_coverage(self):
        errors, warnings, derived = self.check(reg())
        self.assertEqual(errors, []); self.assertEqual(warnings, [])
        self.assertEqual(derived["missing_proofs"], [])

    def test_empty_register(self):
        r = reg(); r["entries"] = []
        errors, _, _ = self.check(r)
        self.assertIn("no_coverage_register", errors)

    def test_synthetic_and_price(self):
        r = reg(); r["synthetic"] = True; r["price"] = 1
        errors, _, _ = self.check(r)
        self.assertIn("synthetic_never_counts", errors)
        self.assertIn("price_must_be_null", errors)

    def test_duplicate_pair(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es.append(entry(9, "sync"))
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("asset_proof_duplicate" in e for e in errors))

    def test_missing_proof_named(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS[:3])]
        errors, warnings, derived = self.check(reg(es))
        self.assertEqual(errors, [])
        self.assertEqual(derived["missing_proofs"], ["version"])
        self.assertTrue(any("missing_proofs" in w for w in warnings))

    def test_covered_without_evidence(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["evidence_hash"] = None
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("covered_without_evidence" in e for e in errors))

    def test_missing_with_evidence_rejected(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[3] = entry(4, "version", "missing")
        es[3]["evidence_hash"] = h(99)
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("missing_with_evidence" in e for e in errors))

    def test_partial_requires_gap_note(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[1] = entry(2, "decrypt", "partial"); es[1]["gap_note"] = None
        errors, warnings, _ = self.check(reg(es))
        self.assertTrue(any("partial_without_gap_note" in e for e in errors))
        self.assertTrue(any("partial_coverage" in w for w in warnings))

    def test_stale_coverage_named(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[0]["last_verified_at"] = "2026-12-10T21:00:00+08:00"
        errors, warnings, derived = self.check(reg(es))
        self.assertEqual(errors, [])
        self.assertEqual(derived["stale_coverage"], ["coverage-0001"])

    def test_duplicate_evidence_hash(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[1]["evidence_hash"] = es[0]["evidence_hash"]
        errors, _, _ = self.check(reg(es))
        self.assertTrue(any("evidence_hash_duplicate" in e for e in errors))

    def test_declared_mismatch_and_hash(self):
        r = reg(); r["declared_covered"] = 99; r["coverage_hash"] = "0" * 64
        errors, _, _ = self.check(r)
        self.assertIn("declared_covered_mismatch", errors)
        self.assertIn("coverage_hash_mismatch", errors)

    def test_public_claim_blocked_with_gap(self):
        es = [entry(i + 1, p) for i, p in enumerate(m.CORE_PROOFS)]
        es[3] = entry(4, "version", "missing")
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
