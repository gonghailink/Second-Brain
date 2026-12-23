import unittest

from ecosystem3 import EcosystemFederation


class FakeClock:
    def __init__(self):
        self.t = 1_700_000_000.0

    def __call__(self):
        return self.t


def make(quota=1000):
    clk = FakeClock()
    fed = EcosystemFederation(clock=clk, daily_quota_units=quota)
    fed.register("kb1", "alice", "kb", "知识库甲", ["mcp", "rss"],
                 "kb.example", "fp-ref-1", scopes=("read", "search", "cite"),
                 capabilities=("search", "cite"), categories=("cat01",),
                 languages=("zh", "en"), version="1.0.0",
                 schema_versions=("1", "2"))
    fed.register("app1", "bob", "vendor_app", "厂商应用乙", ["api"],
                 "app.example", "fp-ref-2", scopes=("read", "write"),
                 capabilities=("write",), categories=("cat02",),
                 languages=("en",), version="2.1.0",
                 schema_versions=("2",))
    return fed, clk


def open_node(fed, nid, owner, scopes):
    fed.sock.platform_switch(True)
    fed.sock.vendor_approve(nid)
    fed.sock.authorize(nid, owner, scopes)
    fed.sock.user_switch(nid, owner, True)


class TestEcosystem3(unittest.TestCase):
    def test_discover_platform_off_empty(self):
        fed, _ = make()
        self.assertEqual(fed.discover(), [])

    def test_discover_only_approved_and_no_secrets(self):
        fed, _ = make()
        fed.sock.platform_switch(True)
        fed.sock.vendor_approve("kb1")
        cards = fed.discover(capability="search", language="zh")
        self.assertEqual([c["node_id"] for c in cards], ["kb1"])
        self.assertNotIn("endpoint", cards[0])
        self.assertNotIn("key_fp", cards[0])
        self.assertEqual(fed.discover(category="cat02"), [])  # 未审核不露

    def test_upgrade_expand_requires_reapprove(self):
        fed, _ = make()
        open_node(fed, "kb1", "alice", ["read", "search"])
        r = fed.upgrade("kb1", "alice", "1.1.0",
                        ["read", "search", "cite", "write"])
        self.assertTrue(r["reapprove_required"])
        self.assertEqual(r["expanded"], ["write"])
        ok, why = fed.sock.can_call("kb1", "read")
        self.assertFalse(ok)  # 审核+授权双失效
        self.assertEqual(fed.discover(), [])

    def test_upgrade_shrink_keeps_approval(self):
        fed, _ = make()
        open_node(fed, "kb1", "alice", ["read"])
        r = fed.upgrade("kb1", "alice", "1.0.1", ["read", "search"])
        self.assertFalse(r["reapprove_required"])
        self.assertTrue(fed.sock.can_call("kb1", "read")[0])

    def test_deprecate_sunset_blocks_call_data_kept(self):
        fed, clk = make()
        open_node(fed, "kb1", "alice", ["read"])
        fed.deprecate("kb1", "alice", sunset_s=100)
        fed.heartbeat("kb1")
        self.assertEqual(fed.call("kb1", "read")["verdict"], "ok")
        clk.t += 101
        fed.heartbeat("kb1")
        with self.assertRaises(PermissionError):
            fed.call("kb1", "read")
        self.assertTrue(fed.sock.nodes["kb1"]["data_kept"])

    def test_heartbeat_dead_blocks_and_recovers(self):
        fed, clk = make()
        open_node(fed, "kb1", "alice", ["read"])
        clk.t += 901
        self.assertEqual(fed.freshness("kb1"), "dead")
        with self.assertRaises(PermissionError):
            fed.call("kb1", "read")
        fed.heartbeat("kb1")
        self.assertEqual(fed.call("kb1", "read")["freshness"], "fresh")

    def test_negotiate(self):
        fed, _ = make()
        r = fed.negotiate("kb1", ["api", "mcp"], ["2", "3"])
        self.assertTrue(r["ok"])
        self.assertEqual((r["protocol"], r["schema"]), ("mcp", "2"))
        self.assertFalse(fed.negotiate("app1", ["mcp"], ["1"])["ok"])

    def test_delegation_attenuation_and_act_ban(self):
        fed, _ = make()
        open_node(fed, "kb1", "alice", ["read", "search", "cite"])
        fed.delegate("d1", "kb1", "app1", ["read", "search"], ttl_s=600)
        self.assertTrue(fed.delegation_ok("d1", "read")[0])
        with self.assertRaises(ValueError):  # 超天花板
            fed.delegate("d2", "kb1", "app1", ["read", "write"], ttl_s=60)
        fed.sock.nodes["kb1"]["granted_scopes"].append("act")
        with self.assertRaises(ValueError):  # act 永不委托
            fed.delegate("d3", "kb1", "app1", ["act"], ttl_s=60)

    def test_delegation_depth_expiry_cascade_revoke(self):
        fed, clk = make()
        open_node(fed, "kb1", "alice", ["read", "search"])
        fed.delegate("d1", "kb1", "app1", ["read", "search"], ttl_s=600)
        fed.delegate("d2", "app1", "kb1", ["read"], ttl_s=600,
                     depth=2, parent="d1")
        with self.assertRaises(ValueError):  # 子委托扩 scope
            fed.delegate("dx", "kb1", "app1", ["search"], ttl_s=60,
                         depth=3, parent="d2")
        hit = fed.revoke_delegation("d1", "alice")
        self.assertEqual(sorted(hit), ["d1", "d2"])  # 级联
        self.assertFalse(fed.delegation_ok("d2", "read")[0])
        fed.delegate("d9", "kb1", "app1", ["read"], ttl_s=10)
        clk.t += 11
        self.assertFalse(fed.delegation_ok("d9", "read")[0])  # 过期

    def test_quota_metering_amount_pending(self):
        fed, _ = make(quota=5)
        open_node(fed, "kb1", "alice", ["read"])
        r = fed.call("kb1", "read", units=3)
        self.assertEqual(r["usage_today"], 3)
        self.assertIsNone(r["amount"])  # 金额待定案不编造
        with self.assertRaises(PermissionError):
            fed.call("kb1", "read", units=3)
        self.assertEqual(fed.usage_units("kb1"), 3)  # 拦下不计量

    def test_call_still_gated_by_ecosystem2(self):
        fed, _ = make()
        # 平台关：本层放行也过不了 ecosystem2 三圈闸
        with self.assertRaises(PermissionError):
            fed.call("kb1", "read")
        self.assertEqual(fed.usage_units("kb1"), 0)

    def test_audit_hash_chain_tamper(self):
        fed, _ = make()
        open_node(fed, "kb1", "alice", ["read"])
        fed.call("kb1", "read")
        self.assertTrue(fed.verify_audit())
        fed.audit[0]["detail"] = "tampered"
        self.assertFalse(fed.verify_audit())


if __name__ == "__main__":
    unittest.main(verbosity=2)
