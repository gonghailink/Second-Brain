import unittest

from security2 import SecurityOps, SecurityError


def make():
    t = [1000.0]
    ops = SecurityOps(clock=lambda: t[0], sla_warn=100, sla_breach=300)
    return ops, t


def deny_one(ops, actor="u1"):
    return ops.core.evaluate(actor, "user", "collect", "run")


class TestSecurity2(unittest.TestCase):
    def test_coverage_no_list_pending(self):
        ops, _ = make()
        r = ops.coverage()
        self.assertEqual(r["verdict"], "待补")
        self.assertIsNone(r["missing"])

    def test_coverage_missing_and_ready(self):
        ops, _ = make()
        p = ops.core.propose_policy("collect", "run", ["platform"], [],
                                    "alice")
        ops.core.approve_policy(p["proposal_id"], "bob")
        r = ops.coverage(["collect:run", "pricing:close"])
        self.assertEqual(r["missing"], ["pricing:close"])
        self.assertFalse(r["enforce_ready"])
        r2 = ops.coverage(["collect:run"])
        self.assertEqual(r2["verdict"], "过")
        self.assertTrue(r2["enforce_ready"])

    def test_roster_human_only_and_overlap(self):
        ops, _ = make()
        with self.assertRaises(SecurityError):
            ops.add_human("bot", "ai")
        ops.add_human("alice")
        ops.add_shift("alice", 0, 2000)
        with self.assertRaises(SecurityError):
            ops.add_shift("alice", 1000, 3000)

    def test_suggest_no_duty_pending(self):
        ops, _ = make()
        self.assertEqual(ops.suggest_assignee(1000)["verdict"], "待补")

    def test_suggest_lightest_load(self):
        ops, _ = make()
        for h in ("alice", "bob"):
            ops.add_human(h)
            ops.add_shift(h, 0, 5000)
        deny_one(ops)
        inc = list(ops.core.incidents.values())[0]
        ops.core.claim_incident(inc["incident_id"], "alice")
        r = ops.suggest_assignee(1000)
        self.assertEqual(r["assignee"], "bob")

    def test_watchdog_warn_breach_once(self):
        ops, t = make()
        deny_one(ops)
        self.assertEqual(ops.watchdog(1000), [])
        w = ops.watchdog(1150)
        self.assertEqual([n["kind"] for n in w], ["sla_warn"])
        self.assertEqual(ops.watchdog(1200), [])
        b = ops.watchdog(1400)
        self.assertEqual([n["kind"] for n in b], ["sla_breach"])

    def test_notice_ack_and_retry_cap(self):
        ops, _ = make()
        deny_one(ops)
        ops.watchdog(1000)
        key = ops.watchdog(1150)[0]["key"]
        with self.assertRaises(SecurityError):
            ops.ack_notice(key, "bot", "ai")
        ops.retry_notice(key)
        ops.retry_notice(key)
        self.assertEqual(ops.retry_notice(key)["status"], "escalated")
        ops.ack_notice(key, "alice")
        with self.assertRaises(SecurityError):
            ops.retry_notice(key)

    def test_calibration_sample_gate(self):
        ops, _ = make()
        deny_one(ops)
        self.assertEqual(ops.calibration()["verdict"], "待补")
        for i in range(35):
            deny_one(ops, actor=f"u{i}")
        r = ops.calibration()
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["auto_apply"])

    def test_transparency_no_payload(self):
        ops, _ = make()
        ops.core.evaluate("u1", "user", "collect", "run",
                          payload={"note": "hello-secret-text"})
        rep = ops.transparency_report(["collect:run"])
        self.assertNotIn("hello-secret-text", str(rep))
        self.assertEqual(rep["body"]["open_incidents"], 1)

    def test_checkpoint_restore_and_tamper(self):
        ops, _ = make()
        ops.add_human("alice")
        ops.add_shift("alice", 0, 5000)
        deny_one(ops)
        cp = ops.checkpoint()
        # 真接缝: core 检查点绑同一审计账本, 跨实例恢复须先迁账本
        ops.roster.clear()
        ops.restore(cp)
        self.assertEqual(ops.on_duty(1000), ["alice"])
        self.assertEqual(len(ops.core.incidents), 1)
        cp["body"]["roster"] = ["mallory"]
        with self.assertRaises(SecurityError):
            ops.restore(cp)

    def test_audit_drain_cursor(self):
        ops, _ = make()
        deny_one(ops)
        ops.watchdog(1000)
        ops.watchdog(1150)
        d1 = ops.audit_drain(0)
        self.assertEqual(len(d1["rows"]), 1)
        self.assertEqual(ops.audit_drain(d1["cursor"])["rows"], [])


if __name__ == "__main__":
    unittest.main()
