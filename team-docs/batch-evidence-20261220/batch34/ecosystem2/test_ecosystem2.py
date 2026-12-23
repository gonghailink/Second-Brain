import unittest
from ecosystem2 import EcosystemSocket


class T(unittest.TestCase):
    def setUp(self):
        self.now = [1000.0]
        self.s = EcosystemSocket(clock=lambda: self.now[0], quota=3,
                                 window_s=60, fail_threshold=2, cooldown_s=30)
        self.s.register("kb1", "user-a", "kb", "我的知识库",
                        ("mcp", "api"), "kb.example.com", "fp-ref-001",
                        ("read", "search", "write"))

    def open_all(self, scopes=("read", "search")):
        self.s.platform_switch(True)
        self.s.vendor_approve("kb1")
        self.s.authorize("kb1", "user-a", scopes)
        self.s.user_switch("kb1", "user-a", True)

    def test_default_off_three_circles(self):
        ok, why = self.s.can_call("kb1", "read")
        self.assertFalse(ok)
        self.assertEqual(why, "platform_off")
        self.s.platform_switch(True)
        self.assertEqual(self.s.can_call("kb1", "read")[1],
                         "vendor_not_approved")
        self.s.vendor_approve("kb1")
        self.assertEqual(self.s.can_call("kb1", "read")[1], "user_not_on")

    def test_happy_path_call_and_trace(self):
        self.open_all()
        r = self.s.call("kb1", "search")
        self.assertEqual(r["verdict"], "ok")
        self.assertTrue(any(a["action"] == "call_ok" for a in self.s.audit))

    def test_bus_endpoint_rejected(self):
        with self.assertRaises(ValueError):
            self.s.register("x1", "user-a", "vendor_app", "坏节点",
                            ("api",), "gw.333200.xyz/mcp", "fp-1")

    def test_key_value_rejected(self):
        with self.assertRaises(ValueError):
            self.s.register("x2", "user-a", "model", "模型",
                            ("api",), "m.example.com", "sk-live-123")

    def test_light_protocol_data_nodes_only(self):
        self.s.register("kb2", "user-a", "kb", "轻接入库",
                        ("rss",), "feed.example.com", "fp-2")
        with self.assertRaises(ValueError):
            self.s.register("dev1", "user-a", "device", "手脚",
                            ("csv",), "dev.example.com", "fp-3")

    def test_scope_beyond_card_and_revoke_scope(self):
        self.s.platform_switch(True)
        self.s.vendor_approve("kb1")
        with self.assertRaises(ValueError):
            self.s.authorize("kb1", "user-a", ("act",))  # 目录卡未声明
        self.s.authorize("kb1", "user-a", ("read", "search"))
        self.s.user_switch("kb1", "user-a", True)
        self.s.revoke_scope("kb1", "user-a", "search")
        self.assertEqual(self.s.can_call("kb1", "search")[1],
                         "scope_not_granted")
        self.assertTrue(self.s.can_call("kb1", "read")[0])

    def test_tier_and_irreversible_gate(self):
        self.open_all(("read", "write"))
        self.assertEqual(self.s.can_call("kb1", "write")[1], "tier_read_only")
        self.assertEqual(
            self.s.can_call("kb1", "read", irreversible=True)[1],
            "irreversible_needs_confirm")
        self.s.set_tier("kb1", "user-a", "confirm")
        self.assertTrue(self.s.can_call("kb1", "write")[0])
        self.assertTrue(self.s.can_call("kb1", "read", irreversible=True)[0])

    def test_close_cuts_and_reauth_required(self):
        self.open_all()
        self.s.user_switch("kb1", "user-a", False)
        self.assertFalse(self.s.can_call("kb1", "read")[0])
        self.assertTrue(self.s.nodes["kb1"]["data_kept"])  # 数据保留
        with self.assertRaises(PermissionError):
            self.s.user_switch("kb1", "user-a", True)  # 须重新授权
        self.s.authorize("kb1", "user-a", ("read",))
        self.s.user_switch("kb1", "user-a", True)
        self.assertTrue(self.s.can_call("kb1", "read")[0])

    def test_rate_limit_window(self):
        self.open_all()
        for _ in range(3):
            self.s.call("kb1", "read")
        self.assertEqual(self.s.can_call("kb1", "read")[1], "rate_limited")
        self.now[0] += 61  # 窗口滑过恢复
        self.assertTrue(self.s.can_call("kb1", "read")[0])

    def test_circuit_breaker_and_half_open(self):
        self.open_all()
        for _ in range(2):
            with self.assertRaises(RuntimeError):
                self.s.call("kb1", "read", fail=True)
        self.assertEqual(self.s.can_call("kb1", "read")[1], "circuit_open")
        self.now[0] += 31  # 冷却后半开
        self.assertTrue(self.s.can_call("kb1", "read")[0])

    def test_admin_superset_not_data_superset(self):
        # 管理员自己节点同路亲用
        self.s.register("adm1", "admin", "kb", "管理员库",
                        ("mcp",), "adm.example.com", "fp-adm")
        self.assertEqual(self.s.read_payload("adm1", "admin", True)["owner"],
                         "admin")
        # 管理员看他人原始数据拒
        with self.assertRaises(PermissionError):
            self.s.read_payload("kb1", "admin", is_admin=True)

    def test_exit_requires_dual_proof(self):
        self.open_all()
        with self.assertRaises(ValueError):
            self.s.exit_node("kb1", "user-a", "abc123", "")
        self.assertTrue(
            self.s.exit_node("kb1", "user-a", "returnhash", "deletehash"))
        self.assertEqual(self.s.can_call("kb1", "read")[1],
                         "node_unavailable")


if __name__ == "__main__":
    unittest.main()
