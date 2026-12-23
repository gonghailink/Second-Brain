import copy
import unittest

from security5 import SecurityAssurance, SecurityError


class Security5Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecurityAssurance(clock=lambda: self.now[0])
        core = self.sec.core
        p = core.propose_policy("collect", "run", ["platform"], [],
                                "alice", reason_hash="h1")
        core.approve_policy(p["proposal_id"], "bob")

    def _enforce_on(self):
        gov = self.sec.gov
        t = gov.propose_threshold(900, 3600, "alice", "rh")
        gov.approve_threshold(t["proposal_id"], "bob")
        gov.apply_threshold(1, "alice")
        d = gov.register_drill("global", "alice", "plan-h")
        gov.review_drill(d["drill_id"], "bob", "过", "ev-h")
        self.sec.close.request_enforce("alice", "ev", ["collect:run"])
        self.sec.close.approve_enforce("bob")

    def _closed_postmortem(self):
        d = self.sec.core.evaluate("mallory", "user", "pricing",
                                   "refund")
        inc = d["incident"]["incident_id"]
        self.sec.core.claim_incident(inc, "alice")
        self.sec.core.close_incident(inc, "alice", "ev-close")
        self.sec.close.postmortem(inc, "bob", "ev-pm")
        return inc

    def _channel_bad(self):
        for i in range(5):
            self.sec.core.evaluate(f"actor{i}", "user", "pricing",
                                   "refund")
        self.sec.ops.watchdog()
        self.now[0] += 7201
        breach = [n for n in self.sec.ops.watchdog()
                  if n["kind"] == "sla_breach"]
        for n in breach[:3]:
            for _ in range(3):
                self.sec.ops.retry_notice(n["key"])
        for n in breach[3:]:
            self.sec.ops.ack_notice(n["key"], "alice")
        self.assertEqual(self.sec.close.channel_health()["verdict"],
                         "不过")

    def test_watchdog_off_pending_not_guarded(self):
        r = self.sec.enforce_watchdog(["collect:run"])
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(r["enforce_state"], "off")
        self.assertFalse(r["auto_close"])

    def test_watchdog_on_ready_pass(self):
        self._enforce_on()
        r = self.sec.enforce_watchdog(["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["missing_gates"], [])

    def test_watchdog_drift_reports_once_no_auto_close(self):
        self._enforce_on()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.enforce_watchdog(["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertIn("not_frozen", r["missing_gates"])
        self.assertTrue(r["deviation_fresh"])
        self.assertFalse(r["auto_close"])
        self.assertEqual(self.sec.close.enforce["state"], "on")
        r2 = self.sec.enforce_watchdog(["collect:run"])
        self.assertFalse(r2["deviation_fresh"])

    def test_wiring_register_three_gates_and_dual_human(self):
        r = self.sec.register_wiring(["collect:run"], "carol", "ev",
                                     "on")
        self.assertEqual(r["verdict"], "待补")
        self._enforce_on()
        r = self.sec.register_wiring(["collect:run"], "carol", "ev",
                                     "off")
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(self.sec.wiring, [])
        with self.assertRaises(SecurityError):
            self.sec.register_wiring(["collect:run"], "bob", "ev",
                                     "on")  # 开闸批准人自验收拒
        with self.assertRaises(SecurityError):
            self.sec.register_wiring(["collect:run"], "bot", "ev",
                                     "on", registrar_type="ai")
        r = self.sec.register_wiring(["collect:run"], "carol", "ev",
                                     "on")
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(len(self.sec.wiring), 1)

    def test_review_schedule_soon_and_unknown(self):
        core = self.sec.core
        p = core.propose_policy("pricing", "view", ["platform"], [],
                                "alice", reason_hash="h2")
        core.approve_policy(p["proposal_id"], "bob")
        self.sec.close.register_policy_review(
            "collect", "run", 30, self.now[0] - 25 * 86400, "alice")
        r = self.sec.policy_review_schedule(warn_days=7)
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(r["due_soon"], ["collect:run"])
        self.assertEqual(r["unknown"], ["pricing:view"])
        self.assertFalse(r["auto_review"])
        self.now[0] += 6 * 86400
        r = self.sec.policy_review_schedule()
        self.assertEqual(r["due"], ["collect:run"])

    def test_action_requires_postmortem_and_verify_guards(self):
        d = self.sec.core.evaluate("mallory", "user", "pricing",
                                   "refund")
        inc = d["incident"]["incident_id"]
        with self.assertRaises(SecurityError):
            self.sec.add_action(inc, "alice", self.now[0] + 86400,
                                "th", "bob")
        inc = self._closed_postmortem()
        a = self.sec.add_action(inc, "alice", self.now[0] + 86400,
                                "th", "bob")
        with self.assertRaises(SecurityError):
            self.sec.verify_action(a["action_id"], "alice", "ev")
        with self.assertRaises(SecurityError):
            self.sec.verify_action(a["action_id"], "bot", "ev",
                                   verifier_type="ai")
        r = self.sec.verify_action(a["action_id"], "carol", "ev")
        self.assertEqual(r["status"], "verified")
        with self.assertRaises(SecurityError):
            self.sec.verify_action(a["action_id"], "dave", "ev2")

    def test_overdue_actions_report_only(self):
        inc = self._closed_postmortem()
        self.sec.add_action(inc, "alice", self.now[0] - 2 * 86400,
                            "th", "bob")
        r = self.sec.overdue_actions()
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(len(r["overdue"]), 1)
        self.assertGreaterEqual(r["overdue"][0]["overdue_days"], 2)
        self.assertFalse(r["auto_close"])

    def test_switch_proposal_blocked_when_health_not_bad(self):
        r = self.sec.propose_switch("alice", "rh")
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(self.sec.switches, {})

    def test_switch_dual_approve_and_receipt(self):
        self._channel_bad()
        r = self.sec.propose_switch("alice", "rh")
        sid = r["switch"]["switch_id"]
        with self.assertRaises(SecurityError):
            self.sec.approve_switch(sid, "alice")
        with self.assertRaises(SecurityError):
            self.sec.record_switch_receipt(sid, "carol", "ev")
        r = self.sec.approve_switch(sid, "bob")
        self.assertFalse(r["auto_switch"])
        with self.assertRaises(SecurityError):
            self.sec.record_switch_receipt(sid, "bob", "ev")
        r = self.sec.record_switch_receipt(sid, "carol", "ev")
        self.assertEqual(r["switch"]["status"], "executed")

    def test_handover_cadence_assumption_and_overdue(self):
        self.assertEqual(self.sec.handover_cadence()["verdict"],
                         "待补")
        self.assertEqual(self.sec.handover_cadence(12)["verdict"],
                         "待补")
        pack = self.sec.gov.handover_pack(["collect:run"])
        self.sec.close.sign_handover(pack, "alice", "bob")
        self.assertEqual(self.sec.handover_cadence(12)["verdict"],
                         "过")
        self.now[0] += 13 * 3600
        r = self.sec.handover_cadence(12)
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["auto_claim"])

    def test_assurance_report_no_payload_capacity_gate(self):
        self._enforce_on()
        r = self.sec.assurance_report(["collect:run"])
        self.assertEqual(r["body"]["capacity"]["verdict"], "待补")
        self.assertNotIn("payload", str(r["body"]))
        r = self.sec.assurance_report(
            ["collect:run"],
            assumptions={"evals_per_day": 1000,
                         "incidents_per_day": 10},
            interval_hours=12)
        self.assertEqual(r["body"]["capacity"]["verdict"], "过")
        self.assertEqual(r["body"]["watchdog"]["verdict"], "过")

    def test_checkpoint_restore_and_tamper(self):
        self._enforce_on()
        self.sec.register_wiring(["collect:run"], "carol", "ev",
                                 "on")
        cp = self.sec.checkpoint()
        self.sec.close.close_enforce("alice")
        self.sec.restore(cp)
        self.assertEqual(self.sec.close.enforce["state"], "on")
        self.assertEqual(len(self.sec.wiring), 1)
        bad = copy.deepcopy(cp)
        bad["body"]["wiring"] = []
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_audit_drain_cursor_idempotent(self):
        self._enforce_on()
        self.sec.register_wiring(["collect:run"], "carol", "ev",
                                 "on")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(r["event_id"].startswith("security5:")
                            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])


if __name__ == "__main__":
    unittest.main()
