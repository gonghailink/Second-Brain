import json
import unittest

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
    return EcoServiceSupervision(assurance=assurance, clock=clk), clk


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


class TestEcoService6(unittest.TestCase):
    def test_late_scan_review_no_whitewash(self):
        out, clk = make()
        out.assurance.record_scan_completion(
            actor="op1", evidence_hash="ev", interval_seconds=900,
            last_scan_ts=clk.t - 2000, scanned_ts=clk.t)
        self.assertEqual(len(out.unreviewed_late_scans()), 1)
        with self.assertRaises(PermissionError):  # 登记人自复核拒
            out.review_scan_completion(0, reviewer="op1",
                                       evidence_hash="ev")
        with self.assertRaises(PermissionError):  # AI 拒
            out.review_scan_completion(0, reviewer="bot",
                                       evidence_hash="ev",
                                       actor_kind="ai")
        row = out.review_scan_completion(0, reviewer="op2",
                                         evidence_hash="ev")
        self.assertTrue(row["late"])
        self.assertEqual(row["late_seconds"], 1100)
        self.assertEqual(out.unreviewed_late_scans(), [])
        # 原逾期记录不被复核改写
        self.assertTrue(
            out.assurance.scan_completions[0]["late"])

    def test_receipt_dispute_resolve_third_person(self):
        out, clk = make()
        with self.assertRaises(ValueError):  # 无回执拒
            out.dispute_publish_receipt("2026-12", actor="op3",
                                        reason_hash="rh")
        published(out, clk)
        out.assurance.record_publish_receipt(
            "2026-12", actor="op1", receipt_hash="rh")
        with self.assertRaises(ValueError):  # 未复核拒开争议
            out.dispute_publish_receipt("2026-12", actor="op3",
                                        reason_hash="rh")
        out.assurance.review_publish_receipt(
            "2026-12", reviewer="op2", evidence_hash="ev")
        out.dispute_publish_receipt("2026-12", actor="op3",
                                    reason_hash="rh")
        for bad in ("op1", "op2", "op3"):
            with self.assertRaises(PermissionError):
                out.resolve_receipt_dispute(
                    "2026-12", actor=bad, evidence_hash="ev")
        row = out.resolve_receipt_dispute("2026-12", actor="op4",
                                          evidence_hash="ev")
        self.assertEqual(row["status"], "resolved_registered")
        self.assertFalse(row["channel_verified_by_prototype"])
        self.assertIsNone(row["amount"])

    def test_retest_tracking_close_only_when_health_passes(self):
        out, clk = make()
        with self.assertRaises(ValueError):  # 未复测拒
            out.open_retest_tracking("s1", actor="op1")
        retest = switched(out, clk)
        self.assertEqual(retest["verdict"], "不过")
        out.open_retest_tracking("s1", actor="op1")
        with self.assertRaises(ValueError):  # 重复开拒
            out.open_retest_tracking("s1", actor="op2")
        with self.assertRaises(PermissionError):  # AI 认领拒
            out.claim_retest_tracking("s1", actor="bot",
                                      actor_kind="ai")
        out.claim_retest_tracking("s1", actor="op2")
        with self.assertRaises(ValueError):  # 抢认领拒
            out.claim_retest_tracking("s1", actor="op3")
        with self.assertRaises(PermissionError):  # 认领人自关拒
            out.close_retest_tracking("s1", actor="op2",
                                      evidence_hash="ev")
        blocked = out.close_retest_tracking("s1", actor="op1",
                                            evidence_hash="ev")
        self.assertFalse(blocked["closed"])
        self.assertFalse(blocked["fixed_claimed"])
        # 实账转过：再补回执通知，失败率 3/7<=0.5
        settle_channel(out, clk, escalated=0, acked=2, prefix="fix")
        closed = out.close_retest_tracking("s1", actor="op1",
                                           evidence_hash="ev")
        self.assertTrue(closed["closed"])
        self.assertFalse(closed["auto_switch"])

    def test_action_extension_was_overdue_kept(self):
        out, clk = make()
        reviewed(out, clk)
        out.closeout.record_review_followup(0, actor="op2",
                                            evidence_hash="ev")
        out.assurance.add_review_action(
            "a1", 0, owner="op1", due_ts=clk.t + 3600,
            title_hash="th")
        clk.t += 7200  # 已逾期
        row = out.propose_action_extension(
            "x1", "a1", proposer="op2", new_due_ts=clk.t + 3600,
            reason_hash="rh")
        self.assertTrue(row["was_overdue"])
        for bad in ("op2", "op1"):  # 提案人/负责人不可批准
            with self.assertRaises(PermissionError):
                out.approve_action_extension("x1", approver=bad)
        approved = out.approve_action_extension("x1",
                                                approver="op3")
        self.assertEqual(approved["status"], "approved_applied")
        self.assertTrue(approved["was_overdue"])
        self.assertEqual(
            out.assurance.overdue_review_actions(clk.t), [])
        out.assurance.accept_review_action("a1", actor="op2",
                                           evidence_hash="ev")
        with self.assertRaises(ValueError):  # 已验收不可延期
            out.propose_action_extension(
                "x2", "a1", proposer="op2",
                new_due_ts=clk.t + 7200, reason_hash="rh")

    def test_amount_followup_review_third_person(self):
        out, _ = make()
        with self.assertRaises(ValueError):  # 未关闭拒
            out.review_amount_followup("d1", reviewer="op4",
                                       evidence_hash="ev")
        out.gov.register_amount_decision(
            "d1", proposer="op1", approver="op2", evidence_hash="ev")
        out.closeout.review_amount_decision(
            "d1", reviewer="op3", evidence_hash="ev")
        out.assurance.add_amount_followup("d1", actor="op1",
                                          title_hash="th")
        out.assurance.close_amount_followup("d1", actor="op2",
                                            evidence_hash="ev")
        for bad in ("op1", "op2"):
            with self.assertRaises(PermissionError):
                out.review_amount_followup("d1", reviewer=bad,
                                           evidence_hash="ev")
        row = out.review_amount_followup("d1", reviewer="op4",
                                         evidence_hash="ev")
        self.assertIsNone(row["amount"])
        self.assertFalse(row["applied"])

    def test_handover_disposition_rhythm_unchanged(self):
        out, clk = make()
        with self.assertRaises(ValueError):  # 待补时拒登记处置
            out.register_handover_disposition(
                actor="op1", evidence_hash="ev",
                interval_seconds=86400, now=clk.t)
        pack = out.closeout.handover_pack(clk.t)
        out.closeout.sign_handover(pack, from_op="op1", to_op="op2",
                                   pack_hash=pack["hash"])
        with self.assertRaises(ValueError):  # 未逾期拒
            out.register_handover_disposition(
                actor="op1", evidence_hash="ev",
                interval_seconds=86400, now=clk.t)
        row = out.register_handover_disposition(
            actor="op1", evidence_hash="ev",
            interval_seconds=86400, now=clk.t + 90000)
        self.assertEqual(row["overdue_seconds"], 3600)
        self.assertFalse(row["auto_schedule"])
        # 处置不改变节律实况
        rhythm = out.assurance.handover_rhythm(
            interval_seconds=86400, now=clk.t + 90000)
        self.assertEqual(rhythm["verdict"], "不过")
        with self.assertRaises(PermissionError):
            out.review_handover_disposition(0, reviewer="op1",
                                            evidence_hash="ev")
        reviewed_row = out.review_handover_disposition(
            0, reviewer="op2", evidence_hash="ev")
        self.assertEqual(reviewed_row["reviewer"], "op2")

    def test_supervision_pack_pending_no_fake_zero(self):
        out, clk = make()
        pack = out.supervision_pack(clk.t)
        self.assertEqual(pack["verdict"], "待补")
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])
        self.assertFalse(pack["ai_final_penalty"])
        ticket(out, clk)
        pack = out.supervision_pack(clk.t)
        self.assertNotIn("超时", json.dumps(pack,
                                            ensure_ascii=False))

    def test_supervision_pack_fail_priority(self):
        out, clk = make()
        out.assurance.record_scan_completion(
            actor="op1", evidence_hash="ev", interval_seconds=900,
            last_scan_ts=clk.t - 2000, scanned_ts=clk.t)
        pack = out.supervision_pack(clk.t)
        self.assertEqual(pack["items"]["unreviewed_late_scans"],
                         "不过")
        self.assertEqual(pack["verdict"], "不过")

    def test_capacity_and_assurance_reachable(self):
        out, clk = make()
        self.assertEqual(out.capacity_budget()["verdict"], "待补")
        budget = out.capacity_budget(tickets_per_day=100,
                                     sync_scans_per_day=24,
                                     notices_per_day=50)
        self.assertEqual(budget["verdict"], "过")
        pack = out.assurance.assurance_pack(clk.t)
        self.assertIsNone(pack["amount"])

    def test_checkpoint_restore_tamper_drain(self):
        out, clk = make()
        published(out, clk)
        out.assurance.record_publish_receipt(
            "2026-12", actor="op1", receipt_hash="rh")
        out.assurance.review_publish_receipt(
            "2026-12", reviewer="op2", evidence_hash="ev")
        out.dispute_publish_receipt("2026-12", actor="op3",
                                    reason_hash="rh")
        out.assurance.record_scan_completion(
            actor="op1", evidence_hash="ev", interval_seconds=900,
            last_scan_ts=clk.t - 2000, scanned_ts=clk.t)
        out.review_scan_completion(0, reviewer="op2",
                                   evidence_hash="ev")
        blob = out.checkpoint()
        # 深拷贝：改活状态不污染已封包体
        out.receipt_disputes.clear()
        restored = EcoServiceSupervision.restore(
            blob, commons=out.bridge.eco, service=out.bridge.svc,
            clock=clk)
        self.assertEqual(len(restored.receipt_disputes), 1)
        self.assertIn(0, restored.scan_reviews)
        self.assertEqual(
            restored.closeout.monthly_reports["2026-12"]["status"],
            "published")
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("eco-service6:")
                            for r in rows))
        self.assertEqual(restored.drain_audit(cursor)[0], [])
        snap = json.loads(blob)
        snap["state"]["receipt_disputes"] = {}
        with self.assertRaises(ValueError):
            EcoServiceSupervision.restore(json.dumps(snap),
                                          clock=clk)

    def test_dispute_flow_still_guarded(self):
        out, clk = make()
        opened = out.bridge.open_statement_dispute(
            dispute_id="d9", owner="alice", email="a@example.com",
            node_id="kb1", reason_text="用量对不上请核对", ts=clk.t)
        self.assertIsNone(opened["amount"])
        out.gov.register_amount_decision(
            "d1", proposer="op1", approver="op2", evidence_hash="ev")
        out.closeout.review_amount_decision(
            "d1", reviewer="op3", evidence_hash="ev")
        out.assurance.add_amount_followup("d1", actor="op1",
                                          title_hash="th")
        out.assurance.close_amount_followup("d1", actor="op2",
                                           evidence_hash="ev")
        out.review_amount_followup("d1", reviewer="op4",
                                   evidence_hash="ev")
        # 定案至复核全链不改变争议金额，关闭仍须真人裁定
        with self.assertRaises(ValueError):
            out.bridge.close_ticket(opened["link_id"], "op1",
                                    evidence_hash="ev")
        closed = out.bridge.close_ticket(
            opened["link_id"], "op1", evidence_hash="ev",
            resolution="rejected")
        self.assertEqual(closed["status"], "closed")

    def test_audit_chain_human_only(self):
        out, clk = make()
        out.assurance.record_scan_completion(
            actor="op1", evidence_hash="ev", scanned_ts=clk.t)
        with self.assertRaises(PermissionError):
            out.review_scan_completion(0, reviewer="bot",
                                       evidence_hash="ev",
                                       actor_kind="ai")
        out.review_scan_completion(0, reviewer="op2",
                                   evidence_hash="ev")
        self.assertTrue(out.verify_audit())
        rows, _ = out.drain_audit()
        self.assertEqual(rows[-1]["action"],
                         "scan_completion_review")


if __name__ == "__main__":
    unittest.main()
