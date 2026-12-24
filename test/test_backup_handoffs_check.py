import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_handoffs_check as m
CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)
def h(s): return hashlib.sha256(s.encode()).hexdigest()
def entry(hid="handoff-001", **kw):
    e = {"handoff_id": hid, "proof_ref": "sync", "from_seat": "deeprhys-chair",
         "to_seat": "liudi-seat", "handed_at": "2026-12-24T20:00:00+08:00",
         "status": "acknowledged", "decision_at": "2026-12-24T21:00:00+08:00",
         "evidence_hash": h(hid), "note": "received and verified"}
    e.update(kw); return e
def reg(entries, **kw):
    r = {"handoffs_version": 1, "kind": "backup-handoffs-register",
         "register_id": "handoffs-2026-12-24", "checked_at": "2026-12-24T21:30:00+08:00",
         "compiled_by": "deeprhys-chair", "verified_by": "sentinel", "synthetic": False,
         "entries": entries, "declared_total": len(entries),
         "declared_pending": sum(1 for e in entries if e["status"] == "pending"),
         "declared_acknowledged": sum(1 for e in entries if e["status"] == "acknowledged"),
         "declared_rejected": sum(1 for e in entries if e["status"] == "rejected"),
         "declared_stale_pending": 0, "public_claim": False,
         "handoffs_hash": m.handoffs_hash(entries), "price": None}
    r.update(kw); return r
class T(unittest.TestCase):
    def check(self, r): return m.check_register(r, now=NOW)
    def test_ok_acknowledged(self):
        e, w, d = self.check(reg([entry()])); self.assertEqual((e, w), ([], []))
        self.assertEqual(d["true_number"], "0/4"); self.assertFalse(d["restorable"])
        self.assertFalse(d["flips_true_number"]); self.assertIsNone(d["price"])
    def test_empty_warns(self):
        e, w, d = self.check(reg([])); self.assertIn("no_handoffs_register", w)
    def test_self_handoff_rejected(self):
        e, w, d = self.check(reg([entry(to_seat="deeprhys-chair")]))
        self.assertTrue(any("self_handoff" in x for x in e))
    def test_duplicate_id(self):
        e, w, d = self.check(reg([entry(), entry(evidence_hash=h("other"))]))
        self.assertTrue(any("duplicate" in x for x in e))
    def test_ack_needs_evidence(self):
        e, w, d = self.check(reg([entry(evidence_hash=None)]))
        self.assertTrue(any("evidence_hash_required" in x for x in e))
    def test_duplicate_evidence(self):
        e, w, d = self.check(reg([entry(), entry("handoff-002", evidence_hash=h("handoff-001"))]))
        self.assertTrue(any("evidence_hash_duplicate" in x for x in e))
    def test_rejected_no_evidence(self):
        e, w, d = self.check(reg([entry(status="rejected", note="wrong proof bundle")]))
        self.assertTrue(any("rejected_must_not_have_evidence" in x for x in e))
    def test_rejected_ok_but_no_public_claim_issue(self):
        e, w, d = self.check(reg([entry(status="rejected", evidence_hash=None, note="wrong proof bundle")]))
        self.assertEqual((e, w), ([], []))
    def test_pending_warns_and_no_decision(self):
        p = entry(status="pending", decision_at="2026-12-24T21:00:00+08:00", evidence_hash=None)
        e, w, d = self.check(reg([p]))
        self.assertTrue(any("pending_must_not_have_decision" in x for x in e))
        self.assertTrue(any("pending_handoffs" in x for x in w))
    def test_stale_pending_named(self):
        p = entry(status="pending", decision_at=None, evidence_hash=None,
                  handed_at="2026-12-22T20:00:00+08:00")
        r = reg([p]); r["declared_stale_pending"] = 1
        e, w, d = self.check(r)
        self.assertEqual(d["stale_pending_handoffs"], ["handoff-001"])
        self.assertTrue(any("stale_pending_handoffs" in x for x in w))
    def test_decision_before_handed(self):
        e, w, d = self.check(reg([entry(decision_at="2026-12-24T19:00:00+08:00")]))
        self.assertTrue(any("decision_before_handed" in x for x in e))
    def test_declared_mismatch_and_bool(self):
        r = reg([entry()]); r["declared_total"] = True
        e, w, d = self.check(r); self.assertTrue(any("declared_total_not_int" in x for x in e))
        r = reg([entry()]); r["declared_acknowledged"] = 5
        e, w, d = self.check(r); self.assertTrue(any("declared_acknowledged_mismatch" in x for x in e))
    def test_hash_mismatch(self):
        r = reg([entry()]); r["handoffs_hash"] = h("tampered")
        e, w, d = self.check(r); self.assertIn("handoffs_hash_mismatch", e)
    def test_credential_rejected_not_echoed(self):
        r = reg([entry()]); r["entries"][0]["api_token"] = "should-not-echo"
        r["handoffs_hash"] = m.handoffs_hash(r["entries"])
        e, w, d = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))
    def test_synthetic_and_price(self):
        e, w, d = self.check(reg([entry()], synthetic=True, price=10))
        self.assertIn("synthetic_never_counts", e); self.assertIn("price_must_be_null", e)
    def test_public_claim_blocked_with_pending(self):
        p = entry(status="pending", decision_at=None, evidence_hash=None)
        e, w, d = self.check(reg([p], public_claim=True))
        self.assertIn("public_claim_not_allowed", e)
    def test_stale_register(self):
        r = reg([entry()], checked_at="2026-12-20T21:30:00+08:00")
        e, w, d = self.check(r); self.assertIn("stale_handoffs_register", w)
    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)
if __name__ == "__main__":
    unittest.main()
