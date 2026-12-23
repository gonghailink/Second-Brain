import copy
import unittest

from ecosystem4 import EcosystemOps


class FakeClock:
    def __init__(self):
        self.t = 1_700_000_000.0

    def __call__(self):
        return self.t


def make(quota=100):
    clk = FakeClock()
    ops = EcosystemOps(clock=clk, daily_quota_units=quota)
    fed = ops.fed
    for nid, owner, caps, langs in (
            ("kb1", "alice", ("search", "cite"), ("zh", "en")),
            ("kb2", "carol", ("search",), ("zh",)),
            ("app1", "bob", ("write",), ("en",))):
        fed.register(nid, owner, "kb" if nid.startswith("kb")
                     else "vendor_app", nid, ["mcp"], f"{nid}.example",
                     f"fp-{nid}", scopes=("read", "search", "cite"),
                     capabilities=caps, categories=("cat01",),
                     languages=langs, version="1.0.0",
                     schema_versions=("1",))
    return ops, clk


def open_node(ops, nid, owner, scopes=("read", "search")):
    fed = ops.fed
    fed.sock.platform_switch(True)
    fed.sock.vendor_approve(nid)
    fed.sock.authorize(nid, owner, list(scopes))
    fed.sock.user_switch(nid, owner, True)


def open_all(ops):
    open_node(ops, "kb1", "alice")
    open_node(ops, "kb2", "carol")
    open_node(ops, "app1", "bob")


