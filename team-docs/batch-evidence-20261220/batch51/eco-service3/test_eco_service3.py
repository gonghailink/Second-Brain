import json
import unittest

from eco_service3 import EcoServiceGov
from eco_service2 import EcoServiceOps, SLA_SECONDS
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
    return EcoServiceGov(ops=ops, clock=clk), clk


def ticket(gov, clk, event="e1", kind="node_fault"):
    return gov.bridge.submit_ticket(
        event_id=event, owner="alice", email="a@example.com",
        eco_kind=kind, text="节点 search 返回超时请排查",
        node_id="kb1", ts=clk.t)


def close_calibrated(gov, clk, n=10):
    for i in range(n):
        out = ticket(gov, clk, event=f"c{i}")
        gov.bridge.close_ticket(out["link_id"], "op1",
                                evidence_hash="ev")
        gov.ops.record_calibration(
            out["link_id"],
            verdict="misrouted" if i < 2 else "correct",
            actor="op1", evidence_hash="ev")


class TestEcoService3(unittest.TestCase):
    def test_roster_shift_coverage_plan(self):
        gov, clk = make()
        with self.assertRaises(PermissionError):
            gov.register_operator("op1", actor="bot", actor_kind="ai")
        gov.register_operator("op1", actor="op1")
        gov.add_shift("op1", clk.t - 60, clk.t + 3600, actor="op1")
        with self.assertRaises(ValueError):  # 同人重叠拒
            gov.add_shift("op1", clk.t, clk.t + 7200, actor="op1")
        plan = gov.coverage_plan(clk.t - 3600, clk.t + 7200)
        self.assertEqual(plan["verdict"], "待补")
        self.assertTrue(plan["gaps"])
        self.assertFalse(plan["auto_schedule"])
        self.assertEqual(plan["on_duty_now"], ["op1"])

    def test_sla_apply_only_approved_version_checked(self):
        gov, clk = make()
        with self.assertRaises(ValueError):  # 未批准不可 apply
            gov.apply_approved_sla("p1", actor="op1")
        gov.ops.propose_sla("p1", "medium", 3600, proposer="op1",
                            reason_hash="rh")
        with self.assertRaises(ValueError):  # pending 不可 apply
            gov.apply_approved_sla("p1", actor="op2")
        gov.ops.approve_sla("p1", "op2")
        stale = gov.apply_approved_sla("p1", actor="op2",
                                       expect_version=99)
        self.assertFalse(stale["applied"])
        self.assertEqual(stale["verdict"], "待补")
        self.assertEqual(gov.effective_sla["medium"],
                         SLA_SECONDS["medium"])
        out = gov.apply_approved_sla(
            "p1", actor="op2", expect_version=gov.ops.sla_version)
        self.assertTrue(out["applied"])
        self.assertEqual(gov.effective_sla["medium"], 3600)
        self.assertEqual(SLA_SECONDS["medium"], 24 * 3600)  # 不偷改
        with self.assertRaises(PermissionError):
            gov.apply_approved_sla("p1", actor="bot", actor_kind="ai")

    def test_watchdog3_uses_effective_sla_once(self):
        gov, clk = make()
        out = ticket(gov, clk)
        gov.ops.propose_sla("p1", "medium", 3600, proposer="op1",
                            reason_hash="rh")
        gov.ops.approve_sla("p1", "op2")
        gov.apply_approved_sla("p1", actor="op2")
        # 生效值 1h：+0.8h 预警（旧值 24h 下不会报）
        self.assertEqual(gov.watchdog3(clk.t + 2880)["warned"],
                         [out["link_id"]])
        self.assertEqual(gov.watchdog3(clk.t + 2880)["warned"], [])
        self.assertEqual(gov.watchdog3(clk.t + 3601)["breached"],
                         [out["link_id"]])
        kinds = [n["kind"] for n in gov.ops.notices.values()]
        self.assertEqual(sorted(kinds), ["sla_breach", "sla_warn"])

    def test_review_needs_samples_and_two_humans(self):
        gov, clk = make()
        early = gov.hold_review(chair="op1", second="op2",
                                decision_hash="dh")
        self.assertFalse(early["held"])
        self.assertEqual(early["verdict"], "待补")
        close_calibrated(gov, clk)
        with self.assertRaises(PermissionError):  # 同人拒
            gov.hold_review(chair="op1", second="op1",
                            decision_hash="dh")
        with self.assertRaises(PermissionError):  # AI 拒
            gov.hold_review(chair="bot", second="op2",
                            decision_hash="dh", actor_kind="ai")
        out = gov.hold_review(chair="op1", second="op2",
                              decision_hash="dh")
        self.assertTrue(out["held"])
        self.assertAlmostEqual(out["misroute_rate"], 0.2)
        self.assertFalse(out["auto_adjust"])

    def test_channel_health_pending_then_rate(self):
        gov, clk = make()
        self.assertEqual(gov.channel_health()["verdict"], "待补")
        out = ticket(gov, clk)
        for i in range(5):
            nid = gov.ops._enqueue(f"k{i}", out["link_id"],
                                   "ticket_opened", clk.t)
            if i < 3:
                for _ in range(3):
                    gov.ops.fail_notice(nid, "op1")
            else:
                gov.ops.ack_notice(nid, "op1")
        health = gov.channel_health()
        self.assertEqual(health["settled"], 5)
        self.assertAlmostEqual(health["fail_rate"], 0.6)
        self.assertEqual(health["verdict"], "不过")
        self.assertFalse(health["auto_switch"])

    def test_amount_decision_two_humans_not_applied(self):
        gov, _ = make()
        with self.assertRaises(PermissionError):  # 同人拒
            gov.register_amount_decision(
                "a1", proposer="op1", approver="op1",
                evidence_hash="ev")
        with self.assertRaises(ValueError):  # 无证据拒
            gov.register_amount_decision(
                "a1", proposer="op1", approver="op2",
                evidence_hash="")
        out = gov.register_amount_decision(
            "a1", proposer="op1", approver="op2", evidence_hash="ev")
        self.assertIsNone(out["amount"])
        self.assertFalse(out["applied"])
        with self.assertRaises(ValueError):  # 重复登记拒
            gov.register_amount_decision(
                "a1", proposer="op1", approver="op2",
                evidence_hash="ev")

    def test_capacity_budget_assumptions_required(self):
        gov, _ = make()
        self.assertEqual(gov.capacity_budget()["verdict"], "待补")
        self.assertEqual(gov.capacity_budget(
            tickets_per_day=100, sync_scans_per_day=24)["verdict"],
            "待补")
        out = gov.capacity_budget(tickets_per_day=100,
                                  sync_scans_per_day=24,
                                  notices_per_day=50)
        self.assertEqual(out["verdict"], "过")
        self.assertEqual(out["writes_per_day"], 100 * 6 + 50 * 2)
        huge = gov.capacity_budget(tickets_per_day=100000,
                                   sync_scans_per_day=24,
                                   notices_per_day=50)
        self.assertEqual(huge["verdict"], "不过")

    def test_gov_report_no_body_amount_pending(self):
        gov, clk = make()
        ticket(gov, clk)
        report = gov.gov_report(clk.t)
        self.assertIsNone(report["amount"])
        self.assertFalse(report["ai_final_money"])
        self.assertFalse(report["ai_final_penalty"])
        self.assertEqual(len(report["hash"]), 64)
        self.assertNotIn("超时", json.dumps(report,
                                            ensure_ascii=False))

    def test_checkpoint_restore_tamper_and_drain(self):
        gov, clk = make()
        out = ticket(gov, clk)
        gov.register_operator("op1", actor="op1")
        gov.ops.propose_sla("p1", "medium", 3600, proposer="op1",
                            reason_hash="rh")
        gov.ops.approve_sla("p1", "op2")
        gov.apply_approved_sla("p1", actor="op2")
        gov.watchdog3(clk.t + 3601)
        blob = gov.checkpoint()
        restored = EcoServiceGov.restore(
            blob, commons=gov.bridge.eco, service=gov.bridge.svc,
            clock=clk)
        self.assertIn(out["link_id"], restored.bridge.links)
        self.assertEqual(restored.effective_sla["medium"], 3600)
        self.assertTrue(restored.verify_audit())
        # 恢复后同档不重报
        self.assertEqual(restored.watchdog3(clk.t + 3601)["breached"],
                         [])
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("eco-service3:")
                            for r in rows))
        self.assertEqual(restored.drain_audit(cursor)[0], [])
        snap = json.loads(blob)
        snap["state"]["applied_sla_version"] = 99
        with self.assertRaises(ValueError):
            EcoServiceGov.restore(json.dumps(snap), clock=clk)

    def test_dispute_flow_still_guarded_amount_none(self):
        gov, clk = make()
        out = gov.bridge.open_statement_dispute(
            dispute_id="d9", owner="alice", email="a@example.com",
            node_id="kb1", reason_text="用量对不上请核对", ts=clk.t)
        self.assertTrue(out["found"])
        self.assertIsNone(out["amount"])
        gov.register_amount_decision(
            "a1", proposer="op1", approver="op2", evidence_hash="ev")
        # 定案登记不改变争议金额口径，关闭仍须真人裁定
        with self.assertRaises(ValueError):
            gov.bridge.close_ticket(out["link_id"], "op1",
                                    evidence_hash="ev")
        closed = gov.bridge.close_ticket(
            out["link_id"], "op1", evidence_hash="ev",
            resolution="rejected")
        self.assertEqual(closed["status"], "closed")
        self.assertIsNone(gov.gov_report(clk.t)["amount"])

    def test_assign_still_on_duty_gated(self):
        gov, clk = make()
        out = ticket(gov, clk)
        nobody = gov.ops.assign(out["link_id"], "op1", clk.t,
                                actor="op1")
        self.assertEqual(nobody["verdict"], "待补")
        gov.register_operator("op1", actor="op1")
        gov.add_shift("op1", clk.t - 60, clk.t + 3600, actor="op1")
        assigned = gov.ops.assign(out["link_id"], "op1", clk.t,
                                  actor="op1")
        self.assertEqual(assigned["assigned"], "op1")
        self.assertFalse(assigned["auto_claim"])

    def test_audit_chain_and_human_only(self):
        gov, clk = make()
        gov.register_operator("op1", actor="op1")
        self.assertTrue(gov.verify_audit())
        with self.assertRaises(PermissionError):
            gov.add_shift("op1", clk.t, clk.t + 60, actor="bot",
                          actor_kind="ai")
        rows, _ = gov.drain_audit()
        self.assertEqual(rows[-1]["action"], "roster_register")


if __name__ == "__main__":
    unittest.main()
