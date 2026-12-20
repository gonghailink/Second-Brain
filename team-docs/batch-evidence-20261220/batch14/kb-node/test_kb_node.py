import unittest
from kb_node import KBNodeSwitch

class T(unittest.TestCase):
    def setUp(self):
        self.s = KBNodeSwitch()
        self.s.register("kb1", "user-a", "我的知识库", "fp-ref-001", ("read", "search"))

    def open_all(self):
        self.s.platform_switch(True)
        self.s.vendor_approve("kb1")
        self.s.authorize("kb1", "user-a")
        self.s.user_switch("kb1", "user-a", True)

    def test_default_off(self):
        self.assertFalse(self.s.can_use("kb1"))

    def test_three_circles_all_needed(self):
        self.s.platform_switch(True)
        self.assertFalse(self.s.can_use("kb1"))          # 厂商未审
        self.s.vendor_approve("kb1")
        self.assertFalse(self.s.can_use("kb1"))          # 用户未开
        self.s.authorize("kb1", "user-a")
        self.s.user_switch("kb1", "user-a", True)
        self.assertTrue(self.s.can_use("kb1", "search"))
        self.assertFalse(self.s.can_use("kb1", "cite"))  # 范围外拒绝

    def test_close_cuts_and_reauth_required(self):
        self.open_all()
        self.s.user_switch("kb1", "user-a", False)
        self.assertFalse(self.s.can_use("kb1"))
        self.assertTrue(self.s.nodes["kb1"]["data_kept"])  # 数据保留
        with self.assertRaises(PermissionError):            # 恢复须重授权
            self.s.user_switch("kb1", "user-a", True)
        self.s.authorize("kb1", "user-a")
        self.s.user_switch("kb1", "user-a", True)
        self.assertTrue(self.s.can_use("kb1"))

    def test_key_value_rejected(self):
        with self.assertRaises(ValueError):
            self.s.register("kb2", "user-a", "x", "sk-live-123")

    def test_owner_isolation(self):
        with self.assertRaises(PermissionError):
            self.s.authorize("kb1", "user-b")

    def test_revoke_and_audit(self):
        self.open_all()
        self.s.revoke("kb1", "platform")
        self.assertFalse(self.s.can_use("kb1"))
        actions = [a["action"] for a in self.s.audit]
        self.assertIn("revoke", actions)
        self.assertIn("register", actions)

    def test_bad_scope_rejected(self):
        with self.assertRaises(ValueError):
            self.s.register("kb3", "user-a", "x", "fp-2", ("write",))

if __name__ == "__main__":
    unittest.main(verbosity=2)
