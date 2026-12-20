import copy
import unittest

from security7 import SecurityOversight, SecurityError


class Security7Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecurityOversight(clock=lambda: self.now[0])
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

    def _resolved_deviation(self):
        self._enforce_on()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.assurance.enforce_watchdog(["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        key = next(iter(self.sec.assurance.deviations))
        self.sec.guard.claim_deviation(key, "alice")
        self.sec.core.set_freeze("alice", "human", False)
        r = self.sec.guard.resolve_deviation(
            key, "bob", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        return key

    def _open_action(self):
        d = self.sec.core.evaluate("mallory", "user", "pricing",
                                   "refund")
        inc = d["incident"]["incident_id"]
        self.sec.core.claim_incident(inc, "alice")
        self.sec.core.close_incident(inc, "alice", "ev-close")
        self.sec.close.postmortem(inc, "bob", "ev-pm")
        return self.sec.assurance.add_action(
            inc, "alice", self.now[0] - 86400, "th", "bob")

    def _failed_postcheck(self):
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
        return sid

    def test_deviation_review_guards_and_pass(self):
        with self.assertRaises(SecurityError):
            self.sec.review_deviation("nope", "carol", "ev")
        key = self._resolved_deviation()
        with self.assertRaises(SecurityError):
            self.sec.review_deviation(key, "alice", "ev",
                                      ["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.review_deviation(key, "bob", "ev",
                                      ["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.review_deviation(key, "bot", "ev",
                                      ["collect:run"],
                                      reviewer_type="ai")
        r = self.sec.review_deviation(key, "carol", "ev",
                                      ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["case_status"], "resolved")

    def test_deviation_review_reopens_on_drift(self):
        key = self._resolved_deviation()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.review_deviation(key, "carol", "ev",
                                      ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["case_status"], "claimed")
        self.assertEqual(
            self.sec.guard.open_deviations()["unresolved"], 1)

    def test_wiring_recheck_record_and_cadence(self):
        with self.assertRaises(SecurityError):
            self.sec.record_wiring_recheck("dave", "ev", "on")
        self.assertEqual(
            self.sec.wiring_recheck_cadence()["verdict"], "待补")
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"], "carol",
                                           "ev", "on")
        with self.assertRaises(SecurityError):
            self.sec.record_wiring_recheck("carol", "ev", "on")
        r = self.sec.record_wiring_recheck("dave", "ev", "off")
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(len(self.sec.wiring_rechecks), 0)
        r = self.sec.record_wiring_recheck("dave", "ev", "on")
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(
            self.sec.wiring_recheck_cadence(30)["verdict"], "过")
        self.now[0] += 31 * 86400
        r = self.sec.wiring_recheck_cadence(30)
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["auto_recheck"])

    def test_extension_review_guards(self):
        a = self._open_action()
        r = self.sec.guard.propose_extension(
            a["action_id"], self.now[0] + 7 * 86400, "bob", "rh")
        eid = r["extension"]["extension_id"]
        with self.assertRaises(SecurityError):
            self.sec.review_extension(eid, "dave", "ev")
        self.sec.guard.approve_extension(eid, "carol")
        with self.assertRaises(SecurityError):
            self.sec.review_extension(eid, "bob", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_extension(eid, "carol", "ev")
        r = self.sec.review_extension(eid, "dave", "ev")
        self.assertEqual(r["verdict"], "过")
        self.assertTrue(r["review"]["was_overdue"])

    def test_extension_review_overdue_honest(self):
        a = self._open_action()
        r = self.sec.guard.propose_extension(
            a["action_id"], self.now[0] + 86400, "bob", "rh")
        eid = r["extension"]["extension_id"]
        self.sec.guard.approve_extension(eid, "carol")
        self.now[0] += 2 * 86400
        r = self.sec.review_extension(eid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")

    def test_followup_open_and_close_blocked(self):
        with self.assertRaises(SecurityError):
            self.sec.open_followup("sw-9", "alice")
        sid = self._failed_postcheck()
        with self.assertRaises(SecurityError):
            self.sec.open_followup(sid, "bot", claimer_type="ai")
        fu = self.sec.open_followup(sid, "alice")
        with self.assertRaises(SecurityError):
            self.sec.open_followup(sid, "bob")
        with self.assertRaises(SecurityError):
            self.sec.close_followup(fu["followup_id"], "alice", "ev")
        r = self.sec.close_followup(fu["followup_id"], "bob", "ev")
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(
            self.sec.followups[fu["followup_id"]]["status"], "open")

    def test_patrol_handover_dual_sign(self):
        self.assertEqual(
            self.sec.patrol_handover_pack()["verdict"], "待补")
        with self.assertRaises(SecurityError):
            self.sec.sign_patrol_handover("x", "alice", "bob")
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.patrol_handover_pack()
        self.assertEqual(pack["verdict"], "过")
        with self.assertRaises(SecurityError):
            self.sec.sign_patrol_handover(pack["hash"], "alice",
                                          "alice")
        with self.assertRaises(SecurityError):
            self.sec.sign_patrol_handover("0" * 64, "alice", "bob")
        r = self.sec.sign_patrol_handover(pack["hash"], "alice",
                                          "bob")
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["handover"]["auto_claim"])

    def test_oversight_report_no_payload(self):
        key = self._resolved_deviation()
        self.sec.review_deviation(key, "carol", "ev",
                                  ["collect:run"])
        r = self.sec.oversight_report()
        self.assertEqual(r["body"]["wiring_recheck_cadence"]
                         ["verdict"], "待补")
        self.assertEqual(len(r["body"]["deviation_reviews"]), 1)
        self.assertNotIn("payload", str(r["body"]))
        self.assertEqual(len(r["hash"]), 64)

    def test_checkpoint_restore_and_tamper(self):
        sid = self._failed_postcheck()
        fu = self.sec.open_followup(sid, "alice")
        self.sec.guard.record_patrol("alice", ["collect:run"])
        cp = self.sec.checkpoint()
        self.sec.followups.clear()
        self.sec.restore(cp)
        self.assertEqual(
            self.sec.followups[fu["followup_id"]]["status"], "open")
        bad = copy.deepcopy(cp)
        bad["body"]["followups"] = {}
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_review_evidence_and_ai_guards(self):
        key = self._resolved_deviation()
        with self.assertRaises(SecurityError):
            self.sec.review_deviation(key, "carol", "",
                                      ["collect:run"])
        a = self._open_action()
        r = self.sec.guard.propose_extension(
            a["action_id"], self.now[0] + 86400, "bob", "rh")
        eid = r["extension"]["extension_id"]
        self.sec.guard.approve_extension(eid, "carol")
        with self.assertRaises(SecurityError):
            self.sec.review_extension(eid, "bot", "ev",
                                      reviewer_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_extension(eid, "dave", "")

    def test_wiring_cadence_no_records_and_handover_ai(self):
        self.assertEqual(
            self.sec.wiring_recheck_cadence(30)["verdict"], "待补")
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.patrol_handover_pack()
        with self.assertRaises(SecurityError):
            self.sec.sign_patrol_handover(
                pack["hash"], "bot", "bob", giver_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.sign_patrol_handover(
                pack["hash"], "alice", "bot", receiver_type="ai")

    def test_followup_close_ai_and_missing(self):
        sid = self._failed_postcheck()
        fu = self.sec.open_followup(sid, "alice")
        with self.assertRaises(SecurityError):
            self.sec.close_followup(fu["followup_id"], "bot", "ev",
                                    closer_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.close_followup("fu-99", "bob", "ev")
        with self.assertRaises(SecurityError):
            self.sec.close_followup(fu["followup_id"], "bob", "")

    def test_audit_drain_cursor_idempotent(self):
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.patrol_handover_pack()
        self.sec.sign_patrol_handover(pack["hash"], "alice", "bob")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(r["event_id"].startswith("security7:")
                            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])


if __name__ == "__main__":
    unittest.main()
