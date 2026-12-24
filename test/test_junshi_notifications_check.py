import copy, hashlib, json, unittest
from junshi_notifications_check import check, GATES

def h(o):
    return hashlib.sha256(json.dumps(o, sort_keys=True, ensure_ascii=False,
                                     separators=(",", ":")).encode()).hexdigest()

def item(i, gate, **kw):
    d = {"notification_id": f"junshi-notification-{i}", "gate": gate,
         "kind": "gate_passed", "status": "acknowledged",
         "sent_by": "deeprhys-chair", "sent_at": f"2026-12-24T10:{i:02d}:00+08:00",
         "recipients": ["liudi-seat", "sentinel"],
         "acknowledged_by": "liudi-seat",
         "acknowledged_at": f"2026-12-24T10:{i:02d}:30+08:00",
         "failure_reason": None, "body_hash": f"{i:064x}",
         "contains_answer_key": False, "contains_sealed_content": False}
    d.update(kw); return d

def reg(items=None):
    items = items if items is not None else [item(i + 1, g) for i, g in enumerate(sorted(GATES))]
    counts = {"total": len(items),
              "sent": sum(x["status"] == "sent" for x in items),
              "acknowledged": sum(x["status"] == "acknowledged" for x in items),
              "failed": sum(x["status"] == "failed" for x in items),
              "queued": sum(x["status"] == "queued" for x in items),
              "uncovered": len(GATES - {x["gate"] for x in items if x["status"] == "acknowledged"})}
    r = {"set_id": "junshi-blind-v2-notifications-1", "registry_id": "notif-reg-1",
         "declared_at": "2026-12-24T12:00:00+08:00", "declared_by": "deeprhys-chair",
         "notifications": items, "declared_counts": counts,
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False, "lights_lit": 0}
    r["registry_hash"] = h(r); return r

class T(unittest.TestCase):
    def test_ok(self):
        r = check(reg()); self.assertTrue(r["ok"], r)
        self.assertEqual(r["true_number"], "0/31"); self.assertFalse(r["flips_true_number"])
    def test_empty_pending(self):
        r = check(reg([])); self.assertIn("no_notification_record", r["pending"])
    def test_uncovered_gate(self):
        items = [item(i + 1, g) for i, g in enumerate(sorted(GATES)[:-1])]
        r = check(reg(items)); self.assertFalse(r["ok"]); self.assertEqual(len(r["uncovered_gates"]), 1)
    def test_pipeline_sender_rejected(self):
        items = [item(1, "roles", sent_by="junshi-pipeline")]
        self.assertTrue(any("pipeline_must_not_notify" in e for e in check(reg(items))["errors"]))
    def test_pipeline_recipient_rejected(self):
        items = [item(1, "roles", recipients=["junshi-pipeline"], acknowledged_by="junshi-pipeline")]
        self.assertTrue(any("pipeline_must_not_receive" in e for e in check(reg(items))["errors"]))
    def test_self_only_rejected(self):
        items = [item(1, "roles", recipients=["deeprhys-chair"], acknowledged_by="deeprhys-chair")]
        self.assertTrue(any("self_only" in e for e in check(reg(items))["errors"]))
    def test_ack_must_be_recipient(self):
        items = [item(1, "roles", acknowledged_by="user-helmsman")]
        self.assertTrue(any("acker_must_be_recipient" in e for e in check(reg(items))["errors"]))
    def test_ack_before_sent(self):
        items = [item(1, "roles", acknowledged_at="2026-12-24T09:00:00+08:00")]
        self.assertTrue(any("bad_acknowledged_at" in e for e in check(reg(items))["errors"]))
    def test_sent_awaiting_ack_pending(self):
        items = [item(1, "roles", status="sent", acknowledged_by=None, acknowledged_at=None)]
        r = check(reg(items)); self.assertTrue(any("awaiting_ack" in p for p in r["pending"]))
    def test_sent_claiming_ack_rejected(self):
        items = [item(1, "roles", status="sent")]
        self.assertTrue(any("sent_must_not_claim_ack" in e for e in check(reg(items))["errors"]))
    def test_queued_claiming_sent_rejected(self):
        items = [item(1, "roles", status="queued", acknowledged_by=None, acknowledged_at=None)]
        self.assertTrue(any("queued_must_not_claim_sent" in e for e in check(reg(items))["errors"]))
    def test_failed_needs_reason(self):
        items = [item(1, "roles", status="failed", acknowledged_by=None, acknowledged_at=None)]
        self.assertTrue(any("failure_reason_required" in e for e in check(reg(items))["errors"]))
    def test_failed_with_reason_pending(self):
        items = [item(1, "roles", status="failed", acknowledged_by=None, acknowledged_at=None,
                      failure_reason="ledger push rejected twice")]
        r = check(reg(items)); self.assertTrue(any("delivery_failed" in p for p in r["pending"]))
    def test_duplicate_hash(self):
        items = [item(1, "roles"), item(2, "seal", body_hash=f"{1:064x}")]
        self.assertTrue(any("duplicate_body_hash" in e for e in check(reg(items))["errors"]))
    def test_answer_key_flag(self):
        items = [item(1, "roles", contains_answer_key=True)]
        self.assertTrue(any("contains_answer_key" in e for e in check(reg(items))["errors"]))
    def test_count_mismatch(self):
        r0 = reg(); r0["declared_counts"]["total"] = 99
        r0["registry_hash"] = h({k: v for k, v in r0.items() if k != "registry_hash"})
        self.assertTrue(any("declared_count_mismatch" in e for e in check(r0)["errors"]))
    def test_bool_count(self):
        r0 = reg(); r0["declared_counts"]["failed"] = False
        r0["registry_hash"] = h({k: v for k, v in r0.items() if k != "registry_hash"})
        self.assertTrue(any("declared_count_mismatch:failed" in e for e in check(r0)["errors"]))
    def test_hash_tamper(self):
        r0 = reg(); r0["declared_by"] = "liudi-seat"
        self.assertTrue(any("registry_hash_mismatch" in e for e in check(r0)["errors"]))
    def test_credential_field(self):
        r0 = reg(); r0["api_key"] = "x"
        self.assertTrue(any("credential_fields" in e for e in check(r0)["errors"]))
    def test_synthetic_and_flips(self):
        r0 = reg(); r0["synthetic"] = True; r0["flips_true_number"] = True
        errs = check(r0)["errors"]
        self.assertTrue(any("synthetic" in e for e in errs))
        self.assertTrue(any("flips" in e for e in errs))
    def test_out_of_order(self):
        items = [item(2, "roles"), item(1, "seal")]
        items[0]["notification_id"] = "junshi-notification-1"
        items[1]["notification_id"] = "junshi-notification-2"
        self.assertTrue(any("out_of_order" in e for e in check(reg(items))["errors"]))

if __name__ == "__main__":
    unittest.main()
