import json
import unittest

from eco_service4 import EcoServiceCloseout
from eco_service3 import EcoServiceGov, CHANNEL_FAIL_LINE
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
    return EcoServiceCloseout(gov=gov, clock=clk), clk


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


class TestEcoService4(unittest.TestCase):
    def test_scan_rhythm_plan_pending_overdue(self):
        out, clk = make()
        self.assertEqual(out.scan_rhythm_plan()["verdict"], "待补")
        self.assertEqual(out.scan_rhythm_plan(
            interval_seconds=900)["verdict"], "待补")
        ok = out.scan_rhythm_plan(interval_seconds=900,
                                  last_scan_ts=clk.t - 60)
        self.assertEqual(ok["verdict"], "过")
        self.assertFalse(ok["cron_mounted"])
        late = out.scan_rhythm_plan(interval_seconds=900,
                                    last_scan_ts=clk.t - 2000)
        self.assertEqual(late["verdict"], "不过")
        self.assertEqual(late["overdue_seconds"], 1100)

    def test_handover_double_sign_hash_guard(self):
        out, clk = make()
        ticket(out, clk)
        pack = out.handover_pack(clk.t)
        self.assertEqual(pack["open_count"], 1)
        self.assertFalse(pack["auto_claim"])
        with self.assertRaises(PermissionError):  # 同人拒
            out.sign_handover(pack, from_op="op1", to_op="op1",
                              pack_hash=pack["hash"])
        with self.assertRaises(ValueError):  # 哈希不符拒
            out.sign_handover(pack, from_op="op1", to_op="op2",
                              pack_hash="bad")
        tampered = dict(pack, open_links=[])
        with self.assertRaises(ValueError):  # 篡改包拒
            out.sign_handover(tampered, from_op="op1", to_op="op2",
                              pack_hash=pack["hash"])
        with self.assertRaises(PermissionError):  # AI 拒
            out.sign_handover(pack, from_op="bot", to_op="op2",
                              pack_hash=pack["hash"],
                              actor_kind="ai")
        row = out.sign_handover(pack, from_op="op1", to_op="op2",
                                pack_hash=pack["hash"])
        self.assertFalse(row["auto_claim"])
        self.assertEqual(len(out.handovers), 1)

    def test_fail_line_governance_apply_effective(self):
        out, clk = make()
        settle_channel(out, clk)  # fail_rate 0.6 > 默认线 0.5
        self.assertEqual(out.channel_health4()["verdict"], "不过")
        with self.assertRaises(ValueError):  # 未批准不可 apply
            out.apply_fail_line("f1", actor="op2")
        out.propose_fail_line("f1", 0.7, proposer="op1",
                              reason_hash="rh")
        with self.assertRaises(PermissionError):  # 自批拒
            out.approve_fail_line("f1", approver="op1")
        prop = out.approve_fail_line("f1", approver="op2")
        # 批准登记不偷改在跑线
        self.assertEqual(out.effective_fail_line, CHANNEL_FAIL_LINE)
        self.assertEqual(out.channel_health4()["verdict"], "不过")
        stale = out.apply_fail_line("f1", actor="op2",
                                    expect_version=99)
        self.assertFalse(stale["applied"])
        self.assertEqual(stale["verdict"], "待补")
        applied = out.apply_fail_line(
            "f1", actor="op2", expect_version=prop["version"])
        self.assertTrue(applied["applied"])
        health = out.channel_health4()  # 生效线 0.7 下 0.6 转过
        self.assertEqual(health["verdict"], "过")
        self.assertFalse(health["auto_switch"])
        self.assertEqual(CHANNEL_FAIL_LINE, 0.5)  # 模块默认不偷改

    def test_channel_health4_pending_no_fake_score(self):
        out, _ = make()
        health = out.channel_health4()
        self.assertEqual(health["verdict"], "待补")
        self.assertIsNone(health["fail_rate"])

    def test_review_followup_differs_from_chair(self):
        out, clk = make()
        self.assertTrue(reviewed(out, clk)["held"])
        self.assertEqual(out.untracked_reviews(), [0])
        with self.assertRaises(PermissionError):  # 主席自登记拒
            out.record_review_followup(0, actor="op1",
                                       evidence_hash="ev")
        with self.assertRaises(ValueError):
            out.record_review_followup(9, actor="op2",
                                       evidence_hash="ev")
        row = out.record_review_followup(0, actor="op2",
                                         evidence_hash="ev")
        self.assertFalse(row["auto_adjust"])
        self.assertEqual(out.untracked_reviews(), [])

    def test_amount_review_third_human_not_applied(self):
        out, _ = make()
        with self.assertRaises(ValueError):  # 未登记拒
            out.review_amount_decision("a1", reviewer="op3",
                                       evidence_hash="ev")
        out.gov.register_amount_decision(
            "a1", proposer="op1", approver="op2", evidence_hash="ev")
        for bad in ("op1", "op2"):  # 提案/批准人自复核拒
            with self.assertRaises(PermissionError):
                out.review_amount_decision("a1", reviewer=bad,
                                           evidence_hash="ev")
        row = out.review_amount_decision("a1", reviewer="op3",
                                         evidence_hash="ev")
        self.assertIsNone(row["amount"])
        self.assertFalse(row["applied"])

    def test_monthly_blocked_then_published(self):
        out, clk = make()
        blocked = out.publish_monthly("2026-12", signer="op1",
                                      second="op2")
        self.assertEqual(blocked["status"], "blocked")
        self.assertFalse(any(blocked["gates"].values()))
        settle_channel(out, clk)
        reviewed(out, clk)
        out.record_review_followup(0, actor="op2",
                                   evidence_hash="ev")
        pack = out.handover_pack(clk.t)
        out.sign_handover(pack, from_op="op1", to_op="op2",
                          pack_hash=pack["hash"])
        with self.assertRaises(PermissionError):  # 同人签拒
            out.publish_monthly("2026-12", signer="op1",
                                second="op1")
        published = out.publish_monthly("2026-12", signer="op1",
                                        second="op2")
        self.assertEqual(published["status"], "published")
        self.assertTrue(all(published["gates"].values()))
        self.assertIsNone(published["amount"])
        with self.assertRaises(ValueError):  # 重复发布拒
            out.publish_monthly("2026-12", signer="op1",
                                second="op2")

    def test_capacity_and_report_no_body(self):
        out, clk = make()
        self.assertEqual(out.capacity_budget()["verdict"], "待补")
        budget = out.capacity_budget(tickets_per_day=100,
                                     sync_scans_per_day=24,
                                     notices_per_day=50)
        self.assertEqual(budget["verdict"], "过")
        ticket(out, clk)
        report = out.closeout_report(clk.t)
        self.assertIsNone(report["amount"])
        self.assertFalse(report["ai_final_money"])
        self.assertFalse(report["ai_final_penalty"])
        self.assertNotIn("超时", json.dumps(report,
                                            ensure_ascii=False))

    def test_checkpoint_restore_tamper_drain(self):
        out, clk = make()
        settle_channel(out, clk)
        out.propose_fail_line("f1", 0.7, proposer="op1",
                              reason_hash="rh")
        prop = out.approve_fail_line("f1", approver="op2")
        out.apply_fail_line("f1", actor="op2",
                            expect_version=prop["version"])
        pack = out.handover_pack(clk.t)
        out.sign_handover(pack, from_op="op1", to_op="op2",
                          pack_hash=pack["hash"])
        blob = out.checkpoint()
        restored = EcoServiceCloseout.restore(
            blob, commons=out.bridge.eco, service=out.bridge.svc,
            clock=clk)
        self.assertEqual(restored.effective_fail_line, 0.7)
        self.assertEqual(restored.channel_health4()["verdict"], "过")
        self.assertEqual(len(restored.handovers), 1)
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("eco-service4:")
                            for r in rows))
        self.assertEqual(restored.drain_audit(cursor)[0], [])
        snap = json.loads(blob)
        snap["state"]["effective_fail_line"] = 0.1
        with self.assertRaises(ValueError):
            EcoServiceCloseout.restore(json.dumps(snap), clock=clk)

    def test_dispute_flow_still_guarded(self):
        out, clk = make()
        opened = out.bridge.open_statement_dispute(
            dispute_id="d9", owner="alice", email="a@example.com",
            node_id="kb1", reason_text="用量对不上请核对", ts=clk.t)
        self.assertIsNone(opened["amount"])
        out.gov.register_amount_decision(
            "a1", proposer="op1", approver="op2", evidence_hash="ev")
        out.review_amount_decision("a1", reviewer="op3",
                                   evidence_hash="ev")
        # 定案+复核不改变争议金额，关闭仍须真人裁定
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
            out.propose_fail_line("f1", 0.7, proposer="bot",
                                  reason_hash="rh", actor_kind="ai")
        out.propose_fail_line("f1", 0.7, proposer="op1",
                              reason_hash="rh")
        self.assertTrue(out.verify_audit())
        rows, _ = out.drain_audit()
        self.assertEqual(rows[-1]["action"], "fail_line_propose")

    def test_gov_layer_still_reachable(self):
        out, clk = make()
        out.gov.register_operator("op1", actor="op1")
        out.gov.add_shift("op1", clk.t - 60, clk.t + 3600,
                          actor="op1")
        plan = out.gov.coverage_plan(clk.t - 3600, clk.t + 7200)
        self.assertEqual(plan["on_duty_now"], ["op1"])


if __name__ == "__main__":
    unittest.main()
