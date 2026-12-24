import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_quota_check as q

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)


def entry(i, proof, used, reserved=0, limit=1000, measured=None):
    return {"quota_id": f"quota-{i:04d}", "store_name": f"store-{proof}-{i}",
            "proof_ref": proof, "limit_bytes": limit, "used_bytes": used,
            "reserved_bytes": reserved,
            "measured_at": measured or "2026-12-24T21:00:00+08:00",
            "owner_seat": "liudi-seat"}


def reg(entries=None):
    entries = entries if entries is not None else [
        entry(1, "sync", 100), entry(2, "decrypt", 200),
        entry(3, "keep2", 300), entry(4, "version", 400)]
    over = sum(1 for e in entries if e["used_bytes"] + e["reserved_bytes"] >= e["limit_bytes"])
    crit = sum(1 for e in entries if .9 <= (e["used_bytes"] + e["reserved_bytes"]) / e["limit_bytes"] < 1)
    warn = sum(1 for e in entries if .8 <= (e["used_bytes"] + e["reserved_bytes"]) / e["limit_bytes"] < .9)
    covered = {e["proof_ref"] for e in entries}
    r = {"quota_version": 1, "kind": "backup-quota-register",
         "register_id": "quota-2026-12-24",
         "checked_at": "2026-12-24T21:30:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "synthetic": False, "entries": entries,
         "declared_total": len(entries), "declared_over": over,
         "declared_critical": crit, "declared_warning": warn,
         "declared_healthy": len(entries) - over - crit - warn,
         "declared_total_limit_bytes": sum(e["limit_bytes"] for e in entries),
         "declared_total_used_bytes": sum(e["used_bytes"] for e in entries),
         "declared_max_usage_id": max(entries, key=lambda e: (e["used_bytes"] + e["reserved_bytes"]) / e["limit_bytes"])["quota_id"] if entries else None,
         "declared_missing_proofs": [p for p in q.CORE_PROOFS if p not in covered],
         "public_claim": False, "quota_hash": q.quota_hash(entries),
         "price": None}
    return r


class QuotaCheckTest(unittest.TestCase):
    def check(self, r):
        return q.check_register(r, now=NOW)

    def test_ok(self):
        e, w, d = self.check(reg())
        self.assertEqual((e, w), ([], [])); self.assertEqual(d["healthy"], [f"quota-{i:04d}" for i in range(1, 5)])

    def test_empty(self):
        r = reg([]); e, w, d = self.check(r)
        self.assertIn("no_quota_register", e)

    def test_synthetic_price(self):
        r = reg(); r["synthetic"] = True; r["price"] = 1
        e, _, _ = self.check(r)
        self.assertIn("synthetic_never_counts", e); self.assertIn("price_must_be_null", e)

    def test_over_critical_warning_named(self):
        entries = [entry(1, "sync", 1000), entry(2, "decrypt", 950),
                   entry(3, "keep2", 850), entry(4, "version", 100)]
        e, w, d = self.check(reg(entries))
        self.assertEqual(e, [])
        self.assertTrue(any(x.startswith("over_quota") for x in w))
        self.assertTrue(any(x.startswith("critical_quota") for x in w))
        self.assertTrue(any(x.startswith("warning_quota") for x in w))

    def test_reserved_counts_toward_waterline(self):
        entries = [entry(1, "sync", 700, reserved=250), entry(2, "decrypt", 1),
                   entry(3, "keep2", 1), entry(4, "version", 1)]
        _, w, d = self.check(reg(entries))
        self.assertEqual(d["critical"], ["quota-0001"])

    def test_missing_proof(self):
        entries = [entry(1, "sync", 1), entry(2, "decrypt", 1), entry(3, "keep2", 1)]
        _, w, d = self.check(reg(entries))
        self.assertEqual(d["missing_proofs"], ["version"])

    def test_bool_bytes_rejected(self):
        r = reg(); r["entries"][0]["used_bytes"] = True
        r["quota_hash"] = q.quota_hash(r["entries"])
        e, _, _ = self.check(r)
        self.assertTrue(any("used_invalid" in x for x in e))

    def test_duplicate_id_name(self):
        entries = [entry(1, "sync", 1), entry(1, "decrypt", 1),
                   entry(3, "keep2", 1), entry(4, "version", 1)]
        entries[1]["store_name"] = entries[0]["store_name"]
        e, _, _ = self.check(reg(entries))
        self.assertTrue(any("duplicate" in x for x in e))

    def test_stale_measurement(self):
        entries = [entry(1, "sync", 1, measured="2026-12-20T21:00:00+08:00"),
                   entry(2, "decrypt", 1), entry(3, "keep2", 1), entry(4, "version", 1)]
        _, w, d = self.check(reg(entries))
        self.assertEqual(d["stale_measurements"], ["quota-0001"])

    def test_measured_after_checked(self):
        entries = [entry(1, "sync", 1, measured="2026-12-24T22:00:00+08:00"),
                   entry(2, "decrypt", 1), entry(3, "keep2", 1), entry(4, "version", 1)]
        e, _, _ = self.check(reg(entries))
        self.assertTrue(any("measured_after_checked" in x for x in e))

    def test_declared_mismatch_and_hash(self):
        r = reg(); r["declared_total_used_bytes"] += 1; r["quota_hash"] = "0" * 64
        e, _, _ = self.check(r)
        self.assertIn("declared_total_used_bytes_mismatch", e)
        self.assertIn("quota_hash_mismatch", e)

    def test_public_claim_blocked_when_critical(self):
        entries = [entry(1, "sync", 950), entry(2, "decrypt", 1),
                   entry(3, "keep2", 1), entry(4, "version", 1)]
        r = reg(entries); r["public_claim"] = True
        e, _, _ = self.check(r)
        self.assertIn("public_claim_not_allowed", e)

    def test_public_claim_ok_healthy(self):
        r = reg(); r["public_claim"] = True
        e, w, _ = self.check(r); self.assertEqual((e, w), ([], []))

    def test_credential_field_rejected_not_echoed(self):
        r = reg(); r["entries"][0]["api_key"] = "should-not-echo"
        e, _, _ = self.check(r)
        self.assertTrue(any(x.startswith("credential_fields_rejected") for x in e))
        self.assertNotIn("should-not-echo", str(e))

    def test_compiler_equals_verifier(self):
        r = reg(); r["verified_by"] = r["compiled_by"]
        e, _, _ = self.check(r); self.assertIn("compiler_equals_verifier", e)

    def test_main_no_arg(self):
        self.assertEqual(q.main([]), 1)


if __name__ == "__main__":
    unittest.main()