class TestEcosystem4(unittest.TestCase):
    def test_quality_pending_until_samples(self):
        ops, _ = make()
        open_all(ops)
        ops.call("kb1", "read")
        q = ops.quality_of("kb1")
        self.assertEqual(q["verdict"], "待补")
        self.assertIsNone(q["score"])
        for _ in range(4):
            ops.record_outcome("kb1", "ok")
        ops.record_outcome("kb1", "fail")
        q = ops.quality_of("kb1")
        self.assertEqual(q["verdict"], "过")
        self.assertAlmostEqual(q["score"], 5 / 6, places=3)

    def test_route_picks_best_quality_with_reasons(self):
        ops, _ = make()
        open_all(ops)
        for _ in range(5):
            ops.record_outcome("kb1", "ok")
            ops.record_outcome("kb2", "fail")
        r = ops.route(capability="search", language="zh")
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["node"], "kb1")
        self.assertTrue(any("quality=" in x for x in r["reasons"]))
        self.assertEqual(set(r["candidates"]), {"kb1", "kb2"})

    def test_route_no_candidate_pending_not_fabricated(self):
        ops, _ = make()  # 平台未开，发现为空
        r = ops.route(capability="search")
        self.assertEqual(r["verdict"], "待补")
        self.assertIsNone(r["node"])

    def test_route_excludes_dead_and_sunset(self):
        ops, clk = make()
        open_all(ops)
        ops.fed.deprecate("kb1", "alice", sunset_s=10)
        clk.t += 1000  # kb2 心跳 dead，kb1 日落已过
        ops.fed.heartbeat("kb1")
        r = ops.route(capability="search", language="zh")
        self.assertEqual(r["verdict"], "待补")
        whys = {e["node"]: e["why"] for e in r["excluded"]}
        self.assertEqual(whys["kb1"], "sunset_passed")
        self.assertEqual(whys["kb2"], "heartbeat_dead")

    def test_discipline_ladder_limits_then_suspends(self):
        ops, _ = make(quota=10)
        open_all(ops)
        self.assertEqual(ops.report_violation(
            "kb1", "platform", "ev1", "spam")["level"], "warning")
        self.assertEqual(ops.report_violation(
            "kb1", "platform", "ev2", "spam")["level"], "limited")
        for _ in range(5):  # 限流配额折半 10->5
            ops.call("kb1", "read")
        with self.assertRaises(PermissionError):
            ops.call("kb1", "read")
        self.assertEqual(ops.report_violation(
            "kb1", "platform", "ev3", "spam")["level"], "suspended")
        with self.assertRaises(PermissionError):
            ops.call("kb1", "read")
        r = ops.route(capability="search", language="zh")
        self.assertEqual(r["node"], "kb2")  # 停用者不进选路

    def test_violation_requires_evidence(self):
        ops, _ = make()
        with self.assertRaises(ValueError):
            ops.report_violation("kb1", "platform", "", "spam")

    def test_appeal_new_evidence_and_human_only(self):
        ops, _ = make()
        open_all(ops)
        ops.report_violation("kb1", "platform", "ev1", "spam")
        ops.report_violation("kb1", "platform", "ev2", "spam")
        with self.assertRaises(ValueError):
            ops.appeal("a1", "kb1", "alice", "ev1")  # 旧证据不算新
        ops.appeal("a1", "kb1", "alice", "ev-new")
        with self.assertRaises(PermissionError):
            ops.decide_appeal("a1", "ai-seat", is_human=False,
                              uphold=True)
        r = ops.decide_appeal("a1", "helmsman", is_human=True,
                              uphold=True)
        self.assertEqual(r["status"], "upheld")
        self.assertEqual(r["level"], "warning")  # 只降一级

    def test_statement_idempotent_amount_pending(self):
        ops, _ = make()
        open_all(ops)
        ops.call("kb1", "read", units=3)
        s1 = ops.statement("kb1")
        s2 = ops.statement("kb1")
        self.assertEqual(s1["statement_id"], s2["statement_id"])
        self.assertEqual(s1["units"], 3)
        self.assertIsNone(s1["amount"])  # 金额待定案不编造
        self.assertEqual(len(s1["hash"]), 64)

    def test_dispute_owner_only_ledger_unchanged(self):
        ops, _ = make()
        open_all(ops)
        ops.call("kb1", "read", units=2)
        s = ops.statement("kb1")
        with self.assertRaises(PermissionError):
            ops.dispute("d1", s["statement_id"], "bob", "rh1")
        ops.dispute("d1", s["statement_id"], "alice", "rh1")
        self.assertEqual(ops.statements[s["statement_id"]]["units"], 2)
        self.assertEqual(ops.health()["open_disputes"], 1)

    def test_health_overview(self):
        ops, clk = make(quota=10)
        open_all(ops)
        for _ in range(8):
            ops.call("kb1", "read")
        ops.report_violation("app1", "platform", "ev1", "x")
        ops.report_violation("app1", "platform", "ev2", "x")
        ops.report_violation("app1", "platform", "ev3", "x")
        h = ops.health()
        self.assertEqual(h["nodes"], 3)
        self.assertEqual(h["discoverable"], 3)
        self.assertIn("kb1", h["quota_warn"])
        self.assertEqual(h["suspended"], ["app1"])
        self.assertIn("kb2", h["quality_pending"])

    def test_checkpoint_restore_and_tamper_reject(self):
        ops, _ = make()
        open_all(ops)
        ops.call("kb1", "read")
        ops.report_violation("kb1", "platform", "ev1", "spam")
        snap = ops.checkpoint()
        ops2, _ = make()
        self.assertTrue(ops2.restore(copy.deepcopy(snap)))
        self.assertEqual(ops2._level("kb1"), "warning")
        bad = copy.deepcopy(snap)
        bad["state"]["discipline"]["kb1"]["level"] = "none"
        with self.assertRaises(ValueError):
            ops2.restore(bad)

    def test_audit_drain_cursor_idempotent_and_chain(self):
        ops, _ = make()
        open_all(ops)
        ops.call("kb1", "read")
        ops.statement("kb1")
        rows, cursor = ops.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("ecosystem4:")
                            for r in rows))
        rows2, cursor2 = ops.drain_audit(cursor)
        self.assertEqual(rows2, [])
        self.assertEqual(cursor2, cursor)
        self.assertTrue(ops.verify_audit())
        ops.audit[0]["detail"] = "tampered"
        self.assertFalse(ops.verify_audit())


if __name__ == "__main__":
    unittest.main()
