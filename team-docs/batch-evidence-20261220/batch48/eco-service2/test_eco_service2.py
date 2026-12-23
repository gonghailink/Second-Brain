import json
import unittest

from eco_service2 import EcoServiceOps, SLA_SECONDS  # noqa: F401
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
    return EcoServiceOps(bridge=bridge, clock=clk), clk


def ticket(ops, clk, event="e1", kind="node_fault"):
    return ops.bridge.submit_ticket(
        event_id=event, owner="alice", email="a@example.com",
        eco_kind=kind, text="节点 search 返回超时请排查",
        node_id="kb1", ts=clk.t)


class TestEcoService2(unittest.TestCase):
    def test_sync_scan_idempotent_and_notices(self):
        ops, clk = make()
        ops.bridge.eco.ops.dispute(
            "d1", ops.bridge.eco.ops.statement("kb1")["statement_id"],
            "alice", "reasonhash")
        first = ops.run_sync("scan-1", actor="op1", ts=clk.t)
        self.assertEqual(first["created_count"], 1)
        self.assertEqual(len(ops.notices), 1)
        replay = ops.run_sync("scan-1", actor="op1", ts=clk.t)
        self.assertTrue(replay["replayed"])
        second = ops.run_sync("scan-2", actor="op1", ts=clk.t)
        self.assertEqual(second["created_count"], 0)
        self.assertEqual(len(ops.notices), 1)
        with self.assertRaises(PermissionError):
            ops.run_sync("scan-3", actor="bot", actor_kind="ai")

    def test_sync_schedule_plan_pending_without_assumption(self):
        ops, _ = make()
        self.assertEqual(ops.sync_schedule_plan()["verdict"], "待补")
        plan = ops.sync_schedule_plan(scans_per_day=24)
        self.assertEqual(plan["interval_seconds"], 3600)
        self.assertFalse(plan["mounted"])

    def test_watchdog_warn_breach_once_closed_skipped(self):
        ops, clk = make()
        out = ticket(ops, clk)
        warn_at = clk.t + SLA_SECONDS["medium"] * 0.8
        self.assertEqual(ops.watchdog(warn_at)["warned"],
                         [out["link_id"]])
        self.assertEqual(ops.watchdog(warn_at)["warned"], [])
        breach_at = clk.t + SLA_SECONDS["medium"] + 1
        self.assertEqual(ops.watchdog(breach_at)["breached"],
                         [out["link_id"]])
        self.assertEqual(ops.watchdog(breach_at)["breached"], [])
        out2 = ticket(ops, clk, event="e2")
        ops.bridge.close_ticket(out2["link_id"], "op1",
                                evidence_hash="ev")
        later = clk.t + SLA_SECONDS["medium"] * 2
        self.assertNotIn(out2["link_id"],
                         ops.watchdog(later)["breached"])

    def test_notice_ack_retry_cap_escalates_no_body(self):
        ops, clk = make()
        out = ticket(ops, clk)
        nid = ops._enqueue("k1", out["link_id"], "ticket_opened",
                           clk.t)
        self.assertIsNone(ops._enqueue("k1", out["link_id"],
                                       "ticket_opened", clk.t))
        for _ in range(3):
            notice = ops.fail_notice(nid, "op1")
        self.assertEqual(notice["status"], "escalated")
        self.assertNotIn("text", notice)
        with self.assertRaises(PermissionError):
            ops.ack_notice(nid, "bot", actor_kind="ai")
        acked = ops.ack_notice(nid, "op1")
        self.assertEqual(acked["status"], "acked")
        with self.assertRaises(ValueError):
            ops.fail_notice(nid, "op1")

    def test_assign_requires_on_duty(self):
        ops, clk = make()
        out = ticket(ops, clk)
        nobody = ops.assign(out["link_id"], "op1", clk.t, actor="op1")
        self.assertEqual(nobody["verdict"], "待补")
        for op in ("op1", "op2"):
            ops.bridge.svc.gov.register_operator(op)
            ops.bridge.svc.add_shift(op, clk.t - 60, clk.t + 3600)
        with self.assertRaises(PermissionError):
            ops.assign(out["link_id"], "op9", clk.t, actor="op1")
        assigned = ops.assign(out["link_id"], "op1", clk.t,
                              actor="op1")
        self.assertEqual(assigned["assigned"], "op1")
        self.assertFalse(assigned["auto_claim"])

    def test_calibration_pending_then_rate(self):
        ops, clk = make()
        for i in range(10):
            out = ticket(ops, clk, event=f"e{i}")
            ops.bridge.close_ticket(out["link_id"], "op1",
                                    evidence_hash="ev")
            ops.record_calibration(
                out["link_id"],
                verdict="misrouted" if i < 2 else "correct",
                actor="op1", evidence_hash="ev")
            if i == 0:
                self.assertEqual(
                    ops.calibration_report()["verdict"], "待补")
                with self.assertRaises(ValueError):
                    ops.record_calibration(
                        out["link_id"], verdict="correct",
                        actor="op1")
        report = ops.calibration_report()
        self.assertEqual(report["verdict"], "过")
        self.assertAlmostEqual(report["misroute_rate"], 0.2)
        self.assertFalse(report["auto_adjust"])

    def test_calibration_open_ticket_and_ai_rejected(self):
        ops, clk = make()
        out = ticket(ops, clk)
        with self.assertRaises(ValueError):
            ops.record_calibration(out["link_id"],
                                   verdict="correct", actor="op1")
        with self.assertRaises(PermissionError):
            ops.record_calibration(out["link_id"],
                                   verdict="correct", actor="bot",
                                   actor_kind="ai")

    def test_sla_proposal_two_human_governance(self):
        ops, _ = make()
        with self.assertRaises(ValueError):
            ops.propose_sla("p1", "high", 7200, proposer="op1")
        ops.propose_sla("p1", "high", 7200, proposer="op1",
                        reason_hash="rh")
        with self.assertRaises(PermissionError):
            ops.approve_sla("p1", "op1")
        with self.assertRaises(PermissionError):
            ops.approve_sla("p1", "bot", actor_kind="ai")
        out = ops.approve_sla("p1", "op2")
        self.assertEqual(out["sla_version"], 2)
        self.assertFalse(out["applied"])
        self.assertEqual(SLA_SECONDS["high"], 4 * 3600)

    def test_handover_and_ops_report_no_body_amount_pending(self):
        ops, clk = make()
        ticket(ops, clk)
        pack = ops.handover_pack(clk.t)
        self.assertEqual(pack["open_links"], 1)
        self.assertEqual(pack["unclaimed"], 1)
        self.assertIsNone(pack["amount"])
        self.assertNotIn("超时", json.dumps(pack, ensure_ascii=False))
        report = ops.ops_report(clk.t)
        self.assertFalse(report["ai_final_money"])
        self.assertFalse(report["ai_final_penalty"])
        self.assertEqual(len(report["hash"]), 64)

    def test_checkpoint_restore_tamper_and_drain(self):
        ops, clk = make()
        out = ticket(ops, clk)
        ops.run_sync("scan-1", actor="op1", ts=clk.t)
        blob = ops.checkpoint()
        restored = EcoServiceOps.restore(
            blob, commons=ops.bridge.eco, service=ops.bridge.svc,
            clock=clk)
        self.assertIn(out["link_id"], restored.bridge.links)
        self.assertTrue(restored.verify_audit())
        replay = restored.run_sync("scan-1", actor="op1", ts=clk.t)
        self.assertTrue(replay["replayed"])
        rows, cursor = restored.drain_audit()
        self.assertTrue(rows)
        self.assertEqual(restored.drain_audit(cursor)[0], [])
        snap = json.loads(blob)
        snap["state"]["sla_version"] = 99
        with self.assertRaises(ValueError):
            EcoServiceOps.restore(json.dumps(snap), clock=clk)

    def test_bridge_dispute_flow_still_guarded(self):
        ops, clk = make()
        out = ops.bridge.open_statement_dispute(
            dispute_id="d9", owner="alice", email="a@example.com",
            node_id="kb1", reason_text="用量对不上请核对", ts=clk.t)
        self.assertTrue(out["found"])
        self.assertIsNone(out["amount"])
        with self.assertRaises(ValueError):
            ops.bridge.close_ticket(out["link_id"], "op1",
                                    evidence_hash="ev")
        closed = ops.bridge.close_ticket(
            out["link_id"], "op1", evidence_hash="ev",
            resolution="upheld")
        self.assertEqual(closed["status"], "closed")

    def test_watchdog_notice_dedupe_across_stages(self):
        ops, clk = make()
        out = ticket(ops, clk, kind="statement_dispute")
        ops.watchdog(clk.t + SLA_SECONDS["high"])
        ops.watchdog(clk.t + SLA_SECONDS["high"] + 60)
        kinds = [n["kind"] for n in ops.notices.values()]
        self.assertEqual(kinds, ["sla_breach"])
        self.assertEqual(ops.notices[
            next(iter(ops.notices))]["link_id"], out["link_id"])


if __name__ == "__main__":
    unittest.main()
