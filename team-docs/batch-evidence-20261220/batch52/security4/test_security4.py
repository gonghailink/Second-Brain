import copy
import unittest

from security4 import SecurityClose, SecurityError


class Security4Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecurityClose(clock=lambda: self.now[0])
        core = self.sec.core
        p = core.propose_policy("collect", "run", ["platform"], [],
                                "alice", reason_hash="h1")
        core.approve_policy(p["proposal_id"], "bob")

    def _ready(self):
        gov = self.sec.gov
        t = gov.propose_threshold(900, 3600, "alice", "rh")
        gov.approve_threshold(t["proposal_id"], "bob")
        gov.apply_threshold(1, "alice")
        d = gov.register_drill("global", "alice", "plan-h")
        gov.review_drill(d["drill_id"], "bob", "过", "ev-h")

    def test_readiness_missing_gates_pending(self):
        r = self.sec.enforce_readiness(["collect:run"])
        self.assertEqual(r["verdict"], "待补")
        self.assertIn("threshold_applied", r["missing_gates"])
        self.assertIn("drill_passed", r["missing_gates"])
        self.assertTrue(r["gates"]["coverage"])

    def test_readiness_no_list_not_ready(self):
        self._ready()
        r = self.sec.enforce_readiness()
        self.assertEqual(r["verdict"], "待补")
        self.assertFalse(r["gates"]["coverage"])

    def test_enforce_dual_approve_flow(self):
        self._ready()
        r = self.sec.request_enforce("alice", "ev", ["collect:run"])
        self.assertEqual(r["state"], "requested")
        with self.assertRaises(SecurityError):
            self.sec.approve_enforce("alice")  # 自批拒
        with self.assertRaises(SecurityError):
            self.sec.approve_enforce("bot", approver_type="ai")
        r = self.sec.approve_enforce("bob")
        self.assertEqual(r["state"], "on")
        self.assertEqual(self.sec.close_enforce("alice")["state"], "off")

    def test_enforce_request_not_ready_no_open(self):
        r = self.sec.request_enforce("alice", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(self.sec.enforce["state"], "off")
        with self.assertRaises(SecurityError):
            self.sec.approve_enforce("bob")

    def test_policy_review_due_unknown_then_due(self):
        r = self.sec.policy_review_due()
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(r["unknown"], ["collect:run"])
        self.sec.register_policy_review(
            "collect", "run", 30, self.now[0] - 31 * 86400, "alice")
        r = self.sec.policy_review_due()
        self.assertEqual(len(r["due"]), 1)
        self.assertGreaterEqual(r["due"][0]["overdue_days"], 1)

    def test_review_policy_guards_and_clears_due(self):
        self.sec.register_policy_review(
            "collect", "run", 30, self.now[0] - 31 * 86400, "alice")
        with self.assertRaises(SecurityError):
            self.sec.review_policy("collect", "run", "bob", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_policy("collect", "run", "bot", "ev",
                                   reviewer_type="ai")
        r = self.sec.review_policy("collect", "run", "carol", "ev")
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(self.sec.policy_review_due()["verdict"], "过")

    def _closed_incident(self):
        d = self.sec.core.evaluate("mallory", "user", "pricing",
                                   "refund")
        self.assertEqual(d["decision"], "deny")
        inc = d["incident"]["incident_id"]
        self.sec.core.claim_incident(inc, "alice")
        self.sec.core.close_incident(inc, "alice", "ev-close")
        return inc

    def test_postmortem_gap_and_dual_human(self):
        inc = self._closed_incident()
        self.assertEqual(self.sec.postmortem_gaps()["missing_postmortem"],
                         [inc])
        with self.assertRaises(SecurityError):
            self.sec.postmortem(inc, "alice", "ev")  # 关闭人自复盘拒
        with self.assertRaises(SecurityError):
            self.sec.postmortem(inc, "bot", "ev", reviewer_type="ai")
        self.sec.postmortem(inc, "bob", "ev")
        self.assertEqual(self.sec.postmortem_gaps()["verdict"], "过")
        with self.assertRaises(SecurityError):
            self.sec.postmortem(inc, "carol", "ev2")

    def test_postmortem_open_incident_rejected(self):
        d = self.sec.core.evaluate("mallory", "user", "pricing",
                                   "refund")
        with self.assertRaises(SecurityError):
            self.sec.postmortem(d["incident"]["incident_id"], "bob", "ev")

    def test_channel_health_sample_gate_then_rate(self):
        self.assertEqual(self.sec.channel_health()["verdict"], "待补")
        for i in range(5):
            self.sec.core.evaluate(f"actor{i}", "user", "pricing",
                                   "refund")
        self.sec.ops.watchdog()  # 首见登记 (security2 计龄接缝)
        self.now[0] += 7201
        notices = self.sec.ops.watchdog()
        breach = [n for n in notices if n["kind"] == "sla_breach"]
        self.assertEqual(len(breach), 5)
        for n in breach[:3]:
            for _ in range(3):
                self.sec.ops.retry_notice(n["key"])
        for n in breach[3:]:
            self.sec.ops.ack_notice(n["key"], "alice")
        r = self.sec.channel_health()
        self.assertEqual(r["sample"], 5)
        self.assertEqual(r["failure_rate"], 0.6)
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["auto_switch"])

    def test_handover_dual_sign(self):
        pack = self.sec.gov.handover_pack(["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.sign_handover(pack, "alice", "alice")
        bad = copy.deepcopy(pack)
        bad["body"]["frozen_global"] = True
        with self.assertRaises(SecurityError):
            self.sec.sign_handover(bad, "alice", "bob")
        r = self.sec.sign_handover(pack, "alice", "bob")
        self.assertFalse(r["auto_claim"])
        self.assertEqual(len(self.sec.handovers), 1)

    def test_monthly_report_no_payload(self):
        self._ready()
        r = self.sec.monthly_report(["collect:run"])
        self.assertEqual(r["body"]["enforce_state"], "off")
        self.assertEqual(r["body"]["readiness"]["verdict"], "过")
        self.assertNotIn("payload", str(r["body"]))

    def test_checkpoint_restore_and_tamper(self):
        self._ready()
        self.sec.request_enforce("alice", "ev", ["collect:run"])
        self.sec.approve_enforce("bob")
        cp = self.sec.checkpoint()
        self.sec.close_enforce("alice")
        self.sec.restore(cp)
        self.assertEqual(self.sec.enforce["state"], "on")
        bad = copy.deepcopy(cp)
        bad["body"]["enforce"]["state"] = "off"
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_audit_drain_cursor_idempotent(self):
        self._ready()
        self.sec.request_enforce("alice", "ev", ["collect:run"])
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(r["event_id"].startswith("security4:")
                            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])


if __name__ == "__main__":
    unittest.main()
