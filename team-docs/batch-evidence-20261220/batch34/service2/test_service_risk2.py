import unittest

from service_risk2 import ServiceRiskQueue, _hash


def intake(q, eid="e1", user="u1", kind="refund", level="high", score=60,
           ts=1000.0):
    return q.intake(event_id=eid, user_id=user, kind=kind, level=level,
                    score=score, signals=["refund_repeat"],
                    summary_hash=_hash(eid), ts=ts)


class TestServiceRisk2(unittest.TestCase):
    def setUp(self):
        self.q = ServiceRiskQueue()

    def test_low_medium_not_queued(self):
        self.assertFalse(intake(self.q, level="low")["queued"])
        self.assertFalse(intake(self.q, "e2", level="medium")["queued"])
        self.assertEqual(len(self.q.cases), 0)

    def test_high_queued_and_cooldown(self):
        r = intake(self.q)
        self.assertTrue(r["queued"])
        self.assertFalse(self.q.auto_reply_allowed("u1"))
        self.assertTrue(self.q.auto_reply_allowed("u2"))

    def test_duplicate_event_idempotent(self):
        intake(self.q)
        self.assertTrue(intake(self.q)["duplicate"])
        self.assertEqual(len(self.q.cases), 1)

    def test_merge_same_user_kind_escalates(self):
        r1 = intake(self.q)
        r2 = intake(self.q, "e2", level="critical", score=90, ts=1100.0)
        self.assertTrue(r2["merged"])
        case = self.q.cases[r1["case_id"]]
        self.assertEqual((case.level, case.merged_events), ("critical", 2))
        self.assertLessEqual(case.sla_deadline, 1100.0 + 1800)

    def test_queue_priority_critical_first(self):
        intake(self.q, "e1", "u1", level="high", score=95)
        intake(self.q, "e2", "u2", level="critical", score=70)
        self.assertEqual(self.q.queue()[0].user_id, "u2")

    def test_ai_cannot_claim_or_decide(self):
        cid = intake(self.q)["case_id"]
        with self.assertRaises(PermissionError):
            self.q.claim(cid, "bot", actor_kind="ai")
        self.q.claim(cid, "human-a")
        with self.assertRaises(PermissionError):
            self.q.decide(cid, "refund_approve", "bot", actor_kind="ai",
                          reason_hash="r", evidence_hash="e")

    def test_claim_lock_and_assignee_only(self):
        cid = intake(self.q)["case_id"]
        self.q.claim(cid, "human-a")
        with self.assertRaises(PermissionError):
            self.q.claim(cid, "human-b")
        with self.assertRaises(PermissionError):
            self.q.decide(cid, "warn", "human-b")

    def test_money_decision_needs_reason_evidence(self):
        cid = intake(self.q)["case_id"]
        self.q.claim(cid, "human-a")
        with self.assertRaises(ValueError):
            self.q.decide(cid, "refund_approve", "human-a")
        case = self.q.decide(cid, "refund_approve", "human-a",
                             reason_hash="r1", evidence_hash="ev1")
        self.assertEqual(case.status, "closed")
        self.assertTrue(self.q.auto_reply_allowed("u1"))

    def test_critical_needs_distinct_second_approver(self):
        cid = intake(self.q, level="critical", score=90)["case_id"]
        self.q.claim(cid, "human-a")
        with self.assertRaises(PermissionError):
            self.q.decide(cid, "ban", "human-a", reason_hash="r",
                          evidence_hash="e", second_approver="human-a")
        case = self.q.decide(cid, "ban", "human-a", reason_hash="r",
                             evidence_hash="e", second_approver="human-b")
        self.assertEqual(case.decision, "ban")

    def test_appeal_once_with_new_evidence(self):
        cid = intake(self.q)["case_id"]
        self.q.claim(cid, "human-a")
        self.q.decide(cid, "refund_reject", "human-a", reason_hash="r",
                      evidence_hash="ev1")
        with self.assertRaises(ValueError):
            self.q.appeal(cid, new_evidence_hash="ev1", ts=2000.0)
        case = self.q.appeal(cid, new_evidence_hash="ev2", ts=2000.0)
        self.assertEqual(case.status, "reopened")
        self.q.claim(cid, "human-b")
        self.q.decide(cid, "refund_reject", "human-b", reason_hash="r2",
                      evidence_hash="ev2")
        with self.assertRaises(PermissionError):
            self.q.appeal(cid, new_evidence_hash="ev3", ts=3000.0)

    def test_sla_breach_and_metrics(self):
        intake(self.q, level="critical", score=90, ts=1000.0)
        self.assertEqual(self.q.sla_breaches(1000.0 + 1801), ["SR2-0001"])
        m = self.q.metrics(1000.0 + 1801)
        self.assertEqual((m["cases"], m["sla_breaches"]), (1, 1))

    def test_audit_chain_verifies_and_tamper_detected(self):
        cid = intake(self.q)["case_id"]
        self.q.claim(cid, "human-a")
        self.q.decide(cid, "warn", "human-a")
        self.assertTrue(self.q.verify_audit())
        self.q._audit[0]["actor"] = "tampered"
        self.assertFalse(self.q.verify_audit())


if __name__ == "__main__":
    unittest.main()
