import json
import unittest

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
    return EcoServiceAssurance(closeout=closeout, clock=clk), clk


def ticket(out, clk, event="e1"):
    return out.bridge.submit_ticket(
        event_id=event, owner="alice", email="a@example.com",
        eco_kind="node_fault", text="节点 search 返回超时请排查",
        node_id="kb1", ts=clk.t)


def settle_channel(out, clk, escalated=3, acked=2):
    t = ticket(out, clk, event="ch")
    for i in range(escalated + acked):
        nid = out.ops._enqueue(f"k{i}", t["link_id"],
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


class TestEcoService5(unittest.TestCase):
    def test_scan_completion_late_not_whitewashed(self):
        out, clk = make()
        with self.assertRaises(PermissionError):  # AI 拒
            out.record_scan_completion(actor="bot",
                                       evidence_hash="ev",
                                       actor_kind="ai")
        on_time = out.record_scan_completion(
            actor="op1", evidence_hash="ev", interval_seconds=900,
            last_scan_ts=clk.t - 60, scanned_ts=clk.t)
        self.assertFalse(on_time["late"])
        late = out.record_scan_completion(
            actor="op1", evidence_hash="ev", interval_seconds=900,
            last_scan_ts=clk.t - 2000, scanned_ts=clk.t)
        self.assertTrue(late["late"])
        self.assertEqual(late["late_seconds"], 1100)
        self.assertFalse(late["cron_mounted"])
        self.assertFalse(late["auto_execute"])

    def test_publish_receipt_only_after_published(self):
        out, clk = make()
        blocked = out.closeout.publish_monthly(
            "2026-11", signer="op1", second="op2")
        self.assertEqual(blocked["status"], "blocked")
        with self.assertRaises(ValueError):  # blocked 不冒充
            out.record_publish_receipt("2026-11", actor="op1",
                                       receipt_hash="rh")
        self.assertEqual(published(out, clk)["status"], "published")
        row = out.record_publish_receipt("2026-12", actor="op1",
                                         receipt_hash="rh")
        self.assertFalse(row["channel_verified_by_prototype"])
        self.assertIsNone(row["amount"])
        with self.assertRaises(ValueError):  # 重复登记拒
            out.record_publish_receipt("2026-12", actor="op1",
                                       receipt_hash="rh2")
        with self.assertRaises(PermissionError):  # 登记人自复核拒
            out.review_publish_receipt("2026-12", reviewer="op1",
                                       evidence_hash="ev")
        reviewed_row = out.review_publish_receipt(
            "2026-12", reviewer="op2", evidence_hash="ev")
        self.assertEqual(reviewed_row["reviewer"], "op2")

    def test_channel_switch_governance_no_auto(self):
        out, clk = make()
        with self.assertRaises(ValueError):  # 待补时不可提案
            out.propose_channel_switch("s1", proposer="op1",
                                       reason_hash="rh")
        settle_channel(out, clk)  # fail_rate 0.6 判不过
        out.propose_channel_switch("s1", proposer="op1",
                                   reason_hash="rh")
        with self.assertRaises(PermissionError):  # 自批拒
            out.approve_channel_switch("s1", approver="op1")
        with self.assertRaises(ValueError):  # 未批准不可登记执行
            out.record_switch_execution("s1", executor="op3",
                                        evidence_hash="ev")
        out.approve_channel_switch("s1", approver="op2")
        for bad in ("op1", "op2"):  # 提案/批准人不可执行登记
            with self.assertRaises(PermissionError):
                out.record_switch_execution("s1", executor=bad,
                                            evidence_hash="ev")
        row = out.record_switch_execution("s1", executor="op3",
                                          evidence_hash="ev")
        self.assertFalse(row["auto_switch"])
        with self.assertRaises(PermissionError):  # 执行人自复测拒
            out.retest_channel_after_switch("s1", actor="op3")
        retest = out.retest_channel_after_switch("s1", actor="op2")
        # 实账未变仍不过，如实报不冒充已修复
        self.assertEqual(retest["verdict"], "不过")
        self.assertFalse(retest["auto_switch"])

    def test_review_action_tracked_only_accept_differs(self):
        out, clk = make()
        with self.assertRaises(ValueError):  # 无评审拒
            out.add_review_action("a1", 0, owner="op1",
                                  due_ts=clk.t + 3600,
                                  title_hash="th")
        reviewed(out, clk)
        with self.assertRaises(ValueError):  # 未跟踪拒
            out.add_review_action("a1", 0, owner="op1",
                                  due_ts=clk.t + 3600,
                                  title_hash="th")
        out.closeout.record_review_followup(0, actor="op2",
                                            evidence_hash="ev")
        row = out.add_review_action("a1", 0, owner="op1",
                                    due_ts=clk.t + 3600,
                                    title_hash="th")
        self.assertFalse(row["auto_adjust"])
        self.assertEqual(out.overdue_review_actions(clk.t), [])
        overdue = out.overdue_review_actions(clk.t + 7200)
        self.assertEqual(overdue[0]["overdue_seconds"], 3600)
        with self.assertRaises(PermissionError):  # 负责人自验收拒
            out.accept_review_action("a1", actor="op1",
                                     evidence_hash="ev")
        accepted = out.accept_review_action("a1", actor="op2",
                                            evidence_hash="ev")
        self.assertEqual(accepted["status"], "accepted")
        self.assertEqual(
            out.overdue_review_actions(clk.t + 7200), [])

    def test_amount_followup_after_review_not_applied(self):
        out, _ = make()
        with self.assertRaises(ValueError):  # 未复核拒
            out.add_amount_followup("d1", actor="op1",
                                    title_hash="th")
        out.gov.register_amount_decision(
            "d1", proposer="op1", approver="op2", evidence_hash="ev")
        out.closeout.review_amount_decision(
            "d1", reviewer="op3", evidence_hash="ev")
        row = out.add_amount_followup("d1", actor="op1",
                                      title_hash="th")
        self.assertIsNone(row["amount"])
        self.assertFalse(row["applied"])
        with self.assertRaises(PermissionError):  # 登记人自关拒
            out.close_amount_followup("d1", actor="op1",
                                      evidence_hash="ev")
        closed = out.close_amount_followup("d1", actor="op2",
                                           evidence_hash="ev")
        self.assertEqual(closed["status"], "closed")
        self.assertIsNone(closed["amount"])
        self.assertFalse(closed["applied"])

    def test_handover_rhythm_pending_overdue(self):
        out, clk = make()
        self.assertEqual(out.handover_rhythm()["verdict"], "待补")
        self.assertEqual(out.handover_rhythm(
            interval_seconds=86400)["verdict"], "待补")
        pack = out.closeout.handover_pack(clk.t)
        out.closeout.sign_handover(pack, from_op="op1", to_op="op2",
                                   pack_hash=pack["hash"])
        ok = out.handover_rhythm(interval_seconds=86400, now=clk.t)
        self.assertEqual(ok["verdict"], "过")
        self.assertFalse(ok["auto_schedule"])
        late = out.handover_rhythm(interval_seconds=86400,
                                   now=clk.t + 90000)
        self.assertEqual(late["verdict"], "不过")
        self.assertEqual(late["overdue_seconds"], 3600)

    def test_assurance_pack_pending_no_fake_zero(self):
        out, clk = make()
        pack = out.assurance_pack(clk.t)
        self.assertEqual(pack["verdict"], "待补")
        self.assertIsNone(pack["amount"])
        self.assertFalse(pack["ai_final_money"])
        self.assertFalse(pack["ai_final_penalty"])
        ticket(out, clk)
        pack = out.assurance_pack(clk.t)
        self.assertNotIn("超时", json.dumps(pack,
                                            ensure_ascii=False))

    def test_assurance_pack_fail_priority(self):
        out, clk = make()
        settle_channel(out, clk)  # 渠道不过优先于待补
        pack = out.assurance_pack(clk.t)
        self.assertEqual(pack["items"]["channel"], "不过")
        self.assertEqual(pack["verdict"], "不过")

    def test_capacity_and_closeout_reachable(self):
        out, clk = make()
        self.assertEqual(out.capacity_budget()["verdict"], "待补")
        budget = out.capacity_budget(tickets_per_day=100,
                                     sync_scans_per_day=24,
                                     notices_per_day=50)
        self.assertEqual(budget["verdict"], "过")
        report = out.closeout.closeout_report(clk.t)
        self.assertIsNone(report["amount"])

    def test_checkpoint_restore_tamper_drain(self):
        out, clk = make()
        published(out, clk)
        out.record_publish_receipt("2026-12", actor="op1",
                                   receipt_hash="rh")
        out.record_scan_completion(actor="op1", evidence_hash="ev",
                                   scanned_ts=clk.t)
        blob = out.checkpoint()
        restored = EcoServiceAssurance.restore(
            blob, commons=out.bridge.eco, service=out.bridge.svc,
            clock=clk)
        self.assertEqual(len(restored.publish_receipts), 1)
        self.assertEqual(len(restored.scan_completions), 1)
        self.assertEqual(
            restored.closeout.monthly_reports["2026-12"]["status"],
            "published")
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("eco-service5:")
                            for r in rows))
        self.assertEqual(restored.drain_audit(cursor)[0], [])
        snap = json.loads(blob)
        snap["state"]["scan_completions"] = []
        with self.assertRaises(ValueError):
            EcoServiceAssurance.restore(json.dumps(snap), clock=clk)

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
        out.add_amount_followup("d1", actor="op1", title_hash="th")
        # 定案+复核+跟踪不改变争议金额，关闭仍须真人裁定
        with self.assertRaises(ValueError):
            out.bridge.close_ticket(opened["link_id"], "op1",
                                    evidence_hash="ev")
        closed = out.bridge.close_ticket(
            opened["link_id"], "op1", evidence_hash="ev",
            resolution="rejected")
        self.assertEqual(closed["status"], "closed")

    def test_audit_chain_human_only(self):
        out, clk = make()
        with self.assertRaises(PermissionError):
            out.record_scan_completion(actor="bot",
                                       evidence_hash="ev",
                                       actor_kind="ai")
        out.record_scan_completion(actor="op1", evidence_hash="ev",
                                   scanned_ts=clk.t)
        self.assertTrue(out.verify_audit())
        rows, _ = out.drain_audit()
        self.assertEqual(rows[-1]["action"], "scan_completion")


if __name__ == "__main__":
    unittest.main()
