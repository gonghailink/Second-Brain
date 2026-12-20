import unittest

from ecosystem_chain import EcosystemChain


def full_chain():
    c = EcosystemChain()
    c.onboard_user("u1", "u1@example.com", paid=True)
    c.accept_terms("u1")
    c.platform_open()
    c.onboard_vendor("v1", "厂商一", ["mcp", "rest"], "v1@example.com",
                     key_ref="fp-ref-001")
    c.review_vendor("v1")
    c.attach_kb_node("v1:kb1", "u1", "知识库一", "fp-ref-002",
                     scopes=("read", "search"))
    c.invite_ai("u1", "ai1", "第三方AI·某模型", kb_scope=("v1:kb1",),
                key_ref="fp-ref-003")
    return c


class T(unittest.TestCase):
    def test_full_chain_passes(self):
        c = full_chain()
        r = c.can_access("u1", "v1", "v1:kb1", ai_id="ai1")
        self.assertEqual(r["verdict"], "过", r)

    def test_no_consent_blocks(self):
        c = EcosystemChain()
        c.onboard_user("u1", "u1@example.com", paid=True)
        c.platform_open()
        c.onboard_vendor("v1", "厂商一", ["mcp"], "v1@example.com")
        c.review_vendor("v1")
        c.attach_kb_node("v1:kb1", "u1", "库", "fp-1")
        r = c.can_access("u1", "v1", "v1:kb1")
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["gates"]["consent"]["pass"])

    def test_matrix_default_off_blocks(self):
        c = EcosystemChain()
        c.onboard_user("u1", "u1@example.com", paid=True)
        c.accept_terms("u1")
        # 未 platform_open：矩阵社交默认关
        c.onboard_vendor("v1", "厂商一", ["mcp"], "v1@example.com")
        c.review_vendor("v1")
        c.attach_kb_node("v1:kb1", "u1", "库", "fp-1")
        r = c.can_access("u1", "v1", "v1:kb1")
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["gates"]["switch_matrix"]["pass"])

    def test_unpaid_user_blocked_admin_direct(self):
        c = full_chain()
        c.onboard_user("u2", "u2@example.com", paid=False)
        c.accept_terms("u2")
        r = c.can_access("u2", "v1", "v1:kb1")
        self.assertFalse(r["gates"]["switch_kb"]["pass"])
        c.onboard_user("boss", "boss@example.com", paid=False, is_admin=True)
        c.accept_terms("boss")
        r2 = c.can_access("boss", "v1", "v1:kb1")
        self.assertTrue(r2["gates"]["switch_kb"]["pass"])
        self.assertTrue(r2["gates"]["switch_matrix"]["pass"])

    def test_vendor_rejected_blocks(self):
        c = EcosystemChain()
        c.onboard_user("u1", "u1@example.com", paid=True)
        c.accept_terms("u1")
        c.platform_open()
        c.onboard_vendor("v9", "坏厂商", ["mcp"], "v9@example.com")
        c.review_vendor("v9", capability_ok=False)
        c.attach_kb_node("v9:kb1", "u1", "库", "fp-1")
        r = c.can_access("u1", "v9", "v9:kb1")
        self.assertFalse(r["gates"]["vendor"]["pass"])
        self.assertNotIn("v9", c.switches.vendor_approved)

    def test_ai_scope_enforced(self):
        c = full_chain()
        c.invite_ai("u1", "ai2", "第三方AI·乙", kb_scope=("other:kb",),
                    key_ref="fp-9")
        r = c.can_access("u1", "v1", "v1:kb1", ai_id="ai2")
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["gates"]["ai_scope"]["pass"])

    def test_key_value_rejected_in_chain(self):
        c = EcosystemChain()
        with self.assertRaises(ValueError):
            c.onboard_vendor("v1", "厂商", ["mcp"], "v@example.com",
                             key_ref="sk-1234567890abcdef")

    def test_severe_violation_propagates_cut(self):
        c = full_chain()
        # 厂商名下节点与AI，验证传播面
        c.attach_kb_node("v1:kb2", "v1", "厂商库", "fp-2")
        c.matrix.members["v1"].vendor_approved = True
        c.invite_ai("v1", "ai-v", "第三方AI·厂商", kb_scope=("v1:kb2",),
                    key_ref="fp-3")
        c.vendor_violation("v1", severe=True)
        self.assertEqual(c.vendors.vendors["v1"].status, "frozen")
        self.assertTrue(c.kb.nodes["v1:kb1"]["revoked"])
        self.assertTrue(c.kb.nodes["v1:kb2"]["revoked"])
        self.assertTrue(c.matrix.ais["ai-v"].removed)
        self.assertNotIn("v1", c.switches.vendor_approved)
        r = c.can_access("u1", "v1", "v1:kb1", ai_id="ai1")
        self.assertEqual(r["verdict"], "不过")

    def test_vendor_exit_propagates_and_requires_proof(self):
        c = full_chain()
        with self.assertRaises(ValueError):
            c.vendor_exit("v1", data_returned=False, deletion_proof="")
        c.vendor_exit("v1", data_returned=True, deletion_proof="proof-001")
        self.assertTrue(c.kb.nodes["v1:kb1"]["revoked"])
        self.assertIsNone(c.vendors.vendors["v1"].key_fingerprint)

    def test_patrol_freeze_blocks_account_gate(self):
        c = full_chain()
        level = c.patrol_user("u1", 80)  # freeze 档
        self.assertEqual(level, "freeze")
        r = c.can_access("u1", "v1", "v1:kb1", ai_id="ai1")
        self.assertFalse(r["gates"]["account"]["pass"])
        self.assertEqual(r["verdict"], "不过")

    def test_one_email_one_account(self):
        c = EcosystemChain()
        c.onboard_user("u1", "a.b+tag@example.com")
        with self.assertRaises(ValueError):
            c.onboard_user("u2", "ab@example.com")

    def test_audit_chain_and_tamper(self):
        c = full_chain()
        c.vendor_violation("v1", severe=True)
        self.assertTrue(c.verify_audit())
        c.audit[0]["detail"] = "tampered"
        self.assertFalse(c.verify_audit())


if __name__ == "__main__":
    unittest.main()
