import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_immutability_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 23, 0, tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(lid, proof, mode="compliance", status="locked", locked="2026-12-20T10:00:00+08:00",
          until="2027-12-20T10:00:00+08:00", approver=None, reason=None):
    return {"lock_id": lid, "proof_ref": proof, "package_hash": h(lid), "lock_mode": mode,
            "locked_at": locked, "lock_until": until, "status": status,
            "release_approved_by": approver, "release_reason": reason}
def reg(entries=None, **over):
    if entries is None:
        entries = [entry(f"lock-{p}", p) for p in m.PROOFS]
    r = {"immutability_version": 1, "kind": m.KIND, "register_id": "immutability-2026-12-24",
         "checked_at": "2026-12-24T22:00:00+08:00", "compiled_by": "liudi-seat",
         "verified_by": "deeprhys-chair", "synthetic": False, "entries": entries,
         "declared_total": len(entries),
         "declared_locked": sum(1 for e in entries if e["status"] == "locked"),
         "declared_released": sum(1 for e in entries if e["status"] == "released"),
         "declared_expired": sum(1 for e in entries if e["status"] == "expired"),
         "public_claim": False, "immutability_hash": m.immutability_hash(entries), "price": None}
    r.update(over); return r
class T(unittest.TestCase):
    def chk(self, r): return m.check_register(r, now=NOW)
    def test_ok_four_locked(self):
        e, w, d = self.chk(reg()); self.assertEqual((e, w), ([], []))
        self.assertEqual(d["true_number"], "0/4"); self.assertFalse(d["restorable"])
    def test_empty_honest(self):
        e, w, d = self.chk(reg([])); self.assertIn("no_immutability_register", w)
    def test_missing_proof_named(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS[:3]]
        e, w, d = self.chk(reg(es)); self.assertEqual(d["missing_proofs"], ["version"])
    def test_compliance_release_forbidden(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0] = entry("lock-sync", "sync", status="released", approver="user-helmsman", reason="提前释放")
        es.append(entry("lock-sync2", "sync", locked="2026-12-21T10:00:00+08:00"))
        e, w, d = self.chk(reg(es)); self.assertTrue(any("compliance_cannot_be_released" in x for x in e))
    def test_governance_release_chair_ok(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0] = entry("lock-sync", "sync", mode="governance", status="released",
                      approver="deeprhys-chair", reason="轮换释放旧包")
        es.append(entry("lock-sync2", "sync", locked="2026-12-21T10:00:00+08:00"))
        e, w, d = self.chk(reg(es)); self.assertEqual(e, [])
    def test_governance_release_liudi_rejected(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0] = entry("lock-sync", "sync", mode="governance", status="released",
                      approver="liudi-seat", reason="自己释放")
        es.append(entry("lock-sync2", "sync", locked="2026-12-21T10:00:00+08:00"))
        e, w, d = self.chk(reg(es)); self.assertTrue(any("approver_invalid" in x for x in e))
    def test_legal_hold_no_until(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0] = entry("lock-sync", "sync", mode="legal_hold", until=None)
        e, w, d = self.chk(reg(es)); self.assertEqual(e, [])
        es[0]["lock_until"] = "2027-01-01T10:00:00+08:00"
        e, w, d = self.chk(reg(es)); self.assertTrue(any("legal_hold_must_not_have_until" in x for x in e))
    def test_legal_hold_release_helmsman_only(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0] = entry("lock-sync", "sync", mode="legal_hold", until=None, status="released",
                      approver="deeprhys-chair", reason="主席释放")
        es.append(entry("lock-sync2", "sync", locked="2026-12-21T10:00:00+08:00"))
        e, w, d = self.chk(reg(es)); self.assertTrue(any("helmsman_only" in x for x in e))
    def test_locked_but_until_passed(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0]["lock_until"] = "2026-12-21T10:00:00+08:00"
        e, w, d = self.chk(reg(es)); self.assertTrue(any("locked_but_until_passed" in x for x in e))
    def test_expired_ok_and_future_rejected(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es.append(entry("lock-old", "sync", status="expired", locked="2025-12-20T10:00:00+08:00",
                        until="2026-12-20T10:00:00+08:00"))
        e, w, d = self.chk(reg(es)); self.assertEqual(e, [])
        es[-1]["lock_until"] = "2027-12-20T10:00:00+08:00"
        e, w, d = self.chk(reg(es)); self.assertTrue(any("expired_but_until_future" in x for x in e))
    def test_newest_must_be_locked(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es.append(entry("lock-sync-new", "sync", mode="governance", status="released",
                        locked="2026-12-22T10:00:00+08:00", approver="deeprhys-chair", reason="释放最新"))
        e, w, d = self.chk(reg(es)); self.assertTrue(any("newest_not_locked" in x for x in e))
    def test_duplicate_lock_and_hash(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es.append(copy.deepcopy(es[0]))
        e, w, d = self.chk(reg(es))
        self.assertTrue(any("lock_id_duplicate" in x for x in e))
        self.assertTrue(any("package_hash_duplicate" in x for x in e))
    def test_declared_bool_rejected(self):
        e, w, d = self.chk(reg(declared_locked=True))
        self.assertTrue(any("declared_locked_not_int" in x for x in e))
    def test_hash_mismatch(self):
        e, w, d = self.chk(reg(immutability_hash="0" * 64))
        self.assertIn("immutability_hash_mismatch", e)
    def test_credential_rejected_no_echo(self):
        r = reg(); r["entries"][0]["api_key"] = "should-not-echo"
        e, w, d = self.chk(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))
    def test_synthetic_and_price_rejected(self):
        e, w, d = self.chk(reg(synthetic=True, price=15))
        self.assertIn("synthetic_never_counts", e); self.assertIn("price_must_be_null", e)
    def test_stale_and_public_claim_gate(self):
        e, w, d = self.chk(reg(checked_at="2026-12-20T22:00:00+08:00", public_claim=True))
        self.assertIn("stale_immutability_register", w)
        self.assertIn("public_claim_not_allowed", e)
    def test_release_reason_required(self):
        es = [entry(f"lock-{p}", p) for p in m.PROOFS]
        es[0] = entry("lock-sync", "sync", mode="governance", status="released",
                      approver="deeprhys-chair", reason=None)
        es.append(entry("lock-sync2", "sync", locked="2026-12-21T10:00:00+08:00"))
        e, w, d = self.chk(reg(es)); self.assertTrue(any("release_reason_required" in x for x in e))
if __name__ == "__main__": unittest.main()
