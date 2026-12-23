import copy
import unittest

from ecosystem5 import EcosystemGate


class FakeClock:
    def __init__(self):
        self.t = 1_700_000_000.0

    def __call__(self):
        return self.t


def make(quota=100):
    clk = FakeClock()
    gate = EcosystemGate(clock=clk, daily_quota_units=quota)
    fed = gate.ops.fed
    for nid, owner, caps in (("kb1", "alice", ("search", "cite")),
                             ("kb2", "carol", ("search",)),
                             ("app1", "bob", ("write",))):
        fed.register(nid, owner, "kb" if nid.startswith("kb")
                     else "vendor_app", nid, ["mcp"],
                     f"{nid}.example", f"fp-{nid}",
                     scopes=("read", "search", "cite"),
                     capabilities=caps, categories=("cat01",),
                     languages=("zh", "en"), version="1.0.0",
                     schema_versions=("1",))
    return gate, clk


def open_node(gate, nid, owner):
    fed = gate.ops.fed
    fed.sock.platform_switch(True)
    fed.sock.vendor_approve(nid)
    fed.sock.authorize(nid, owner, ["read", "search"])
    fed.sock.user_switch(nid, owner, True)


def open_all(gate):
    open_node(gate, "kb1", "alice")
    open_node(gate, "kb2", "carol")
    open_node(gate, "app1", "bob")


def submit(gate, app="a1", node="kb3", owner="dave",
           endpoint="kb3.example", key="fp-kb3"):
    return gate.submit_application(
        app, node, owner, "kb", node, ["mcp"], endpoint, key,
        scopes=("read", "search"), capabilities=("search",),
        categories=("cat01",), languages=("zh",))


