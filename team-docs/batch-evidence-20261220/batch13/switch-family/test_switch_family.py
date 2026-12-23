import unittest
from switch_family import SwitchFamily, SWITCHES


class TestSwitchFamily(unittest.TestCase):
    def setUp(self):
        self.sf = SwitchFamily()

    def test_table_twelve(self):
        self.assertEqual(len(SWITCHES), 12)
        self.assertEqual(len(self.sf.table()), 12)

    def test_matrix_social_default_off(self):
        self.assertFalse(self.sf.state["matrix_social"])
        self.assertFalse(self.sf.can_use("matrix_social"))

    def test_basic_free_self_open(self):
        self.assertTrue(self.sf.can_use("mother_basic"))
        self.sf.set_switch("industry_aggregate", True, "user")
        self.assertTrue(self.sf.can_use("industry_aggregate"))

    def test_membership_requires_paid(self):
        with self.assertRaises(PermissionError):
            self.sf.set_switch("matrix_social", True, "user", "free1")
        self.sf.paid_users.add("vip1")
        self.sf.set_switch("matrix_social", True, "user", "vip1")
        self.assertTrue(self.sf.can_use("matrix_social", user_id="vip1"))
        self.assertFalse(self.sf.can_use("matrix_social", user_id="free1"))

    def test_platform_switch_platform_only(self):
        with self.assertRaises(PermissionError):
            self.sf.set_switch("public_mcp", True, "user")
        self.sf.set_switch("public_mcp", True, "platform")
        self.assertTrue(self.sf.state["public_mcp"])

    def test_admin_bypass_membership(self):
        self.assertTrue(self.sf.can_use("matrix_social", circle="admin"))
        self.assertTrue(self.sf.can_use("own_key_model", circle="admin"))

    def test_platform_kill_blocks_user_not_admin(self):
        self.sf.paid_users.add("vip1")
        self.sf.set_switch("own_key_model", True, "user", "vip1")
        self.sf.kill("own_key_model")
        self.assertFalse(self.sf.can_use("own_key_model", user_id="vip1"))
        self.assertTrue(self.sf.can_use("own_key_model", circle="admin"))

    def test_vendor_audit_first(self):
        with self.assertRaises(PermissionError):
            self.sf.set_switch("vendor_onboard", True, "vendor", "v1")
        self.sf.vendor_approved.add("v1")
        # platform tier still platform-circle gated
        with self.assertRaises(PermissionError):
            self.sf.set_switch("vendor_onboard", True, "vendor", "v1")

    def test_key_value_rejected(self):
        with self.assertRaises(ValueError):
            self.sf.register_key_ref("u1", "sk-live-123")
        self.assertTrue(self.sf.register_key_ref("u1", "fp:abc123"))

    def test_audit_traced(self):
        self.sf.set_switch("charts_basic", False, "user")
        self.assertEqual(self.sf.audit[-1]["switch"], "charts_basic")


if __name__ == "__main__":
    unittest.main()
