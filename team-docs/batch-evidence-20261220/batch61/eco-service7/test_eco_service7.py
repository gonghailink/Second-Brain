import json
import unittest

from eco_service7 import EcoServiceOversight
from eco_service6 import EcoServiceSupervision
from eco_service5 import EcoServiceAssurance
from eco_service4 import EcoServiceCloseout
from eco_service3 import EcoServiceGov
from eco_service2 import EcoServiceOps
from eco_service1 import EcoServiceBridge
from ecosystem6 import EcosystemCommons
from service_ops6 import ServiceOps6


class FakeClock:
    def __init__(self):
        self.t = 1_700_000_000.0

    def __call__(self):
        return self.t


def make():
    clk = FakeClock()
    eco = EcosystemCommons(clock=clk, daily_quota_units=100)
    fed = eco.ops.fed
    for nid, owner in (("kb1", "alice"), ("app1", "bob")):
        fed.register(nid, owner, "kb", nid, ["mcp"],
                     f"{nid}.example", f"fp-{nid}",
                     scopes=("read", "search"),
                     capabilities=("search",), categories=("cat01",),
                     languages=("zh", "en"))
    bridge = EcoServiceBridge(commons=eco, service=ServiceOps6(),
                              clock=clk)
    ops = EcoServiceOps(bridge=bridge, clock=clk)
    gov = EcoServiceGov(ops=ops, clock=clk)
    closeout = EcoServiceCloseout(gov=gov, clock=clk)
    assurance = EcoServiceAssurance(closeout=closeout, clock=clk)
    supervision = EcoServiceSupervision(assurance=assurance,
                                        clock=clk)
    return EcoServiceOversight(supervision=supervision, clock=clk), clk


def ticket(out, clk, event="e1"):
    return out.bridge.submit_ticket(
        event_id=event, owner="alice", email="a@example.com",
        eco_kind="node_fault", text="节点 search 返回超时请排查",
        node_id="kb1", ts=clk.t)


def settle_channel(out, clk, escalated=3, acked=2, prefix="k"):
    t = ticket(out, clk, event=f"ch-{prefix}")
    for i in range(escalated + acked):
        nid = out.ops._enqueue(f"{prefix}{i}", t["link_id"],
                               "ticket_opened", clk.t)
        if i < escalated:
            for _ in range(3):
                out.ops.fail_notice(nid, "op1")
        else:
            out.ops.ack_notice(nid, "op1")
    return t


def reviewed(out, clk):
    for i in range(10):
        t = ticket(out, clk, event=f"c{i}")
        out.bridge.close_ticket(t["link_id"], "op1",
                                evidence_hash="ev")
        out.ops.record_calibration(
            t["link_id"],
            verdict="misrouted" if i < 2 else "correct",
            actor="op1", evidence_hash="ev")
    return out.gov.hold_review(chair="op1", second="op2",
                               decision_hash="dh")


def published(out, clk):
    settle_channel(out, clk)
    reviewed(out, clk)
    out.closeout.record_review_followup(0, actor="op2",
                                        evidence_hash="ev")
    pack = out.closeout.handover_pack(clk.t)
    out.closeout.sign_handover(pack, from_op="op1", to_op="op2",
                               pack_hash=pack["hash"])
    return out.closeout.publish_monthly("2026-12", signer="op1",
                                        second="op2")


def switched(out, clk):
    settle_channel(out, clk)
    out.assurance.propose_channel_switch("s1", proposer="op1",
                                         reason_hash="rh")
    out.assurance.approve_channel_switch("s1", approver="op2")
    out.assurance.record_switch_execution("s1", executor="op3",
                                          evidence_hash="ev")
    return out.assurance.retest_channel_after_switch("s1",
                                                     actor="op2")


def late_scan_reviewed(out, clk):
    out.assurance.record_scan_completion(
        actor="op1", evidence_hash="ev", interval_seconds=900,
        last_scan_ts=clk.t - 2000, scanned_ts=clk.t)
    out.supervision.review_scan_completion(
        0, reviewer="op2", evidence_hash="ev")


