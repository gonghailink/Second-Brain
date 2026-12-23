"""母体全链串联测试 (batch29 第2线)。跑法: python3 test_mother_chain.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
from mother_chain import MotherChain  # noqa: E402

GOOD = {"actor_kind": "self", "scopes": ["read"], "skill_text": "plain skill",
        "action": "read", "confirmed": True, "egress_host": "gw.333200.xyz",
        "secret_ref": "${secret:ref1}", "reproduced": True,
        "second_verified": True, "inv_days": 1, "assess_days": 1,
        "age_days": 1}


def full_chain():
    c = MotherChain(cost_c_yuan_per_1k=0.01)
    c.bootstrap(GOOD)
    c.onboard_user("u1", "u1@example.com", paid=True,
                   byo_key_fingerprint="fp:abc123", top_up_yuan=10)
    c.onboard_vendor_tool("v1", "厂商一", ["mcp", "rest"], "v1@example.com",
                          "demo", "echo", key_ref="fp-ref-001")
    c.attach_kb_node("v1:kb1", "u1", "知识库一", "fp-ref-002",
                     scopes=("read", "search"))
    c.invite_ai("u1", "ai1", "第三方AI·某模型", kb_scope=("v1:kb1",),
                key_ref="fp-ref-003")
    return c


def serve(c, **kw):
    kw.setdefault("usage_id", "use-1")
    return c.serve("u1", "v1", "v1:kb1", "demo", "echo", ai_id="ai1", **kw)


class T(unittest.TestCase):
    def test_full_journey_passes(self):
        c = full_chain()
        r = serve(c)
        self.assertEqual(r["verdict"], "过", r)
        self.assertEqual(r["track"], "byo")          # 自带Key优先不收费
        self.assertEqual(r["charged_yuan"], 0.0)
        self.assertTrue(all(c.verify_all().values()))

    def test_bootstrap_precheck_blocks_all(self):
        c = MotherChain()
        with self.assertRaises(Exception):
            c.bootstrap({"scopes": ["admin:*"], "action": "pay"})
        self.assertFalse(c.bootstrapped)

    def test_no_consent_short_circuits_no_charge(self):
        c = full_chain()
        c.onboard_user("u2", "u2@example.com", paid=True, accept=False,
                       top_up_yuan=10)
        bal = c.compute.summary("u2")["balance_yuan"]
        r = c.serve("u2", "v1", "v1:kb1", "demo", "echo", usage_id="use-2")
        self.assertEqual((r["verdict"], r["stage"]), ("不过", "ecosystem"))
        self.assertNotIn("foundation", r["stages"])   # 下游不执行
        self.assertEqual(c.compute.summary("u2")["balance_yuan"], bal)

    def test_bad_token_blocks_before_compute(self):
        c = full_chain()
        r = serve(c, token="nxs_bad", usage_id="use-3")
        self.assertEqual((r["verdict"], r["stage"]), ("不过", "foundation"))
        self.assertEqual(c.compute.summary("u1")["balance_yuan"], 10)
        self.assertEqual(c.compute.audit, [])          # 计量面未被触碰

    def test_platform_track_charges_when_no_byo(self):
        c = full_chain()
        c.onboard_user("u3", "u3@example.com", paid=True, top_up_yuan=10)
        r = c.serve("u3", "v1", "v1:kb1", "demo", "echo",
                    tokens=2000, usage_id="use-4")
        self.assertEqual(r["verdict"], "过", r)
        self.assertEqual(r["track"], "platform")
        self.assertAlmostEqual(r["charged_yuan"], 0.03)   # 2000x0.015/千
        self.assertAlmostEqual(c.compute.summary("u3")["balance_yuan"], 9.97)

    def test_compute_denied_no_charge(self):
        c = full_chain()
        c.compute.set_track("byo", False)
        c.compute.set_track("platform", False)
        r = serve(c, usage_id="use-5")
        self.assertEqual((r["verdict"], r["stage"]), ("不过", "compute"))
        self.assertEqual(c.compute.summary("u1")["balance_yuan"], 10)

    def test_vendor_violation_cuts_full_chain(self):
        c = full_chain()
        self.assertEqual(serve(c)["verdict"], "过")
        c.vendor_violation("v1", severe=True)
        r = serve(c, usage_id="use-6")
        self.assertEqual((r["verdict"], r["stage"]), ("不过", "ecosystem"))

    def test_patrol_freeze_cuts_user(self):
        c = full_chain()
        c.patrol_user("u1", 0, severe_illegal=True)
        r = serve(c, usage_id="use-7")
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["stages"]["ecosystem"]["gates"]["account"]["pass"])

    def test_kill_public_mcp_blocks_foundation(self):
        c = full_chain()
        c.kill_public_mcp()
        r = serve(c, usage_id="use-8")
        self.assertEqual((r["verdict"], r["stage"]), ("不过", "foundation"))
        self.assertEqual(c.compute.audit, [])

    def test_reserved_domain_tool_never_enters_chain(self):
        c = full_chain()
        with self.assertRaises(Exception):
            c.onboard_vendor_tool("v2", "坏厂商", ["mcp"], "v2@example.com",
                                  "x", "y", domain="credential")

    def test_admin_superset_direct(self):
        c = full_chain()
        c.onboard_user("boss", "boss@example.com", paid=False, is_admin=True)
        r = c.serve("boss", "v1", "v1:kb1", "demo", "echo",
                    usage_id="use-9", circle="admin")
        self.assertEqual(r["verdict"], "过", r)
        self.assertEqual(r["charged_yuan"], 0.0)       # 管理员不扣余额

    def test_audit_drain_one_ledger_idempotent(self):
        c = full_chain()
        serve(c)
        out1 = c.drain_audit()
        total1 = c.bus.summary()["total"]
        self.assertGreater(total1, 0)
        for organ in ("mother_chain", "foundation_chain",
                      "ecosystem_chain", "compute_chain"):
            self.assertGreater(out1[organ]["added"], 0, organ)
            self.assertGreater(len(c.bus.query_organ(organ)), 0, organ)
        out2 = c.drain_audit()                          # 游标增量: 无新尾
        self.assertTrue(all(v["added"] == 0 for v in out2.values()))
        self.assertEqual(c.bus.summary()["total"], total1)
        self.assertTrue(all(c.verify_all().values()))


if __name__ == "__main__":
    unittest.main(verbosity=1)
