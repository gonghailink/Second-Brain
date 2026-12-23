import copy
import unittest

from security8 import SecuritySupervision, SecurityError


class Security8Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecuritySupervision(clock=lambda: self.now[0])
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

    def _review_failed_then_reresolved(self):
        self._enforce_on()
        self.sec.core.set_freeze("alice", "human", True)
        self.sec.assurance.enforce_watchdog(["collect:run"])
        key = next(iter(self.sec.assurance.deviations))
        self.sec.guard.claim_deviation(key, "alice")
        self.sec.core.set_freeze("alice", "human", False)
        self.sec.guard.resolve_deviation(key, "bob", "ev",
                                         ["collect:run"])
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.oversight.review_deviation(
            key, "carol", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.sec.core.set_freeze("alice", "human", False)
        r = self.sec.guard.resolve_deviation(key, "bob", "ev2",
                                             ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        return key

    def _failed_followup(self):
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
        r = self.sec.assurance.propose_switch("alice", "rh")
        sid = r["switch"]["switch_id"]
        self.sec.assurance.approve_switch(sid, "bob")
        self.sec.assurance.record_switch_receipt(sid, "carol", "ev")
        r = self.sec.guard.record_postcheck(sid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        return self.sec.oversight.open_followup(sid, "alice")

    def test_reverify_guards_and_pass(self):
        with self.assertRaises(SecurityError):
            self.sec.reverify_deviation("nope", "dave", "ev",
                                        ["collect:run"])
        key = self._review_failed_then_reresolved()
        for who in ("alice", "bob", "carol"):
            with self.assertRaises(SecurityError):
                self.sec.reverify_deviation(key, who, "ev",
                                            ["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.reverify_deviation(key, "bot", "ev",
                                        ["collect:run"],
                                        verifier_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.reverify_deviation(key, "dave", "",
                                        ["collect:run"])
        r = self.sec.reverify_deviation(key, "dave", "ev",
                                        ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["case_status"], "resolved")

    def test_reverify_drift_reopens(self):
        key = self._review_failed_then_reresolved()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.reverify_deviation(key, "dave", "ev",
                                        ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["case_status"], "claimed")

    def test_overdue_disposition_and_review(self):
        r = self.sec.record_overdue_disposition("alice", "ev")
        self.assertEqual(r["verdict"], "待补")
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"], "carol",
                                           "ev", "on")
        with self.assertRaises(SecurityError):
            self.sec.record_overdue_disposition("alice", "ev", 30)
        self.now[0] += 31 * 86400
        r = self.sec.record_overdue_disposition("alice", "ev", 30)
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["cadence_still"], "不过")
        did = r["record"]["disposition_id"]
        with self.assertRaises(SecurityError):
            self.sec.review_overdue_disposition(did, "alice", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_overdue_disposition(did, "bot", "ev",
                                                reviewer_type="ai")
        r = self.sec.review_overdue_disposition(did, "bob", "ev")
        self.assertEqual(r["verdict"], "不过")

    def test_followup_escalation_and_ack(self):
        fu = self._failed_followup()
        fid = fu["followup_id"]
        r = self.sec.escalate_followup(fid, "bob", "ev")
        self.assertEqual(r["verdict"], "待补")
        with self.assertRaises(SecurityError):
            self.sec.escalate_followup(fid, "bob", "ev", 7)
        self.now[0] += 8 * 86400
        r = self.sec.escalate_followup(fid, "bob", "ev", 7)
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["followup_status"], "open")
        with self.assertRaises(SecurityError):
            self.sec.escalate_followup(fid, "carol", "ev", 7)
        for who in ("alice", "bob"):
            with self.assertRaises(SecurityError):
                self.sec.acknowledge_escalation(fid, who, "ev")
        r = self.sec.acknowledge_escalation(fid, "carol", "ev")
        self.assertEqual(r["verdict"], "过")
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_escalation(fid, "dave", "ev")

    def test_handover_ack_and_cadence(self):
        self.assertEqual(
            self.sec.handover_ack_cadence()["verdict"], "待补")
        self.assertEqual(
            self.sec.handover_ack_cadence(7)["verdict"], "待补")
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.oversight.patrol_handover_pack()
        self.sec.oversight.sign_patrol_handover(
            pack["hash"], "alice", "bob")
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_handover(pack["hash"], "alice",
                                          "ev")
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_handover(pack["hash"], "bot", "ev",
                                          receiver_type="ai")
        self.assertEqual(
            self.sec.handover_ack_cadence(7)["verdict"], "过")
        r = self.sec.acknowledge_handover(pack["hash"], "bob", "ev")
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["ack"]["auto_claim"])
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_handover(pack["hash"], "bob", "ev")
        self.now[0] += 8 * 86400
        r = self.sec.handover_ack_cadence(7)
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["auto_claim"])

    def test_supervision_report_priority_no_payload(self):
        r = self.sec.supervision_report()
        self.assertEqual(r["verdict"], "待补")
        self.assertNotIn("payload", str(r["body"]))
        self.assertEqual(len(r["hash"]), 64)
        key = self._review_failed_then_reresolved()
        self.sec.core.set_freeze("alice", "human", True)
        self.sec.reverify_deviation(key, "dave", "ev",
                                    ["collect:run"])
        r = self.sec.supervision_report()
        self.assertEqual(r["verdict"], "不过")

    def test_checkpoint_restore_and_tamper(self):
        fu = self._failed_followup()
        self.now[0] += 8 * 86400
        self.sec.escalate_followup(fu["followup_id"], "bob", "ev", 7)
        cp = self.sec.checkpoint()
        self.sec.escalations.clear()
        self.sec.restore(cp)
        self.assertIn(fu["followup_id"], self.sec.escalations)
        bad = copy.deepcopy(cp)
        bad["body"]["escalations"] = {}
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_missing_records_guards(self):
        with self.assertRaises(SecurityError):
            self.sec.review_overdue_disposition("od-9", "bob", "ev")
        with self.assertRaises(SecurityError):
            self.sec.escalate_followup("fu-9", "bob", "ev", 7)
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_escalation("fu-9", "bob", "ev")
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_handover("0" * 64, "bob", "ev")

    def test_escalation_evidence_and_ai_guards(self):
        fu = self._failed_followup()
        self.now[0] += 8 * 86400
        with self.assertRaises(SecurityError):
            self.sec.escalate_followup(fu["followup_id"], "bot",
                                       "ev", 7, actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.escalate_followup(fu["followup_id"], "bob",
                                       "", 7)
        self.sec.escalate_followup(fu["followup_id"], "bob", "ev", 7)
        with self.assertRaises(SecurityError):
            self.sec.acknowledge_escalation(fu["followup_id"],
                                            "carol", "")

    def test_overdue_disposition_evidence_guard(self):
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"], "carol",
                                           "ev", "on")
        self.now[0] += 31 * 86400
        with self.assertRaises(SecurityError):
            self.sec.record_overdue_disposition("alice", "", 30)
        with self.assertRaises(SecurityError):
            self.sec.record_overdue_disposition(
                "bot", "ev", 30, actor_type="ai")

    def test_audit_drain_cursor_idempotent(self):
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.oversight.patrol_handover_pack()
        self.sec.oversight.sign_patrol_handover(
            pack["hash"], "alice", "bob")
        self.sec.acknowledge_handover(pack["hash"], "bob", "ev")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(r["event_id"].startswith("security8:")
                            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])


if __name__ == "__main__":
    unittest.main()
