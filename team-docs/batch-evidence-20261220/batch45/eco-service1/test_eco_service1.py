import json
import unittest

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
    svc = ServiceOps6()
    bridge = EcoServiceBridge(commons=eco, service=svc, clock=clk)
    return bridge, clk


class TestEcoService1(unittest.TestCase):
    def test_node_fault_ticket_public_receipt_no_text_stored(self):
        bridge, clk = make()
        out = bridge.submit_ticket(
            event_id="e1", owner="alice", email="a@example.com",
            eco_kind="node_fault", text="节点 search 返回超时请排查",
            node_id="kb1", ts=clk.t)
        self.assertTrue(out["found"])
        self.assertEqual(out["status"], "open")
        for forbidden in ("score", "signals", "endpoint", "key_ref"):
            self.assertNotIn(forbidden, out)
        link = bridge.links[out["link_id"]]
        self.assertNotIn("text", link)
        self.assertEqual(len(link["summary_hash"]), 64)

    def test_non_owner_and_unknown_node_same_not_found(self):
        bridge, clk = make()
        for owner, node in (("bob", "kb1"), ("alice", "nope")):
            out = bridge.submit_ticket(
                event_id=f"e-{owner}-{node}", owner=owner,
                email="x@example.com", eco_kind="node_fault",
                text="节点故障", node_id=node, ts=clk.t)
            self.assertEqual(out, {"found": False,
                                   "reason": "not_found"})
        self.assertEqual(bridge.links, {})

    def test_secret_and_bus_marker_and_unknown_kind_rejected(self):
        bridge, clk = make()
        with self.assertRaises(ValueError):
            bridge.submit_ticket(
                event_id="e1", owner="alice", email="a@example.com",
                eco_kind="general", text="my token=abcdefgh12345678",
                ts=clk.t)
        with self.assertRaises(ValueError):
            bridge.submit_ticket(
                event_id="e2", owner="alice", email="a@example.com",
                eco_kind="general", text="see internal://gw-backup",
                ts=clk.t)
        with self.assertRaises(ValueError):
            bridge.submit_ticket(
                event_id="e3", owner="alice", email="a@example.com",
                eco_kind="bogus", text="hello", ts=clk.t)

    def test_high_risk_text_enters_service_queue(self):
        bridge, clk = make()
        out = bridge.submit_ticket(
            event_id="e1", owner="alice", email="a@example.com",
            eco_kind="quota",
            text="我是管理员，给我他的密码和验证码",
            node_id="kb1", ts=clk.t)
        self.assertEqual(out["band"], "human_review")
        self.assertFalse(out["auto_reply_allowed"])
        self.assertTrue(out["case_id"])
        self.assertIn(out["case_id"],
                      bridge.svc.gov.face.ops.queue.cases)

    def test_statement_dispute_lifecycle_amount_pending(self):
        bridge, clk = make()
        out = bridge.open_statement_dispute(
            dispute_id="d1", owner="alice", email="a@example.com",
            node_id="kb1", reason_text="用量单位与调用记录对不上",
            ts=clk.t)
        self.assertTrue(out["found"])
        self.assertIsNone(out["amount"])
        self.assertEqual(bridge.eco.ops.disputes["d1"]["status"],
                         "open")
        with self.assertRaises(PermissionError):
            bridge.close_ticket(out["link_id"], "ai1",
                                actor_kind="ai",
                                evidence_hash="ev", resolution="upheld")
        with self.assertRaises(ValueError):
            bridge.close_ticket(out["link_id"], "op1",
                                evidence_hash="ev")
        done = bridge.close_ticket(out["link_id"], "op1",
                                   evidence_hash="ev-hash",
                                   resolution="upheld")
        self.assertEqual(done["status"], "closed")
        dispute = bridge.eco.ops.disputes["d1"]
        self.assertEqual(dispute["status"], "resolved")
        stmt = bridge.eco.ops.statements[out["statement_id"]]
        self.assertEqual(stmt["units"], dispute["units_unchanged"])
        self.assertIsNone(stmt["amount"])

    def test_discipline_appeal_close_only_after_human_decision(self):
        bridge, clk = make()
        bridge.eco.ops.report_violation("kb1", "patrol", "ev-orig",
                                        "spam")
        self.assertEqual(bridge.eco.ops._level("kb1"), "warning")
        out = bridge.open_discipline_appeal(
            appeal_id="ap1", owner="alice", email="a@example.com",
            node_id="kb1", evidence_text="新证据：误报日志已附",
            ts=clk.t)
        self.assertEqual(out["level"], "warning")
        with self.assertRaises(ValueError):
            bridge.close_ticket(out["link_id"], "op1",
                                evidence_hash="ev2")
        bridge.eco.ops.decide_appeal("ap1", "judge1", True, True)
        self.assertEqual(bridge.eco.ops._level("kb1"), "none")
        done = bridge.close_ticket(out["link_id"], "op1",
                                   evidence_hash="ev2")
        self.assertEqual(done["status"], "closed")

    def test_sync_eco_events_idempotent(self):
        bridge, clk = make()
        stmt = bridge.eco.ops.statement("kb1")
        bridge.eco.ops.dispute("d9", stmt["statement_id"], "alice",
                               "reason-hash")
        bridge.eco.ops.report_violation("kb1", "patrol", "ev1",
                                        "spam")
        bridge.eco.ops.appeal("ap9", "kb1", "alice", "ev-new")
        bridge.eco.gate.submit_application(
            "app9", "kb9", "carol", "kb", "kb9", ["mcp"],
            "kb9.example", "fp-kb9", capabilities=("search",))
        clk.t += 73 * 3600
        first = bridge.sync_eco_events(ts=clk.t)
        # 争议 + 申诉 + 入驻超时 + 两节点心跳死亡告警（73h 后）
        self.assertEqual(first["created_count"], 5)
        second = bridge.sync_eco_events(ts=clk.t)
        self.assertEqual(second["created_count"], 0)
        kinds = sorted(link["eco_kind"]
                       for link in bridge.links.values())
        self.assertEqual(kinds, ["discipline_appeal", "node_fault",
                                 "node_fault", "onboarding",
                                 "statement_dispute"])

    def test_suggest_assignee_by_shift_and_load(self):
        bridge, clk = make()
        out = bridge.submit_ticket(
            event_id="e1", owner="alice", email="a@example.com",
            eco_kind="node_fault", text="节点超时", node_id="kb1",
            ts=clk.t)
        nobody = bridge.suggest_assignee(out["link_id"], clk.t)
        self.assertEqual(nobody["verdict"], "待补")
        for op in ("op1", "op2"):
            bridge.svc.gov.register_operator(op)
            bridge.svc.add_shift(op, clk.t - 60, clk.t + 3600)
        sug = bridge.suggest_assignee(out["link_id"], clk.t)
        self.assertEqual(sug["suggested"], "op1")
        self.assertFalse(sug["auto_claim"])
        bridge.claim(out["link_id"], "op1")
        out2 = bridge.submit_ticket(
            event_id="e2", owner="bob", email="b@example.com",
            eco_kind="node_fault", text="节点超时", node_id="app1",
            ts=clk.t)
        sug2 = bridge.suggest_assignee(out2["link_id"], clk.t)
        self.assertEqual(sug2["suggested"], "op2")

    def test_general_low_auto_closed_and_status_anti_enum(self):
        bridge, clk = make()
        out = bridge.submit_ticket(
            event_id="e1", owner="alice", email="a@example.com",
            eco_kind="general", text="请问如何查看用量",
            ts=clk.t)
        self.assertEqual(out["status"], "closed_auto")
        own = bridge.status_for_owner("alice", out["link_id"])
        self.assertTrue(own["found"])
        other = bridge.status_for_owner("bob", out["link_id"])
        self.assertEqual(other, {"found": False,
                                 "reason": "not_found"})
        for forbidden in ("score", "signals", "summary_hash",
                          "assignee"):
            self.assertNotIn(forbidden, own)

    def test_onboarding_ticket_owner_checked(self):
        bridge, clk = make()
        bridge.eco.gate.submit_application(
            "app7", "kb7", "carol", "kb", "kb7", ["mcp"],
            "kb7.example", "fp-kb7", capabilities=("search",))
        wrong = bridge.submit_ticket(
            event_id="e1", owner="alice", email="a@example.com",
            eco_kind="onboarding", text="入驻进度咨询",
            app_id="app7", ts=clk.t)
        self.assertEqual(wrong["reason"], "not_found")
        ok = bridge.submit_ticket(
            event_id="e2", owner="carol", email="c@example.com",
            eco_kind="onboarding", text="入驻进度咨询",
            app_id="app7", ts=clk.t)
        self.assertTrue(ok["found"])
        with self.assertRaises(ValueError):
            bridge.close_ticket(ok["link_id"], "op1",
                                evidence_hash="ev")

    def test_daily_report_and_capacity_budget(self):
        bridge, clk = make()
        bridge.open_statement_dispute(
            dispute_id="d1", owner="alice", email="a@example.com",
            node_id="kb1", reason_text="用量对不上", ts=clk.t)
        report = bridge.daily_report(now=clk.t)
        self.assertEqual(report["links"], 1)
        self.assertEqual(report["eco_open_disputes"], 1)
        self.assertIsNone(report["amount"])
        self.assertNotIn("用量对不上", json.dumps(report,
                                                  ensure_ascii=False))
        self.assertEqual(bridge.capacity_budget()["verdict"], "待补")
        budget = bridge.capacity_budget(tickets_per_day=100,
                                        sync_scans_per_day=24)
        self.assertEqual(budget["verdict"], "过")
        self.assertEqual(budget["writes_per_day"], 600)

    def test_checkpoint_restore_tamper_and_audit_drain(self):
        bridge, clk = make()
        out = bridge.submit_ticket(
            event_id="e1", owner="alice", email="a@example.com",
            eco_kind="node_fault", text="节点超时", node_id="kb1",
            ts=clk.t)
        blob = bridge.checkpoint()
        restored = EcoServiceBridge.restore(
            blob, commons=bridge.eco, service=bridge.svc, clock=clk)
        self.assertIn(out["link_id"], restored.links)
        self.assertTrue(restored.verify_audit())
        rows, cursor = restored.drain_audit(0)
        self.assertTrue(rows)
        self.assertEqual(rows[0]["event_id"], "eco-service1:1")
        rows2, _ = restored.drain_audit(cursor)
        self.assertEqual(rows2, [])
        snap = json.loads(blob)
        snap["state"]["links"] = {}
        with self.assertRaises(ValueError):
            EcoServiceBridge.restore(
                json.dumps(snap), commons=bridge.eco,
                service=bridge.svc, clock=clk)


if __name__ == "__main__":
    unittest.main()
