import copy
import unittest

from security13 import SecuritySealedClosureReview, SecurityError


class Security13Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.sec = SecuritySealedClosureReview(
            clock=lambda: self.now[0])
        self.review = self.sec.review.review
        self.final = self.sec.final
        self.closure = self.sec.closure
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
        self.sec.close.request_enforce("alice", "ev",
                                       ["collect:run"])
        self.sec.close.approve_enforce("bob")

    def _reverify_closure_reviewed(self):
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
        r = self.closure.review_reverification(
            key, "erin", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.review.review_reverify_review(
            key, "frank", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.sec.review.review_reverify_closure(
            key, "grace", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        r = self.final.review_reverify_final(
            key, "heidi", "ev", ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        return key

    def _failed_followup_closure_reviewed(self):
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
        self.sec.assurance.record_switch_receipt(sid, "carol",
                                                 "ev")
        r = self.sec.guard.record_postcheck(sid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        fu = self.sec.oversight.open_followup(sid, "alice")
        fid = fu["followup_id"]
        self.now[0] += 8 * 86400
        self.sup.escalate_followup(fid, "bob", "ev", 7)
        self.sup.acknowledge_escalation(fid, "carol", "ev")
        r = self.closure.supervise_escalation(fid, "dave", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.review.review_escalation_supervision(
            fid, "erin", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.sec.review.review_escalation_closure(
            fid, "frank", "ev")
        self.assertEqual(r["verdict"], "不过")
        r = self.final.review_escalation_final(fid, "grace", "ev")
        self.assertEqual(r["verdict"], "不过")
        return fid

    def _handover_closure_reviewed(self):
        self.sec.guard.record_patrol("alice", ["collect:run"])
        pack = self.sec.oversight.patrol_handover_pack()
        self.sec.oversight.sign_patrol_handover(
            pack["hash"], "alice", "bob")
        self.sup.acknowledge_handover(pack["hash"], "bob", "ev")
        self.closure.supervise_handover_ack(pack["hash"], "carol",
                                            "ev")
        self.review.review_handover_supervision(
            pack["hash"], "dave", "ev")
        self.sec.review.review_handover_closure(
            pack["hash"], "erin", "ev")
        self.final.review_handover_final(pack["hash"], "frank", "ev")
        return pack["hash"]

    def test_reverify_final_guards_and_pass(self):
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed(
                "nope", "ivan", "ev", ["collect:run"])
        key = self._reverify_closure_reviewed()
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank", "grace", "heidi"):
            with self.assertRaises(SecurityError):
                self.sec.review_reverify_sealed(
                    key, who, "ev", ["collect:run"])
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed(
                key, "bot", "ev", ["collect:run"],
                reviewer_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed(key, "ivan", "",
                                             ["collect:run"])
        r = self.sec.review_reverify_sealed(key, "ivan", "ev",
                                             ["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["case_status"], "resolved")
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed(key, "judy", "ev",
                                             ["collect:run"])

    def test_reverify_final_drift_reopens(self):
        key = self._reverify_closure_reviewed()
        self.sec.core.set_freeze("alice", "human", True)
        r = self.sec.review_reverify_sealed(key, "ivan", "ev",
                                             ["collect:run"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["case_status"], "claimed")

    def test_disposition_final_review(self):
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed("od-9", "grace",
                                                "ev")
        self._enforce_on()
        self.sec.assurance.register_wiring(["collect:run"],
                                           "carol", "ev", "on")
        self.now[0] += 31 * 86400
        r = self.sup.record_overdue_disposition("alice", "ev", 30)
        did = r["record"]["disposition_id"]
        self.sup.review_overdue_disposition(did, "bob", "ev")
        self.closure.supervise_disposition_review(did, "carol",
                                                  "ev")
        self.review.review_disposition_supervision(did, "dave",
                                                   "ev")
        self.sec.review.review_disposition_closure(did, "erin",
                                                   "ev")
        self.final.review_disposition_final(did, "frank", "ev")
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank"):
            with self.assertRaises(SecurityError):
                self.sec.review_disposition_sealed(did, who, "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed(
                did, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed(did, "grace", "")
        r = self.sec.review_disposition_sealed(did, "grace", "ev")
        self.assertEqual(r["verdict"], "不过")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed(did, "heidi", "ev")

    def test_escalation_final_open_fails(self):
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed("fu-9", "heidi",
                                               "ev")
        fid = self._failed_followup_closure_reviewed()
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank", "grace"):
            with self.assertRaises(SecurityError):
                self.sec.review_escalation_sealed(fid, who, "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed(
                fid, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed(fid, "heidi", "")
        r = self.sec.review_escalation_sealed(fid, "heidi", "ev")
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["record"]["followup_status"], "open")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed(fid, "ivan", "ev")

    def test_handover_final_review(self):
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed("0" * 64, "grace",
                                             "ev")
        pack_hash = self._handover_closure_reviewed()
        for who in ("alice", "bob", "carol", "dave", "erin",
                    "frank"):
            with self.assertRaises(SecurityError):
                self.sec.review_handover_sealed(pack_hash, who,
                                                 "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed(
                pack_hash, "bot", "ev", actor_type="ai")
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed(pack_hash, "grace",
                                             "")
        r = self.sec.review_handover_sealed(pack_hash, "grace",
                                             "ev")
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["record"]["auto_claim"])
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed(pack_hash, "grace",
                                             "ev")

    def test_sealed_closure_report_priority_no_payload(self):
        r = self.sec.sealed_closure_report()
        self.assertEqual(r["verdict"], "待补")
        self.assertNotIn("payload", str(r["body"]))
        self.assertEqual(len(r["hash"]), 64)
        pack_hash = self._handover_closure_reviewed()
        self.sec.review_handover_sealed(pack_hash, "grace", "ev")
        r = self.sec.sealed_closure_report(7)
        self.assertEqual(r["verdict"], "过")
        self.now[0] += 8 * 86400
        r = self.sec.sealed_closure_report(7)
        self.assertEqual(r["verdict"], "不过")

    def test_checkpoint_restore_and_tamper(self):
        pack_hash = self._handover_closure_reviewed()
        self.sec.review_handover_sealed(pack_hash, "grace", "ev")
        cp = self.sec.checkpoint()
        self.sec.handover_sealed_reviews.clear()
        self.final.handover_final_reviews.clear()
        self.sec.restore(cp)
        self.assertIn(pack_hash, self.sec.handover_sealed_reviews)
        self.assertIn(pack_hash,
                      self.final.handover_final_reviews)
        bad = copy.deepcopy(cp)
        bad["body"]["handover_sealed_reviews"] = {}
        with self.assertRaises(SecurityError):
            self.sec.restore(bad)

    def test_checkpoint_deep_copy_no_live_pollution(self):
        pack_hash = self._handover_closure_reviewed()
        self.sec.review_handover_sealed(pack_hash, "grace", "ev")
        cp = self.sec.checkpoint()
        self.sec.handover_sealed_reviews[pack_hash][
            "actor"] = "mallory"
        self.sec.restore(cp)
        self.assertEqual(
            self.sec.handover_sealed_reviews[pack_hash]["actor"],
            "grace")

    def test_missing_records_guards(self):
        with self.assertRaises(SecurityError):
            self.sec.review_reverify_sealed("nope", "ivan", "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_disposition_sealed("od-9", "grace",
                                                "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_escalation_sealed("fu-9", "heidi",
                                               "ev")
        with self.assertRaises(SecurityError):
            self.sec.review_handover_sealed("0" * 64, "grace",
                                             "ev")

    def test_same_ledger_shared(self):
        self.assertIs(self.sec.core, self.review.core)
        self.assertIs(self.sec.closure, self.review.closure)
        self.assertIs(self.sec.oversight, self.review.oversight)
        self.assertIs(self.sec.guard, self.review.guard)
        self.assertIs(self.sec.supervision,
                      self.review.supervision)

    def test_audit_drain_cursor_idempotent(self):
        pack_hash = self._handover_closure_reviewed()
        self.sec.review_handover_sealed(pack_hash, "grace", "ev")
        first = self.sec.audit_drain(0)
        self.assertTrue(first["rows"])
        self.assertTrue(all(
            r["event_id"].startswith("security13:")
            for r in first["rows"]))
        second = self.sec.audit_drain(first["cursor"])
        self.assertEqual(second["rows"], [])

    def test_report_counts_reviews(self):
        pack_hash = self._handover_closure_reviewed()
        self.sec.review_handover_sealed(pack_hash, "grace", "ev")
        r = self.sec.sealed_closure_report(7)
        self.assertEqual(
            len(r["body"]["handover_sealed_reviews"]), 1)
        self.assertEqual(r["body"]["reverify_sealed_reviews"],
                         [])


if __name__ == "__main__":
    unittest.main()