class TestEcoService7(unittest.TestCase):
    def test_late_scan_supervision_third_person(self):
        out, clk = make()
        with self.assertRaises(ValueError):  # 未复核拒监督
            out.supervise_scan_review(0, supervisor="op3",
                                      evidence_hash="ev")
        late_scan_reviewed(out, clk)
        self.assertEqual(len(out.unsupervised_late_scans()), 1)
        for bad in ("op1", "op2"):  # 登记人/复核人拒
            with self.assertRaises(PermissionError):
                out.supervise_scan_review(0, supervisor=bad,
                                          evidence_hash="ev")
        with self.assertRaises(PermissionError):  # AI 拒
            out.supervise_scan_review(0, supervisor="bot",
                                      evidence_hash="ev",
                                      actor_kind="ai")
        row = out.supervise_scan_review(0, supervisor="op3",
                                        evidence_hash="ev")
        self.assertTrue(row["late"])
        self.assertEqual(row["late_seconds"], 1100)
        self.assertEqual(out.unsupervised_late_scans(), [])
        self.assertTrue(out.assurance.scan_completions[0]["late"])

    def test_dispute_resolution_review(self):
        out, clk = make()
        published(out, clk)
        out.assurance.record_publish_receipt(
            "2026-12", actor="op1", receipt_hash="rh")
        out.assurance.review_publish_receipt(
            "2026-12", reviewer="op2", evidence_hash="ev")
        out.supervision.dispute_publish_receipt(
            "2026-12", actor="op3", reason_hash="rh")
        with self.assertRaises(ValueError):  # 未处置拒复核
            out.review_dispute_resolution("2026-12", reviewer="op5",
                                          evidence_hash="ev")
        out.supervision.resolve_receipt_dispute(
            "2026-12", actor="op4", evidence_hash="ev")
        for bad in ("op1", "op2", "op3", "op4"):
            with self.assertRaises(PermissionError):
                out.review_dispute_resolution(
                    "2026-12", reviewer=bad, evidence_hash="ev")
        row = out.review_dispute_resolution("2026-12",
                                            reviewer="op5",
                                            evidence_hash="ev")
        self.assertFalse(row["channel_verified_by_prototype"])
        self.assertIsNone(row["amount"])

    def test_retest_escalation_assumption_gate(self):
        out, clk = make()
        switched(out, clk)
        out.supervision.open_retest_tracking("s1", actor="op1")
        out.supervision.claim_retest_tracking("s1", actor="op2")
        pending = out.escalate_retest_tracking("s1", actor="op3")
        self.assertEqual(pending["verdict"], "待补")
        self.assertFalse(pending["escalated"])
        fresh = out.escalate_retest_tracking(
            "s1", actor="op3", opened_ts=clk.t,
            threshold_seconds=3600, now=clk.t + 1800)
        self.assertEqual(fresh["verdict"], "过")
        self.assertFalse(fresh["escalated"])
        esc = out.escalate_retest_tracking(
            "s1", actor="op3", opened_ts=clk.t,
            threshold_seconds=3600, now=clk.t + 7200)
        self.assertEqual(esc["verdict"], "不过")
        self.assertTrue(esc["escalated"])
        self.assertFalse(esc["fixed_claimed"])
        self.assertFalse(esc["auto_switch"])
        # 升级不关闭跟踪
        self.assertEqual(
            out.supervision.retest_trackings["s1"]["status"],
            "claimed")
        for bad in ("op3", "op1", "op2"):
            with self.assertRaises(PermissionError):
                out.confirm_tracking_escalation(
                    "s1", actor=bad, evidence_hash="ev")
        row = out.confirm_tracking_escalation(
            "s1", actor="op4", evidence_hash="ev")
        self.assertEqual(row["status"], "confirmed")
        self.assertFalse(row["fixed_claimed"])

    def test_extension_review_still_overdue_honest(self):
        out, clk = make()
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
        with self.assertRaises(ValueError):  # 未批准拒复核
            out.review_action_extension("x1", reviewer="op4",
                                        evidence_hash="ev")
        out.supervision.approve_action_extension("x1",
                                                 approver="op3")
        for bad in ("op1", "op2", "op3"):
            with self.assertRaises(PermissionError):
                out.review_action_extension("x1", reviewer=bad,
                                            evidence_hash="ev")
        row = out.review_action_extension(
            "x1", reviewer="op4", evidence_hash="ev",
            now=clk.t + 7200)  # 复核时又逾期
        self.assertTrue(row["was_overdue"])
        self.assertTrue(row["still_overdue"])
        self.assertEqual(row["verdict"], "不过")

    def test_amount_supervision_no_activation(self):
        out, _ = make()
        with self.assertRaises(ValueError):
            out.supervise_amount_review("d1", supervisor="op5",
                                        evidence_hash="ev")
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
        for bad in ("op1", "op2", "op4"):
            with self.assertRaises(PermissionError):
                out.supervise_amount_review("d1", supervisor=bad,
                                            evidence_hash="ev")
        row = out.supervise_amount_review("d1", supervisor="op5",
                                          evidence_hash="ev")
        self.assertIsNone(row["amount"])
        self.assertFalse(row["applied"])

    def test_handover_supervision_rhythm_unchanged(self):
        out, clk = make()
        pack = out.closeout.handover_pack(clk.t)
        out.closeout.sign_handover(pack, from_op="op1", to_op="op2",
                                   pack_hash=pack["hash"])
        out.supervision.register_handover_disposition(
            actor="op1", evidence_hash="ev", interval_seconds=86400,
            now=clk.t + 90000)
        with self.assertRaises(ValueError):  # 未复核拒监督
            out.supervise_handover_review(0, supervisor="op3",
                                          evidence_hash="ev")
        out.supervision.review_handover_disposition(
            0, reviewer="op2", evidence_hash="ev")
        for bad in ("op1", "op2"):
            with self.assertRaises(PermissionError):
                out.supervise_handover_review(0, supervisor=bad,
                                              evidence_hash="ev")
        row = out.supervise_handover_review(0, supervisor="op3",
                                            evidence_hash="ev")
        self.assertEqual(row["overdue_seconds"], 3600)
        self.assertFalse(row["auto_schedule"])
        rhythm = out.assurance.handover_rhythm(
            interval_seconds=86400, now=clk.t + 90000)
        self.assertEqual(rhythm["verdict"], "不过")

    def test_oversight_pack_pending_no_fake_zero(self):
        out, clk = make()
        pack = out.oversight_pack(clk.t)
        self.assertEqual(pack["verdict"], "待补")
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])
        self.assertFalse(pack["ai_final_penalty"])
        ticket(out, clk)
        pack = out.oversight_pack(clk.t)
        self.assertNotIn("超时", json.dumps(pack,
                                            ensure_ascii=False))

    def test_oversight_pack_fail_priority(self):
        out, clk = make()
        late_scan_reviewed(out, clk)
        pack = out.oversight_pack(clk.t)
        self.assertEqual(
            pack["items"]["unsupervised_late_scans"], "不过")
        self.assertEqual(pack["verdict"], "不过")
        out.supervise_scan_review(0, supervisor="op3",
                                  evidence_hash="ev")
        pack = out.oversight_pack(clk.t)
        self.assertEqual(
            pack["items"]["unsupervised_late_scans"], "过")

    def test_capacity_and_supervision_reachable(self):
        out, clk = make()
        self.assertEqual(out.capacity_budget()["verdict"], "待补")
        budget = out.capacity_budget(tickets_per_day=100,
                                     sync_scans_per_day=24)
        self.assertIn("verdict", budget)
        pack = out.oversight_pack(clk.t)
        self.assertIn("supervision", pack)
        self.assertIsNone(pack["amount"])

    def test_checkpoint_restore_tamper_drain(self):
        out, clk = make()
        late_scan_reviewed(out, clk)
        out.supervise_scan_review(0, supervisor="op3",
                                  evidence_hash="ev")
        blob = out.checkpoint()
        out.scan_supervisions.clear()  # 深拷贝不污染包体
        restored = EcoServiceOversight.restore(
            blob, commons=out.bridge.eco, service=out.bridge.svc,
            clock=clk)
        self.assertEqual(len(restored.scan_supervisions), 1)
        self.assertEqual(restored.unsupervised_late_scans(), [])
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith(
            "eco-service7:") for r in rows))
        rows2, _ = restored.drain_audit(cursor)
        self.assertEqual(rows2, [])
        snap = json.loads(blob)
        snap["state"]["seq"] = 999
        with self.assertRaises(ValueError):
            EcoServiceOversight.restore(
                json.dumps(snap), commons=out.bridge.eco,
                service=out.bridge.svc, clock=clk)

    def test_dispute_flow_guard_amount_none(self):
        out, clk = make()
        t = ticket(out, clk)
        self.assertIsNotNone(t["link_id"])
        pack = out.oversight_pack(clk.t)
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])

    def test_audit_chain(self):
        out, clk = make()
        late_scan_reviewed(out, clk)
        out.supervise_scan_review(0, supervisor="op3",
                                  evidence_hash="ev")
        self.assertTrue(out.verify_audit())
        self.assertTrue(out.supervision.verify_audit())


if __name__ == "__main__":
    unittest.main()
