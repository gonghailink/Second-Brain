import unittest
from matrix_switch import MatrixSocial, Member, ThirdPartyAI


def setup_ms():
    ms = MatrixSocial()
    ms.members["plat"] = Member("plat", circle="platform")
    ms.members["vend"] = Member("vend", circle="vendor", vendor_approved=True)
    ms.members["vend2"] = Member("vend2", circle="vendor")
    ms.members["paid"] = Member("paid", paid=True)
    ms.members["free"] = Member("free")
    ms.members["admin"] = Member("admin", is_admin=True)
    return ms


class TestMatrixSwitch(unittest.TestCase):
    def test_default_off(self):
        ms = setup_ms()
        self.assertFalse(ms.can_use("paid"))
        self.assertFalse(ms.can_use("vend"))

    def test_admin_superset_direct(self):
        ms = setup_ms()
        self.assertTrue(ms.can_use("admin"))  # 总开关关也直通

    def test_three_circles(self):
        ms = setup_ms()
        ms.set_platform(True, "plat")
        self.assertTrue(ms.can_use("vend"))    # 厂商审核开
        self.assertFalse(ms.can_use("vend2"))  # 厂商未审核
        self.assertTrue(ms.can_use("paid"))    # 用户付费开
        self.assertFalse(ms.can_use("free"))   # 用户未付费

    def test_only_platform_holds_switch(self):
        ms = setup_ms()
        with self.assertRaises(PermissionError):
            ms.set_platform(True, "paid")

    def test_invite_requires_open_and_label(self):
        ms = setup_ms()
        ai = ThirdPartyAI("a1", "paid", label="第三方AI·某模型", kb_scope=("kb1",))
        with self.assertRaises(PermissionError):
            ms.invite_ai("paid", ai)
        ms.set_platform(True, "plat")
        with self.assertRaises(ValueError):
            ms.invite_ai("paid", ThirdPartyAI("a2", "paid", label=""))
        ms.invite_ai("paid", ai)
        self.assertTrue(ms.ai_can_read("a1", "kb1"))
        self.assertFalse(ms.ai_can_read("a1", "kb2"))  # 范围外不可见

    def test_key_value_rejected(self):
        ms = setup_ms()
        ms.set_platform(True, "plat")
        with self.assertRaises(ValueError):
            ms.invite_ai("paid", ThirdPartyAI("a1", "paid", label="x", key_ref="sk-abc"))

    def test_remove_and_audit(self):
        ms = setup_ms()
        ms.set_platform(True, "plat")
        ms.invite_ai("paid", ThirdPartyAI("a1", "paid", label="第三方AI", kb_scope=("kb1",)))
        with self.assertRaises(PermissionError):
            ms.remove_ai("a1", "free")
        ms.remove_ai("a1", "paid")
        self.assertFalse(ms.ai_can_read("a1", "kb1"))
        actions = [a["action"] for a in ms.audit]
        self.assertEqual(actions, ["platform_switch", "invite_ai", "remove_ai"])


if __name__ == "__main__":
    unittest.main()
