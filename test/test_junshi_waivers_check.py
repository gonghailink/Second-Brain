import copy, unittest
from junshi_waivers_check import check_registry, registry_digest

def waiver(n=1, gate="roles", status="active", **kw):
    w = {"waiver_id": f"junshi-waiver-{n}", "gate": gate,
         "reason": "roles signature pending helmsman review",
         "compensating_control": "manual chair review of every gate decision",
         "requested_by": "liudi-seat", "approved_by": "deeprhys-chair",
         "granted_at": "2026-12-20T10:00:00+08:00",
         "expires_at": "2027-01-19T10:00:00+08:00", "status": status,
         "revoked_at": None, "revoke_note": None,
         "contains_answer_key": False, "contains_sealed_content": False}
    w.update(kw); return w

def reg(waivers=None):
    waivers = waivers if waivers is not None else [waiver()]
    r = {"set_id": "junshi-blind-v2", "registry_id": "junshi-blind-v2-waivers-1",
         "declared_at": "2026-12-24T22:00:00+08:00", "declared_by": "deeprhys-chair",
         "waivers": waivers,
         "declared_counts": {"total": len(waivers),
                             "active": sum(1 for w in waivers if w["status"] == "active"),
                             "revoked": sum(1 for w in waivers if w["status"] == "revoked"),
                             "expired_active": 0},
         "registry_hash": "", "true_number": "0/31", "price": None,
         "synthetic": False, "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = registry_digest(r); return r

def fix(r):
    r["registry_hash"] = registry_digest(r); return r

class T(unittest.TestCase):
    def test_ok(self):
        r = check_registry(reg()); self.assertEqual(r["status"], "ok")
        self.assertFalse(r["flips_true_number"]); self.assertEqual(r["true_number"], "0/31")
    def test_empty(self): self.assertEqual(check_registry(reg([]))["status"], "invalid")
    def test_expired_pending(self):
        r = reg([waiver(expires_at="2026-12-23T10:00:00+08:00")])
        r["declared_counts"]["expired_active"] = 1; fix(r)
        out = check_registry(r); self.assertEqual(out["status"], "pending")
        self.assertEqual(out["expired_waivers"], ["junshi-waiver-1"])
    def test_self_approve(self):
        self.assertEqual(check_registry(reg([waiver(requested_by="deeprhys-chair")]))["status"], "invalid")
    def test_approver_seat(self):
        self.assertEqual(check_registry(reg([waiver(approved_by="liudi-seat")]))["status"], "invalid")
    def test_pipeline_requester(self):
        self.assertEqual(check_registry(reg([waiver(requested_by="junshi-pipeline")]))["status"], "invalid")
    def test_over_90d(self):
        self.assertEqual(check_registry(reg([waiver(expires_at="2027-06-01T10:00:00+08:00")]))["status"], "invalid")
    def test_granted_after_expires(self):
        self.assertEqual(check_registry(reg([waiver(expires_at="2026-12-19T10:00:00+08:00")]))["status"], "invalid")
    def test_two_active_same_gate(self):
        self.assertEqual(check_registry(reg([waiver(1), waiver(2)]))["status"], "invalid")
    def test_two_active_diff_gate_ok(self):
        self.assertEqual(check_registry(reg([waiver(1), waiver(2, gate="seal")]))["status"], "ok")
    def test_revoked_ok(self):
        w = waiver(status="revoked", revoked_at="2026-12-22T10:00:00+08:00",
                   revoke_note="gate restored ahead of expiry")
        self.assertEqual(check_registry(reg([w]))["status"], "ok")
    def test_revoked_no_note(self):
        w = waiver(status="revoked", revoked_at="2026-12-22T10:00:00+08:00")
        self.assertEqual(check_registry(reg([w]))["status"], "invalid")
    def test_active_carries_revoke(self):
        self.assertEqual(check_registry(reg([waiver(revoke_note="pretend revoked note")]))["status"], "invalid")
    def test_placeholder_reason(self):
        self.assertEqual(check_registry(reg([waiver(reason="todo")]))["status"], "invalid")
    def test_answer_key(self):
        self.assertEqual(check_registry(reg([waiver(contains_answer_key=True)]))["status"], "invalid")
    def test_counts_mismatch(self):
        r = reg(); r["declared_counts"]["active"] = 9; fix(r)
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_hash_mismatch(self):
        r = reg(); r["waivers"][0]["reason"] = "tampered reason text here"
        self.assertEqual(check_registry(r)["status"], "invalid")
    def test_credential_rejected(self):
        r = reg(); r["api_key"] = "x"; fix(r)
        out = check_registry(r); self.assertEqual(out["status"], "invalid")
        self.assertNotIn('"x"', str(out["errors"]))
    def test_price_and_lights(self):
        r = reg(); r["price"] = 1; fix(r); self.assertEqual(check_registry(r)["status"], "invalid")
        r = reg(); r["lights_lit"] = 1; fix(r); self.assertEqual(check_registry(r)["status"], "invalid")
    def test_ids_increase(self):
        self.assertEqual(check_registry(reg([waiver(2), waiver(1, gate="seal")]))["status"], "invalid")

if __name__ == "__main__":
    unittest.main()