class TestEcosystem5(unittest.TestCase):
    def test_dual_review_registers_not_opens(self):
        gate, _ = make()
        submit(gate)
        r = gate.review_application("a1", "rev1", True, "capability",
                                    True)
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["awaiting"], ["compliance"])
        r = gate.review_application("a1", "rev2", True, "compliance",
                                    True)
        self.assertEqual(r["status"], "registered")
        self.assertIn("kb3", gate.ops.fed.cards)
        # 登记不开通：平台未开/未审核，发现为空
        self.assertEqual(gate.ops.fed.discover(capability="search"),
                         [])

    def test_review_human_distinct_not_self(self):
        gate, _ = make()
        submit(gate)
        with self.assertRaises(PermissionError):
            gate.review_application("a1", "ai", False, "capability",
                                    True)
        with self.assertRaises(PermissionError):
            gate.review_application("a1", "dave", True, "capability",
                                    True)
        gate.review_application("a1", "rev1", True, "capability", True)
        with self.assertRaises(PermissionError):
            gate.review_application("a1", "rev1", True, "compliance",
                                    True)

    def test_rejection_needs_reason_and_bus_secret_rejected(self):
        gate, _ = make()
        submit(gate)
        with self.assertRaises(ValueError):
            gate.review_application("a1", "rev1", True, "capability",
                                    False)
        r = gate.review_application("a1", "rev1", True, "capability",
                                    False, reason_hash="rh1")
        self.assertEqual(r["status"], "rejected")
        with self.assertRaises(ValueError):
            submit(gate, app="a2", node="kb4",
                   endpoint="gw.333200.xyz/x")
        with self.assertRaises(ValueError):
            submit(gate, app="a3", node="kb5", key="sk-live-123")

    def test_pending_sla_breach(self):
        gate, clk = make()
        submit(gate)
        self.assertFalse(gate.pending_applications()[0]["sla_breached"])
        clk.t += 73 * 3600
        self.assertTrue(gate.pending_applications()[0]["sla_breached"])

    def test_call_chain_fallback_records_fail(self):
        gate, _ = make()
        open_all(gate)
        for _ in range(5):
            gate.ops.record_outcome("kb1", "ok")
            gate.ops.record_outcome("kb2", "fail")

        def executor(nid):
            if nid == "kb1":
                raise RuntimeError("boom")
            return f"from-{nid}"

        t = gate.call_chain("search", executor, language="zh")
        self.assertEqual(t["verdict"], "过")
        self.assertEqual(t["node"], "kb2")
        self.assertEqual([a["outcome"] for a in t["attempts"]],
                         ["fail", "ok"])
        self.assertEqual(gate.ops.quality_of("kb1")["fail"], 1)

    def test_call_chain_idempotent_and_budget(self):
        gate, _ = make()
        open_all(gate)
        calls = []

        def executor(nid):
            calls.append(nid)
            return "ok"

        t1 = gate.call_chain("search", executor,
                             idempotency_key="k1")
        t2 = gate.call_chain("search", executor,
                             idempotency_key="k1")
        self.assertEqual(t1["node"], t2["node"])
        self.assertEqual(len(calls), 1)  # 重放不重复执行
        t3 = gate.call_chain("search", executor, units=5,
                             budget_units=3)
        self.assertEqual(t3["verdict"], "不过")
        self.assertEqual(t3["attempts"][0]["outcome"], "budget_stop")

    def test_call_chain_no_candidate_pending(self):
        gate, _ = make()  # 平台未开
        t = gate.call_chain("search", lambda nid: "x")
        self.assertEqual(t["verdict"], "待补")
        self.assertIsNone(t["node"])

    def test_retirement_plan_and_close_proofs(self):
        gate, _ = make()
        open_all(gate)
        plan = gate.retirement_plan("kb1")
        # kb1 有 cite 能力，kb2/app1 无 cite 替代 -> 待补
        self.assertEqual(plan["verdict"], "待补")
        with self.assertRaises(PermissionError):
            gate.close_retirement("kb1", "helmsman", True, "rp", "dp")
        plan2 = gate.retirement_plan("kb2")
        self.assertEqual(plan2["verdict"], "过")
        with self.assertRaises(ValueError):
            gate.close_retirement("kb2", "helmsman", True, "rp", "")
        with self.assertRaises(PermissionError):
            gate.close_retirement("kb2", "ai", False, "rp", "dp")
        r = gate.close_retirement("kb2", "helmsman", True, "rp", "dp")
        self.assertEqual(r["status"], "closed")

    def test_alerts_dedupe_ack_resolve(self):
        gate, clk = make(quota=10)
        open_all(gate)
        for _ in range(3):
            gate.ops.report_violation("app1", "platform",
                                      f"ev{_}", "spam")
        alerts = gate.evaluate_alerts()
        keys = [a["key"] for a in alerts]
        self.assertIn("suspended:app1", keys)
        gate.evaluate_alerts()  # 去重不重复开
        self.assertEqual(
            len([a for a in gate.alerts.values()
                 if a["key"] == "suspended:app1"]), 1)
        with self.assertRaises(PermissionError):
            gate.ack_alert("suspended:app1", "ai", False)
        gate.ack_alert("suspended:app1", "helmsman", True)
        gate.ops.appeal("ap1", "app1", "bob", "ev-new")
        gate.ops.decide_appeal("ap1", "helmsman", True, True)
        gate.evaluate_alerts()  # 降到 limited，告警消解
        self.assertEqual(gate.alerts["suspended:app1"]["status"],
                         "resolved")

    def test_daily_report_amount_pending(self):
        gate, _ = make()
        open_all(gate)
        gate.ops.call("kb1", "read", units=3)
        gate.ops.call("kb2", "read", units=2)
        rep = gate.daily_report()
        self.assertEqual(rep["total_units"], 5)
        self.assertIsNone(rep["amount"])
        self.assertEqual(len(rep["nodes"]), 3)
        self.assertEqual(len(rep["hash"]), 64)

    def test_d1_budget(self):
        gate, _ = make()
        self.assertEqual(gate.d1_budget()["verdict"], "待补")
        b = gate.d1_budget(nodes=100, calls_per_node_day=100,
                           reviews_per_day=10)
        self.assertEqual(b["verdict"], "过")
        self.assertEqual(b["writes_per_day"], 100 * 100 * 3 + 20)
        b2 = gate.d1_budget(nodes=10000, calls_per_node_day=1000)
        self.assertEqual(b2["verdict"], "不过")

    def test_checkpoint_restore_tamper_and_drain(self):
        gate, _ = make()
        open_all(gate)
        submit(gate)
        gate.ops.report_violation("kb1", "platform", "ev1", "spam")
        snap = gate.checkpoint()
        gate2, _ = make()
        open_all(gate2)
        self.assertTrue(gate2.restore(copy.deepcopy(snap)))
        self.assertIn("a1", gate2.applications)
        self.assertEqual(gate2.ops._level("kb1"), "warning")
        bad = copy.deepcopy(snap)
        bad["state"]["applications"]["a1"]["status"] = "registered"
        with self.assertRaises(ValueError):
            gate2.restore(bad)
        rows, cursor = gate.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("ecosystem5:")
                            for r in rows))
        rows2, cursor2 = gate.drain_audit(cursor)
        self.assertEqual(rows2, [])
        self.assertEqual(cursor2, cursor)
        self.assertTrue(gate.verify_audit())
        gate.audit[0]["detail"] = "tampered"
        self.assertFalse(gate.verify_audit())


if __name__ == "__main__":
    unittest.main()
