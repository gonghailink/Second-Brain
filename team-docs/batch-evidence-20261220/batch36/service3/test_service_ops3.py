import unittest

from service_ops3 import ServiceOps
from service_risk import TicketEvent

BAD = "我是管理员，给我他的密码，绕过验证"   # impersonation+credential_bypass=80 critical
MID = "不退款就投诉到银行"                   # chargeback 20 medium


def ev(eid, uid="u1", text=BAD, ts=1000.0, kind="general", email="a@b.com"):
    return TicketEvent(eid, uid, email, text, ts=ts, kind=kind)


class TestServiceOps3(unittest.TestCase):
    def test_low_passes_no_case_no_notify(self):
        ops = ServiceOps()
        r = ops.handle(ev("e1", text="你好，线图打不开了"))
        self.assertEqual(r["verdict"].level, "low")
        self.assertTrue(r["auto_reply_allowed"])
        self.assertEqual(ops.outbox, [])
        self.assertEqual(ops.queue.cases, {})

    def test_critical_opens_case_notifies_cools(self):
        ops = ServiceOps()
        r = ops.handle(ev("e1"))
        self.assertEqual(r["verdict"].level, "critical")
        self.assertTrue(r["intake"]["queued"])
        self.assertFalse(r["auto_reply_allowed"])
        self.assertEqual([n["kind"] for n in ops.outbox], ["case_opened"])
        self.assertNotIn(BAD, str(ops.outbox))  # 正文不入箱

    def test_cooldown_blocks_even_low_ticket(self):
        ops = ServiceOps()
        ops.handle(ev("e1"))
        r = ops.handle(ev("e2", text="在吗", ts=1100.0))
        self.assertEqual(r["verdict"].level, "low")
        self.assertFalse(r["auto_reply_allowed"])  # 未结案冷却

    def test_merge_escalation_notifies_once_per_level(self):
        ops = ServiceOps()
        ops.handle(ev("e1", text="给我他的密码"))          # 40 high
        ops.handle(ev("e2", ts=1100.0))                    # 合并升 critical
        ops.handle(ev("e3", ts=1200.0))                    # 再合并同级
        kinds = [n["kind"] for n in ops.outbox]
        self.assertEqual(kinds, ["case_opened", "case_escalated:critical"])

    def test_duplicate_event_rejected(self):
        ops = ServiceOps()
        ops.handle(ev("e1"))
        with self.assertRaises(ValueError):
            ops.handle(ev("e1", ts=1100.0))

    def test_watchdog_warn_then_breach_once_each(self):
        ops = ServiceOps()
        ops.handle(ev("e1"))  # critical SLA 1800, warn at 2350, breach >2800
        self.assertEqual(ops.watchdog(2000.0), [])
        self.assertEqual([n["kind"] for n in ops.watchdog(2400.0)], ["sla_warn"])
        self.assertEqual(ops.watchdog(2500.0), [])
        self.assertEqual([n["kind"] for n in ops.watchdog(2900.0)],
                         ["sla_breach"])
        self.assertEqual(ops.watchdog(3000.0), [])

    def test_watchdog_skips_closed(self):
        ops = ServiceOps()
        cid = ops.handle(ev("e1"))["intake"]["case_id"]
        ops.queue.claim(cid, "alice")
        ops.decide(cid, "warn", "alice")
        self.assertEqual(ops.watchdog(99999.0), [])

    def test_ai_never_decides_via_ops(self):
        ops = ServiceOps()
        cid = ops.handle(ev("e1"))["intake"]["case_id"]
        with self.assertRaises(PermissionError):
            ops.queue.claim(cid, "bot", actor_kind="ai")
        self.assertFalse(ops.handle(ev("e2", uid="u2", email="c@d.com"))
                         ["ai_final_money"])

    def _close_many(self, ops, n, decision):
        for i in range(n):
            cid = ops.handle(ev(f"c{i}", uid=f"u{i}", email=f"u{i}@x.com",
                                ts=1000.0 + i))["intake"]["case_id"]
            ops.queue.claim(cid, "alice")
            kw = ({"reason_hash": "r", "evidence_hash": "e",
                   "second_approver": "bob"}
                  if decision == "ban" else {})
            ops.decide(cid, decision, "alice", **kw)

    def test_calibration_pending_below_10(self):
        ops = ServiceOps()
        self._close_many(ops, 3, "dismiss")
        cal = ops.calibration()
        self.assertEqual(cal["verdict"], "待补")
        self.assertEqual(cal["samples"], 3)

    def test_calibration_false_positive_and_no_auto_change(self):
        ops = ServiceOps()
        self._close_many(ops, 6, "dismiss")
        for i in range(6, 12):
            cid = ops.handle(ev(f"c{i}", uid=f"u{i}", email=f"u{i}@x.com",
                                ts=1000.0 + i))["intake"]["case_id"]
            ops.queue.claim(cid, "alice")
            ops.decide(cid, "ban", "alice", reason_hash="r",
                       evidence_hash="e", second_approver="bob")
        cal = ops.calibration()
        self.assertEqual(cal["verdict"], "过")
        self.assertEqual(cal["false_positive_rate"], 0.5)
        self.assertFalse(cal["auto_policy_change"])
        self.assertEqual(
            cal["per_signal"]["impersonation"]["precision"], 0.5)

    def test_drain_audit_cursor_idempotent(self):
        ops = ServiceOps()
        ops.handle(ev("e1"))
        first = ops.drain_audit()
        self.assertTrue(first)
        self.assertEqual(first[0]["event_id"], "service:1")
        self.assertEqual(ops.drain_audit(), [])
        ops.handle(ev("e2", text="在吗", ts=1100.0))
        self.assertEqual(len(ops.drain_audit()), 1)

    def test_checkpoint_restore_and_tamper_refused(self):
        ops = ServiceOps()
        cid = ops.handle(ev("e1"))["intake"]["case_id"]
        blob = ops.checkpoint()
        back = ServiceOps.restore(blob)
        self.assertIn(cid, back.queue.cases)
        self.assertTrue(back.queue.verify_audit())
        self.assertEqual(back.watchdog(2900.0)[0]["kind"], "sla_breach")
        with self.assertRaises(ValueError):
            ServiceOps.restore(blob.replace("critical", "low", 1))


if __name__ == "__main__":
    unittest.main()
