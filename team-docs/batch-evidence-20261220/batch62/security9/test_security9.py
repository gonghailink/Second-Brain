import copy
import unittest

from security9 import SecuritySupervisionClosure, SecurityError


class Security9Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecuritySupervisionClosure(
            clock=lambda: self.now[0])
        self.sup = self.sec.supervision
        p = self.sec.core.propose_policy(
            "collect", "run", ["platform"], [], "alice",
            reason_hash="h1")
        self.sec.core.approve_policy(p["proposal_id"], "bob")

    def _enforce_on(self):
        gov = self.sec.gov
        t = gov.propose_threshold(900, 3600, "alice", "rh")
        gov.approve_threshold(t["proposal_id"], "bob")
        gov.apply_threshold(1, "alice")
        d = gov.register_drill("global", "alice", "plan-h")
        gov.review_drill(d["drill_id"], "bob", "过", "ev-h")
        self.sec.close.request_enforce("alice", "ev", ["collect:run"])
        self.sec.close.approve_enforce("bob")

    def _reverified(self):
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
        self.sec.guard.resolve_deviation(key, "bob", "ev2",
                                         ["collect:run"])
        r = self.sup.reverify_deviation(key, "dave", "ev",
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

    def _handover_acked(self):
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.oversight.patrol_handover_pack()
        self.sec.oversight.sign_patrol_handover(
            pack["hash"], "alice", "bob")
        self.sup.acknowledge_handover(pack["hash"], "bob", "ev")
        return pack["hash"]

    def test_reverify_review_guards_and_pass(self):
        with self.assertRaises(SecurityError):
            self.sec.review_reverification("nope", "erin", "ev",
                                           ["collect:run"])
        key = self._reverified()
        for who in ("alice", "bob", "carol", "dave"):
            with self.assertRaises(SecurityError):
                self.sec.review_reverification(
                    key, who, "ev", ["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.review_reverification(
                key, "bot", "ev", ["collect:run"],
                reviewer_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_reverification(key, "erin", "",
                                           ["collect:run"])
        r = self.sec.review_reverification(key, "erin", "ev",
                                           ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["case_status"], "resolved")
        with self.assertRaises(SecurityError):
            self.sec.review_reverification(key, "frank", "ev",
                                           ["collect:run"])

    def test_reverify_review_drift_reopens(self):
        key = self._reverified()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.review_reverification(key, "erin", "ev",
                                           ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["case_status"], "claimed")

    def test_disposition_supervision(self):
        with self.assertRaises(SecurityError):
            self.sec.supervise_disposition_review("od-9", "carol",
                                                  "ev")
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"], "carol",
                                           "ev", "on")
        self.now[0] += 31 * 86400
        r = self.sup.record_overdue_disposition("alice", "ev", 30)
        did = r["record"]["disposition_id"]
        self.sup.review_overdue_disposition(did, "bob", "ev")
        for who in ("alice", "bob"):
            with self.assertRaises(SecurityError):
                self.sec.supervise_disposition_review(did, who,
                                                       "ev")
        with self.assertRaises(SecurityError):
            self.sec.supervise_disposition_review(
                did, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.supervise_disposition_review(did, "carol", "")
        r = self.sec.supervise_disposition_review(did, "carol",
                                                  "ev")
        self.assertEqual(r["verdict"], "不过")
        with self.assertRaises(SecurityError):
            self.sec.supervise_disposition_review(did, "dave", "ev")

    def test_escalation_supervision_open_fails(self):
        fu = self._failed_followup()
        fid = fu["followup_id"]
        with self.assertRaises(SecurityError):
            self.sec.supervise_escalation(fid, "dave", "ev")
        self.now[0] += 8 * 86400
        self.sup.escalate_followup(fid, "bob", "ev", 7)
        r = self.sec.supervise_escalation(fid, "dave", "ev")
        self.assertEqual(r["verdict"], "待补")
        self.sup.acknowledge_escalation(fid, "carol", "ev")
        for who in ("alice", "bob", "carol"):
            with self.assertRaises(SecurityError):
                self.sec.supervise_escalation(fid, who, "ev")
        with self.assertRaises(SecurityError):
            self.sec.supervise_escalation(fid, "bot", "ev",
                                          actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.supervise_escalation(fid, "dave", "")
        r = self.sec.supervise_escalation(fid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["record"]["followup_status"], "open")
        with self.assertRaises(SecurityError):
            self.sec.supervise_escalation(fid, "erin", "ev")

    def test_handover_supervision(self):
        with self.assertRaises(SecurityError):
            self.sec.supervise_handover_ack("0" * 64, "carol", "ev")
        pack_hash = self._handover_acked()
        for who in ("alice", "bob"):
            with self.assertRaises(SecurityError):
                self.sec.supervise_handover_ack(pack_hash, who,
                                                "ev")
        with self.assertRaises(SecurityError):
            self.sec.supervise_handover_ack(
                pack_hash, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.supervise_handover_ack(pack_hash, "carol", "")
        r = self.sec.supervise_handover_ack(pack_hash, "carol",
                                            "ev")
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["record"]["auto_claim"])
        with self.assertRaises(SecurityError):
            self.sec.supervise_handover_ack(pack_hash, "dave", "ev")

    def test_closure_report_priority_no_payload(self):
        r = self.sec.closure_report()
        self.assertEqual(r["verdict"], "待补")
        self.assertNotIn("payload", str(r["body"]))
        self.assertEqual(len(r["hash"]), 64)
        pack_hash = self._handover_acked()
        self.sec.supervise_handover_ack(pack_hash, "carol", "ev")
        r = self.sec.closure_report(7)
        self.assertEqual(r["verdict"], "过")
        self.now[0] += 8 * 86400
        r = self.sec.closure_report(7)
        self.assertEqual(r["verdict"], "不过")

    def test_checkpoint_restore_and_tamper(self):
        pack_hash = self._handover_acked()
        self.sec.supervise_handover_ack(pack_hash, "carol", "ev")
        cp = self.sec.checkpoint()
        self.sec.handover_supervisions.clear()
        self.sup.handover_acks.clear()
        self.sec.restore(cp)
        self.assertIn(pack_hash, self.sec.handover_supervisions)
        self.assertIn(pack_hash, self.sup.handover_acks)
        bad = copy.deepcopy(cp)
        bad["body"]["handover_supervisions"] = {}
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_checkpoint_deep_copy_no_live_pollution(self):
        pack_hash = self._handover_acked()
        self.sec.supervise_handover_ack(pack_hash, "carol", "ev")
        cp = self.sec.checkpoint()
        self.sec.handover_supervisions[pack_hash]["actor"] = "mallory"
        self.sec.restore(cp)
        self.assertEqual(
            self.sec.handover_supervisions[pack_hash]["actor"],
            "carol")

    def test_missing_records_guards(self):
        with self.assertRaises(SecurityError):
            self.sec.review_reverification("nope", "erin", "ev")
        with self.assertRaises(SecurityError):
            self.sec.supervise_disposition_review("od-9", "carol",
                                                  "ev")
        with self.assertRaises(SecurityError):
            self.sec.supervise_escalation("fu-9", "dave", "ev")
        with self.assertRaises(SecurityError):
            self.sec.supervise_handover_ack("0" * 64, "carol", "ev")

    def test_same_ledger_shared(self):
        self.assertIs(self.sec.core, self.sup.core)
        self.assertIs(self.sec.oversight, self.sup.oversight)
        self.assertIs(self.sec.guard, self.sup.guard)

    def test_audit_drain_cursor_idempotent(self):
        pack_hash = self._handover_acked()
        self.sec.supervise_handover_ack(pack_hash, "carol", "ev")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(r["event_id"].startswith("security9:")
                            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])

    def test_report_counts_supervisions(self):
        pack_hash = self._handover_acked()
        self.sec.supervise_handover_ack(pack_hash, "carol", "ev")
        r = self.sec.closure_report(7)
        self.assertEqual(
            len(r["body"]["handover_supervisions"]), 1)
        self.assertEqual(r["body"]["reverify_reviews"], [])


if __name__ == "__main__":
    unittest.main()
