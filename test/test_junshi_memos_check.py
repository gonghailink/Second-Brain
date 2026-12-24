#!/usr/bin/env python3
import copy, hashlib, unittest
import junshi_memos_check as mc

T0 = "2026-12-24T10:00:00+08:00"
T1 = "2026-12-24T11:00:00+08:00"
T2 = "2026-12-24T12:00:00+08:00"
T3 = "2026-12-24T13:00:00+08:00"
NOW = "2026-12-24T14:00:00+08:00"
H = lambda s: hashlib.sha256(s.encode()).hexdigest()


def memo(mid=1, **kw):
    m = {"memo_id": f"junshi-memo-{mid}", "subject": f"备忘{mid}请核对密封登记",
         "body_hash": H(f"body{mid}"), "body_bytes": 128,
         "stage": "seal", "cell": "P1", "sender": "deeprhys-chair",
         "recipient": "liudi-seat", "cc": ["sentinel"], "sent_at": T0,
         "due_at": T3, "priority": "normal", "action_required": True,
         "unblind_at": None, "contains_answer_key": False,
         "contains_sealed_content": False, "status": "sent",
         "ack_at": None, "ack_by": None, "completed_at": None,
         "completed_by": None, "completion_evidence_hash": None,
         "retracted_at": None, "retracted_by": None,
         "retract_reason": None, "supersedes_memo_id": None}
    m.update(kw)
    return m


def reg(num=1, memos=None, declared=T1):
    memos = memos if memos is not None else [memo()]
    from datetime import datetime
    d = datetime.fromisoformat(declared)
    overdue = sum(1 for m in memos
                  if m["status"] in ("sent", "acknowledged")
                  and m["due_at"]
                  and datetime.fromisoformat(m["due_at"]) < d)
    counts = {"total": len(memos),
              "sent": sum(m["status"] == "sent" for m in memos),
              "acknowledged": sum(m["status"] == "acknowledged"
                                  for m in memos),
              "completed": sum(m["status"] == "completed" for m in memos),
              "retracted": sum(m["status"] == "retracted" for m in memos),
              "overdue": overdue}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-memos-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "memos": memos, "declared_counts": counts,
         "true_number": "0/31", "price": None}
    r["registry_hash"] = mc.registry_digest(r)
    return r


def hist(regs):
    return {"set_id": "junshi-blind-v2", "registries": regs,
            "true_number": "0/31", "price": None}


def completed(**kw):
    base = {"status": "completed", "ack_at": T1, "ack_by": "liudi-seat",
            "completed_at": T2, "completed_by": "liudi-seat",
            "completion_evidence_hash": H("evidence")}
    base.update(kw)
    return memo(**base)


class MemosHistory(unittest.TestCase):
    def v(self, payload):
        return mc.validate(payload, as_of=NOW)

    def test_none_hold(self):
        r = self.v(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])

    def test_sent_pending(self):
        r = self.v(hist([reg()]))
        self.assertEqual(r["status"], "PENDING_MEMOS_HISTORY")
        self.assertEqual(r["pending"], ["junshi-memo-1"])
        self.assertEqual(r["overdue"], [])

    def test_completed_valid(self):
        r = self.v(hist([reg(memos=[completed()], declared=T3)]))
        self.assertEqual(r["status"], "VALID_MEMOS_HISTORY", r)
        self.assertEqual((r["memos"], r["completed"]), (1, 1))

    def test_overdue_named(self):
        r = self.v(hist([reg(declared="2026-12-24T13:30:00+08:00")]))
        self.assertEqual(r["status"], "PENDING_MEMOS_HISTORY", r)
        self.assertEqual(r["overdue"], ["junshi-memo-1"])

    def test_pipeline_recipient_before_unblind_rejected(self):
        r = self.v(hist([reg(memos=[memo(recipient="junshi-pipeline")])]))
        self.assertEqual(r["status"], "INVALID")

    def test_pipeline_cc_before_unblind_rejected(self):
        r = self.v(hist([reg(memos=[memo(cc=["junshi-pipeline"])])]))
        self.assertEqual(r["status"], "INVALID")

    def test_pipeline_after_unblind_ok(self):
        m = memo(recipient="junshi-pipeline", unblind_at=T0)
        r = self.v(hist([reg(memos=[m])]))
        self.assertEqual(r["status"], "PENDING_MEMOS_HISTORY", r)

    def test_answer_key_rejected(self):
        r = self.v(hist([reg(memos=[memo(contains_answer_key=True)])]))
        self.assertEqual(r["status"], "INVALID")

    def test_sender_self_ack_rejected(self):
        m = memo(status="acknowledged", ack_at=T1,
                 ack_by="deeprhys-chair")
        self.assertEqual(self.v(hist([reg(memos=[m])]))["status"],
                         "INVALID")

    def test_completed_without_ack_rejected(self):
        m = completed(ack_at=None, ack_by=None)
        r = self.v(hist([reg(memos=[m], declared=T3)]))
        self.assertEqual(r["status"], "INVALID")

    def test_completed_by_sender_rejected(self):
        m = completed(completed_by="deeprhys-chair")
        r = self.v(hist([reg(memos=[m], declared=T3)]))
        self.assertEqual(r["status"], "INVALID")

    def test_action_without_due_rejected(self):
        self.assertEqual(self.v(hist([reg(memos=[memo(due_at=None)])]))
                         ["status"], "INVALID")

    def test_info_memo_cannot_complete(self):
        m = completed(action_required=False, due_at=None)
        r = self.v(hist([reg(memos=[m], declared=T3)]))
        self.assertEqual(r["status"], "INVALID")

    def test_critical_from_seat_rejected(self):
        m = memo(priority="critical", sender="liudi-seat",
                 recipient="sentinel")
        self.assertEqual(self.v(hist([reg(memos=[m])]))["status"],
                         "INVALID")

    def test_disappeared_rejected(self):
        r = self.v(hist([reg(1), reg(2, memos=[], declared=T2)]))
        self.assertEqual(r["status"], "INVALID")

    def test_identity_rewrite_rejected(self):
        r = self.v(hist([reg(1),
                         reg(2, memos=[memo(subject="改口的主题")],
                             declared=T2)]))
        self.assertEqual(r["status"], "INVALID")

    def test_receipt_rewrite_rejected(self):
        acked = memo(status="acknowledged", ack_at=T1, ack_by="liudi-seat")
        done = completed(ack_at=T2)
        r = self.v(hist([reg(1, memos=[acked], declared=T2),
                         reg(2, memos=[done], declared=T3)]))
        self.assertEqual(r["status"], "INVALID")

    def test_forward_history_valid(self):
        acked = memo(status="acknowledged", ack_at=T1, ack_by="liudi-seat")
        r = self.v(hist([reg(1), reg(2, memos=[acked], declared=T2),
                         reg(3, memos=[completed()], declared=T3)]))
        self.assertEqual(r["status"], "VALID_MEMOS_HISTORY", r)

    def test_synthetic_and_price_rejected(self):
        p = hist([reg()]); p["synthetic"] = True
        self.assertEqual(self.v(p)["status"], "INVALID")
        p = hist([reg()]); p["price"] = 1
        self.assertEqual(self.v(p)["status"], "INVALID")

    def test_credential_rejected_not_echoed(self):
        p = hist([reg()]); p["api_key"] = "secret-value"
        r = self.v(p)
        self.assertEqual(r["status"], "INVALID")
        self.assertNotIn("secret-value", str(r))


if __name__ == "__main__":
    unittest.main()
