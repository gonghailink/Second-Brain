import json
import os
import sys
import unittest

_HERE = os.path.dirname(os.path.abspath(__file__))
for _p in ("../../batch75/eco-service16",
           "../../batch74/eco-service15",
           "../../batch73/eco-service14",
           "../../batch72/eco-service13",
           "../../batch71/eco-service12",
           "../../batch70/eco-service11",
           "../../batch68/eco-service10"):
    sys.path.insert(0, os.path.normpath(os.path.join(_HERE, _p)))

from eco_service17 import (  # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)
from test_eco_service10 import published, reviewed, switched, ticket  # noqa: E402
from test_eco_service14 import late_scan_supervised13  # noqa: E402
from test_eco_service16 import make16  # noqa: E402

Cls = EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview
PACK = "closure_supervision_review_supervision_review_supervision_review_supervision_review_pack"


def make17():
    base, clk = make16()
    return Cls(base=base, clock=clk), clk


def late_scan_reviewed16(out, clk):
    late_scan_supervised13(out, clk)
    out.closure_supervision_review_supervision_review_supervision. \
        review_scan_supervision(
            0, reviewer="op10", evidence_hash="ev")
    out.closure_supervision_review_supervision_review_supervision_review. \
        supervise_scan_review(
            0, supervisor="op11", evidence_hash="ev")
    out.base.review_scan_supervision(
        0, reviewer="op12", evidence_hash="ev")


class TestEcoService17(unittest.TestCase):
    def test_scan_review_supervision_thirteenth_person(self):
        out, clk = make17()
        with self.assertRaises(ValueError):
            out.supervise_scan_review(
                0, supervisor="op13", evidence_hash="ev")
        late_scan_reviewed16(out, clk)
        self.assertEqual(len(out.unsupervised_scan_reviews()), 1)
        for bad in [f"op{i}" for i in range(1, 13)]:
            with self.assertRaises(PermissionError):
                out.supervise_scan_review(
                    0, supervisor=bad, evidence_hash="ev")
        with self.assertRaises(PermissionError):
            out.supervise_scan_review(
                0, supervisor="bot", evidence_hash="ev",
                actor_kind="ai")
        row = out.supervise_scan_review(
            0, supervisor="op13", evidence_hash="ev")
        self.assertTrue(row["late"])
        self.assertEqual(row["late_seconds"], 1100)
        self.assertEqual(out.unsupervised_scan_reviews(), [])
        self.assertTrue(out.assurance.scan_completions[0]["late"])
        with self.assertRaises(ValueError):
            out.supervise_scan_review(
                0, supervisor="op14", evidence_hash="ev")

    def test_dispute_supervision_review(self):
        out, clk = make17()
        published(out, clk)
        out.assurance.record_publish_receipt(
            "2026-12", actor="op1", receipt_hash="rh")
        out.assurance.review_publish_receipt(
            "2026-12", reviewer="op2", evidence_hash="ev")
        out.supervision.dispute_publish_receipt(
            "2026-12", actor="op3", reason_hash="rh")
        out.supervision.resolve_receipt_dispute(
            "2026-12", actor="op4", evidence_hash="ev")
        out.oversight.review_dispute_resolution(
            "2026-12", reviewer="op5", evidence_hash="ev")
        out.oversight_review.supervise_dispute_review(
            "2026-12", supervisor="op6", evidence_hash="ev")
        out.closure_review.review_dispute_supervision(
            "2026-12", reviewer="op7", evidence_hash="ev")
        out.closure_supervision.supervise_dispute_review(
            "2026-12", supervisor="op8", evidence_hash="ev")
        out.closure_supervision_review.review_dispute_supervision(
            "2026-12", reviewer="op9", evidence_hash="ev")
        out.closure_supervision_review_supervision. \
            supervise_dispute_review(
                "2026-12", supervisor="op10", evidence_hash="ev")
        out.closure_supervision_review_supervision_review. \
            review_dispute_supervision(
                "2026-12", reviewer="op11", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision.supervise_dispute_review(
            "2026-12", supervisor="op12", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision_review.review_dispute_supervision(
            "2026-12", reviewer="op13", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.review_dispute_supervision(
                "2026-12", reviewer="op15", evidence_hash="ev")
        out.base.supervise_dispute_review(
            "2026-12", supervisor="op14", evidence_hash="ev")
        for bad in [f"op{i}" for i in range(1, 15)]:
            with self.assertRaises(PermissionError):
                out.review_dispute_supervision(
                    "2026-12", reviewer=bad, evidence_hash="ev")
        row = out.review_dispute_supervision(
            "2026-12", reviewer="op15", evidence_hash="ev")
        self.assertFalse(row["channel_verified_by_prototype"])
        self.assertIsNone(row["amount"])

    def test_escalation_supervision_review_unclosed(self):
        out, clk = make17()
        switched(out, clk)
        out.supervision.open_retest_tracking("s1", actor="op1")
        out.supervision.claim_retest_tracking("s1", actor="op2")
        out.oversight.escalate_retest_tracking(
            "s1", actor="op3", opened_ts=clk.t,
            threshold_seconds=3600, now=clk.t + 7200)
        out.oversight.confirm_tracking_escalation(
            "s1", actor="op4", evidence_hash="ev")
        out.oversight_review.supervise_escalation_confirmation(
            "s1", supervisor="op5", evidence_hash="ev")
        out.closure_review.review_escalation_supervision(
            "s1", reviewer="op6", evidence_hash="ev")
        out.closure_supervision.supervise_escalation_review(
            "s1", supervisor="op7", evidence_hash="ev")
        out.closure_supervision_review.review_escalation_supervision(
            "s1", reviewer="op8", evidence_hash="ev")
        out.closure_supervision_review_supervision. \
            supervise_escalation_review(
                "s1", supervisor="op9", evidence_hash="ev")
        out.closure_supervision_review_supervision_review. \
            review_escalation_supervision(
                "s1", reviewer="op10", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision.supervise_escalation_review(
            "s1", supervisor="op11", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision_review.review_escalation_supervision(
            "s1", reviewer="op12", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.review_escalation_supervision(
                "s1", reviewer="op14", evidence_hash="ev")
        out.base.supervise_escalation_review(
            "s1", supervisor="op13", evidence_hash="ev")
        for bad in [f"op{i}" for i in range(1, 14)]:
            with self.assertRaises(PermissionError):
                out.review_escalation_supervision(
                    "s1", reviewer=bad, evidence_hash="ev")
        row = out.review_escalation_supervision(
            "s1", reviewer="op14", evidence_hash="ev")
        self.assertTrue(row["tracking_unclosed"])
        self.assertEqual(row["verdict"], "不过")
        self.assertFalse(row["fixed_claimed"])
        self.assertFalse(row["auto_switch"])
        self.assertEqual(
            out.supervision.retest_trackings["s1"]["status"],
            "claimed")

    def test_extension_supervision_review_still_overdue(self):
        out, clk = make17()
        reviewed(out, clk)
        out.closeout.record_review_followup(0, actor="op2",
                                            evidence_hash="ev")
        out.assurance.add_review_action(
            "a1", 0, owner="op1", due_ts=clk.t + 3600,
            title_hash="th")
        clk.t += 7200
        out.supervision.propose_action_extension(
            "x1", "a1", proposer="op2", new_due_ts=clk.t + 3600,
            reason_hash="rh")
        out.supervision.approve_action_extension("x1",
                                                 approver="op3")
        out.oversight.review_action_extension(
            "x1", reviewer="op4", evidence_hash="ev", now=clk.t)
        out.oversight_review.supervise_extension_review(
            "x1", supervisor="op5", evidence_hash="ev", now=clk.t)
        out.closure_review.review_extension_supervision(
            "x1", reviewer="op6", evidence_hash="ev", now=clk.t)
        out.closure_supervision.supervise_extension_review(
            "x1", supervisor="op7", evidence_hash="ev", now=clk.t)
        out.closure_supervision_review.review_extension_supervision(
            "x1", reviewer="op8", evidence_hash="ev", now=clk.t)
        out.closure_supervision_review_supervision. \
            supervise_extension_review(
                "x1", supervisor="op9", evidence_hash="ev",
                now=clk.t)
        out.closure_supervision_review_supervision_review. \
            review_extension_supervision(
                "x1", reviewer="op10", evidence_hash="ev",
                now=clk.t)
        out.closure_supervision_review_supervision_review_supervision.supervise_extension_review(
            "x1", supervisor="op11", evidence_hash="ev",
            now=clk.t)
        out.closure_supervision_review_supervision_review_supervision_review.review_extension_supervision(
            "x1", reviewer="op12", evidence_hash="ev",
            now=clk.t)
        with self.assertRaises(ValueError):
            out.review_extension_supervision(
                "x1", reviewer="op14", evidence_hash="ev")
        out.base.supervise_extension_review(
            "x1", supervisor="op13", evidence_hash="ev",
            now=clk.t)
        for bad in [f"op{i}" for i in range(1, 14)]:
            with self.assertRaises(PermissionError):
                out.review_extension_supervision(
                    "x1", reviewer=bad, evidence_hash="ev")
        row = out.review_extension_supervision(
            "x1", reviewer="op14", evidence_hash="ev",
            now=clk.t + 7200)
        self.assertTrue(row["was_overdue"])
        self.assertTrue(row["still_overdue"])
        self.assertEqual(row["verdict"], "不过")

    def test_amount_review_supervision_no_activation(self):
        out, _ = make17()
        with self.assertRaises(ValueError):
            out.supervise_amount_review(
                "d1", supervisor="op15", evidence_hash="ev")
        out.gov.register_amount_decision(
            "d1", proposer="op1", approver="op2", evidence_hash="ev")
        out.closeout.review_amount_decision(
            "d1", reviewer="op3", evidence_hash="ev")
        out.assurance.add_amount_followup("d1", actor="op1",
                                          title_hash="th")
        out.assurance.close_amount_followup("d1", actor="op2",
                                            evidence_hash="ev")
        out.supervision.review_amount_followup(
            "d1", reviewer="op4", evidence_hash="ev")
        out.oversight.supervise_amount_review(
            "d1", supervisor="op5", evidence_hash="ev")
        out.oversight_review.review_amount_supervision(
            "d1", reviewer="op6", evidence_hash="ev")
        out.closure_review.supervise_amount_closure(
            "d1", supervisor="op7", evidence_hash="ev")
        out.closure_supervision.review_amount_closure_supervision(
            "d1", reviewer="op8", evidence_hash="ev")
        out.closure_supervision_review. \
            supervise_amount_closure_review(
                "d1", supervisor="op9", evidence_hash="ev")
        out.closure_supervision_review_supervision. \
            review_amount_supervision(
                "d1", reviewer="op10", evidence_hash="ev")
        out.closure_supervision_review_supervision_review. \
            supervise_amount_review(
                "d1", supervisor="op11", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision.review_amount_supervision(
            "d1", reviewer="op12", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision_review.supervise_amount_review(
            "d1", supervisor="op13", evidence_hash="ev")
        out.base.review_amount_supervision(
            "d1", reviewer="op14", evidence_hash="ev")
        for bad in ("op1", "op2", "op4", "op5", "op6", "op7",
                    "op8", "op9", "op10", "op11", "op12", "op13",
                    "op14"):
            with self.assertRaises(PermissionError):
                out.supervise_amount_review(
                    "d1", supervisor=bad, evidence_hash="ev")
        row = out.supervise_amount_review(
            "d1", supervisor="op15", evidence_hash="ev")
        self.assertIsNone(row["amount"])
        self.assertFalse(row["applied"])

    def test_handover_review_supervision_rhythm(self):
        out, clk = make17()
        pack = out.closeout.handover_pack(clk.t)
        out.closeout.sign_handover(pack, from_op="op1", to_op="op2",
                                   pack_hash=pack["hash"])
        out.supervision.register_handover_disposition(
            actor="op1", evidence_hash="ev", interval_seconds=86400,
            now=clk.t + 90000)
        out.supervision.review_handover_disposition(
            0, reviewer="op2", evidence_hash="ev")
        out.oversight.supervise_handover_review(
            0, supervisor="op3", evidence_hash="ev")
        out.oversight_review.review_handover_supervision(
            0, reviewer="op4", evidence_hash="ev")
        out.closure_review.supervise_handover_closure(
            0, supervisor="op5", evidence_hash="ev")
        out.closure_supervision.review_handover_closure_supervision(
            0, reviewer="op6", evidence_hash="ev")
        out.closure_supervision_review. \
            supervise_handover_closure_review(
                0, supervisor="op7", evidence_hash="ev")
        out.closure_supervision_review_supervision. \
            review_handover_supervision(
                0, reviewer="op8", evidence_hash="ev")
        out.closure_supervision_review_supervision_review. \
            supervise_handover_review(
                0, supervisor="op9", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision.review_handover_supervision(
            0, reviewer="op10", evidence_hash="ev")
        out.closure_supervision_review_supervision_review_supervision_review.supervise_handover_review(
            0, supervisor="op11", evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.supervise_handover_review(
                0, supervisor="op13", evidence_hash="ev")
        out.base.review_handover_supervision(
            0, reviewer="op12", evidence_hash="ev")
        for bad in [f"op{i}" for i in range(1, 13)]:
            with self.assertRaises(PermissionError):
                out.supervise_handover_review(
                    0, supervisor=bad, evidence_hash="ev")
        row = out.supervise_handover_review(
            0, supervisor="op13", evidence_hash="ev")
        self.assertEqual(row["overdue_seconds"], 3600)
        self.assertFalse(row["auto_schedule"])
        rhythm = out.assurance.handover_rhythm(
            interval_seconds=86400, now=clk.t + 90000)
        self.assertEqual(rhythm["verdict"], "不过")

    def test_pack_pending_no_fake_zero(self):
        out, clk = make17()
        pack = getattr(out, PACK)(clk.t)
        self.assertEqual(pack["verdict"], "待补")
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])
        self.assertFalse(pack["ai_final_penalty"])
        ticket(out, clk)
        pack = getattr(out, PACK)(clk.t)
        self.assertNotIn("超时", json.dumps(pack,
                                            ensure_ascii=False))

    def test_pack_fail_priority(self):
        out, clk = make17()
        late_scan_reviewed16(out, clk)
        pack = getattr(out, PACK)(clk.t)
        self.assertEqual(
            pack["items"]["unsupervised_scan_reviews"], "不过")
        self.assertEqual(pack["verdict"], "不过")
        out.supervise_scan_review(
            0, supervisor="op13", evidence_hash="ev")
        pack = getattr(out, PACK)(clk.t)
        self.assertEqual(
            pack["items"]["unsupervised_scan_reviews"], "过")

    def test_capacity_and_base_reachable(self):
        out, clk = make17()
        self.assertEqual(out.capacity_budget()["verdict"], "待补")
        budget = out.capacity_budget(tickets_per_day=100,
                                     sync_scans_per_day=24)
        self.assertIn("verdict", budget)
        pack = getattr(out, PACK)(clk.t)
        self.assertIn(
            "closure_supervision_review_supervision_review_supervision_review_supervision",
            pack)
        self.assertIsNone(pack["amount"])

    def test_checkpoint_restore_tamper_drain(self):
        out, clk = make17()
        late_scan_reviewed16(out, clk)
        out.supervise_scan_review(
            0, supervisor="op13", evidence_hash="ev")
        blob = out.checkpoint()
        out.scan_supervisions.clear()
        restored = Cls.restore(
            blob, commons=out.bridge.eco,
            service=out.bridge.svc, clock=clk)
        self.assertEqual(len(restored.scan_supervisions), 1)
        self.assertEqual(restored.unsupervised_scan_reviews(), [])
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith(
            "eco-service17:") for r in rows))
        rows2, _ = restored.drain_audit(cursor)
        self.assertEqual(rows2, [])
        snap = json.loads(blob)
        snap["state"]["seq"] = 999
        with self.assertRaises(ValueError):
            Cls.restore(json.dumps(snap), commons=out.bridge.eco,
                        service=out.bridge.svc, clock=clk)

    def test_dispute_flow_guard_amount_none(self):
        out, clk = make17()
        t = ticket(out, clk)
        self.assertIsNotNone(t["link_id"])
        pack = getattr(out, PACK)(clk.t)
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])

    def test_audit_chain(self):
        out, clk = make17()
        late_scan_reviewed16(out, clk)
        out.supervise_scan_review(
            0, supervisor="op13", evidence_hash="ev")
        self.assertTrue(out.verify_audit())
        self.assertTrue(out.base.verify_audit())


if __name__ == "__main__":
    unittest.main()
