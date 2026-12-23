import unittest

from wire_close2 import WireClose2


class WireClose2Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose2()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None,
          confirm=None, scopes=None):
        env = {"token": tok, "organ": organ, "action": action,
               "payload": payload or {}, "idempotency_key": idem}
        if confirm:
            env["confirm_token"] = confirm
        if scopes is not None:
            env["scopes"] = scopes
        return self.w.handle(env)

    def policy(self, organ, action, roles, scopes=None, sensitive=False):
        app = self.h("tok-admin", "security", "propose_policy",
                     {"organ": organ, "target_action": action,
                      "roles": roles, "scopes": scopes or [],
                      "sensitive": sensitive, "proposer": "mallory"})
        self.assertTrue(app["ok"], app)
        self.assertEqual(app["result"]["proposer"], "boss")  # 自报剥离
        pid = app["result"]["proposal_id"]
        self_approve = self.h("tok-admin", "security", "approve_policy",
                              {"proposal_id": pid})
        self.assertFalse(self_approve["ok"])  # 自批拒
        ok = self.h("tok-plat", "security", "approve_policy",
                    {"proposal_id": pid})
        self.assertTrue(ok["ok"], ok)
        return ok["result"]

    def enforce_on(self):
        no_confirm = self.h("tok-admin", "security", "set_enforce",
                            {"on": True})
        self.assertFalse(no_confirm["ok"])  # 开闸须异人确认
        same = self.h("tok-admin", "security", "set_enforce",
                      {"on": True}, confirm="tok-admin")
        self.assertFalse(same["ok"])  # 同人确认无效
        ok = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(ok["ok"], ok)

    def pricing(self, tok="tok-user", idem=None, confirm=None,
                payload=None):
        return self.h(tok, "pricing", "close_month",
                      payload or {"subs": {"member": 11},
                                  "today": "2026-12-20"},
                      idem=idem, confirm=confirm)

    def test_health_inventory_and_enforce_off_default(self):
        h = self.w.health()
        self.assertTrue(h["security_wired"])
        self.assertTrue(h["semantic_wired"])  # 收口一不破
        self.assertFalse(h["security_enforce"])  # 默认关不冒充全覆盖
        inv = self.h("tok-user", "security", "closeout2_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(inv["result"]["policies"], 0)
        self.assertTrue(self.pricing()["ok"])  # 关闸时旧器官照常

    def test_policy_double_approve_and_user_denied(self):
        denied = self.h("tok-user", "security", "propose_policy",
                        {"organ": "pricing",
                         "target_action": "close_month",
                         "roles": ["user"]})
        self.assertFalse(denied["ok"])  # 政策面仅 admin/platform
        pol = self.policy("pricing", "close_month",
                          ["user", "admin", "platform"])
        self.assertEqual(pol["version"], 1)
        lst = self.h("tok-admin", "security", "policies")
        self.assertEqual(len(lst["result"]["policies"]), 1)

    def test_enforce_fail_closed_then_policy_allows(self):
        self.enforce_on()
        denied = self.pricing()
        self.assertFalse(denied["ok"])  # 无政策默认拒绝
        self.assertIn("policy", denied["security"]["failed_gates"])
        self.assertIsNotNone(denied["security"]["incident"])
        self.policy("pricing", "close_month",
                    ["user", "admin", "platform"])
        self.assertTrue(self.pricing()["ok"])  # 有政策放行进器官

    def test_enforce_role_and_scope_gates(self):
        self.policy("pricing", "close_month", ["admin"],
                    scopes=["pricing:close"])
        self.enforce_on()
        role_denied = self.h("tok-user", "pricing", "close_month",
                             {"subs": {"member": 11},
                              "today": "2026-12-20"},
                             scopes=["pricing:close"])
        self.assertFalse(role_denied["ok"])
        self.assertIn("role", role_denied["security"]["failed_gates"])
        scope_denied = self.h("tok-admin", "pricing", "close_month",
                              {"subs": {"member": 11},
                               "today": "2026-12-20"}, scopes=[])
        self.assertFalse(scope_denied["ok"])
        self.assertIn("scope", scope_denied["security"]["failed_gates"])
        ok = self.h("tok-admin", "pricing", "close_month",
                    {"subs": {"member": 11}, "today": "2026-12-20"},
                    scopes=["pricing:close"])
        self.assertTrue(ok["ok"], ok)

    def test_freeze_blocks_admin_security_organ_exempt(self):
        self.policy("pricing", "close_month",
                    ["user", "admin", "platform"])
        self.enforce_on()
        fr = self.h("tok-plat", "security", "set_freeze",
                    {"frozen": True, "organ": "pricing"})
        self.assertTrue(fr["ok"], fr)
        denied = self.pricing(tok="tok-admin")
        self.assertFalse(denied["ok"])  # 管理员不豁免
        self.assertIn("freeze", denied["security"]["failed_gates"])
        un = self.h("tok-plat", "security", "set_freeze",
                    {"frozen": False, "organ": "pricing"})
        self.assertTrue(un["ok"], un)  # security 豁免前置闸, 解冻可达
        self.assertTrue(self.pricing(tok="tok-admin")["ok"])

    def test_sensitive_confirm_only_from_token(self):
        self.policy("pricing", "close_month",
                    ["user", "admin", "platform"], sensitive=True)
        self.enforce_on()
        forged = self.pricing(payload={
            "subs": {"member": 11}, "today": "2026-12-20",
            "confirmed_by": "platform"})
        self.assertFalse(forged["ok"])  # 自报确认剥离
        self.assertIn("sensitive_confirm",
                      forged["security"]["failed_gates"])
        same = self.pricing(tok="tok-admin", confirm="tok-admin")
        self.assertFalse(same["ok"])  # 同人确认无效
        ok = self.pricing(tok="tok-admin", confirm="tok-plat")
        self.assertTrue(ok["ok"], ok)  # 异人真人确认令牌放行

    def test_secret_payload_denied_at_gate(self):
        self.policy("pricing", "close_month",
                    ["user", "admin", "platform"])
        self.enforce_on()
        denied = self.pricing(payload={
            "subs": {"member": 11}, "today": "2026-12-20",
            "api_key": "sk-1234567890abcdef"})
        self.assertFalse(denied["ok"])
        self.assertIn("secret_scan",
                      denied["security"]["failed_gates"])

    def test_incident_claim_close_and_idem_replay(self):
        self.enforce_on()
        denied = self.pricing(idem="req-1")
        inc = denied["security"]["incident"]["incident_id"]
        replay = self.pricing(idem="req-1")
        self.assertFalse(replay["ok"])  # 重放仍 deny 不重复计数
        lst = self.h("tok-admin", "security", "incidents")
        rows = lst["result"]["incidents"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["count"], 1)
        user_claim = self.h("tok-user", "security", "claim_incident",
                            {"incident_id": inc})
        self.assertFalse(user_claim["ok"])
        claim = self.h("tok-admin", "security", "claim_incident",
                       {"incident_id": inc})
        self.assertTrue(claim["ok"], claim)
        other_close = self.h("tok-plat", "security", "close_incident",
                             {"incident_id": inc,
                              "evidence_hash": "ev1"})
        self.assertFalse(other_close["ok"])  # 只有认领人可关闭
        close = self.h("tok-admin", "security", "close_incident",
                       {"incident_id": inc, "evidence_hash": "ev1"})
        self.assertEqual(close["result"]["status"], "closed")

    def test_checkpoint_drain_and_semantic_through_gate(self):
        self.policy("semantic", "ask", ["user", "admin", "platform"])
        self.enforce_on()
        ans = self.h("tok-user", "semantic", "ask",
                     {"question": "港口吞吐", "now": 1_700_000_000.0})
        self.assertTrue(ans["ok"], ans)  # 语义器官经闸放行
        cp = self.h("tok-admin", "security", "security_checkpoint")
        self.assertTrue(cp["ok"], cp)
        self.assertIn("hash", cp["result"])
        drain = self.h("tok-admin", "security",
                       "security_audit_drain", {"cursor": 0})
        self.assertTrue(drain["result"]["rows"])
        again = self.h("tok-admin", "security",
                       "security_audit_drain",
                       {"cursor": drain["result"]["next_cursor"]})
        self.assertEqual(again["result"]["rows"], [])  # 游标幂等
        health = self.h("tok-user", "security", "security_health")
        self.assertTrue(health["result"]["audit_ok"])


if __name__ == "__main__":
    unittest.main()
