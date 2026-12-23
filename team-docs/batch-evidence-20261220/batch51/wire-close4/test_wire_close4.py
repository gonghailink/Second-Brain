import unittest

from wire_close4 import WireClose4


class WireClose4Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose4()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None,
          confirm=None):
        env = {"token": tok, "organ": organ, "action": action,
               "payload": payload or {}, "idempotency_key": idem}
        if confirm:
            env["confirm_token"] = confirm
        return self.w.handle(env)

    def test_health_inventory(self):
        h = self.w.health()
        self.assertTrue(h["security_gov_wired"])
        self.assertTrue(h["eco_service_wired"])  # 收口三不破
        self.assertIn("security3", h["gen_close4_layers"])
        inv = self.h("tok-user", "security", "closeout4_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_gov.ops, self.w.security_ops)
        self.assertIs(self.w.security_gov.core, self.w.security)

    def test_coverage_plan_shared_ledger(self):
        no_list = self.h("tok-user", "security", "gov_coverage_plan")
        self.assertEqual(no_list["result"]["verdict"], "待补")
        plan = self.h("tok-user", "security", "gov_coverage_plan",
                      {"expected": ["pricing:close_month",
                                    "pricing:sync_chase"]})
        self.assertTrue(plan["ok"], plan)
        self.assertFalse(plan["result"]["enforce_ready"])
        self.assertEqual(plan["result"]["plan"][0]["organ"], "pricing")
        self.assertFalse(plan["result"]["auto_register"])
        # 政策经收口二登记, 治理面覆盖计划同账可见
        app = self.h("tok-admin", "security", "propose_policy",
                     {"organ": "pricing",
                      "target_action": "close_month",
                      "roles": ["user", "admin", "platform"]})
        self.h("tok-plat", "security", "approve_policy",
               {"proposal_id": app["result"]["proposal_id"]})
        plan2 = self.h("tok-user", "security", "gov_coverage_plan",
                       {"expected": ["pricing:close_month"]})
        self.assertTrue(plan2["result"]["enforce_ready"])

    def test_threshold_double_approve_and_apply(self):
        denied = self.h("tok-user", "security", "gov_propose_threshold",
                        {"sla_warn": 900, "sla_breach": 3600,
                         "reason_hash": "r" * 16})
        self.assertFalse(denied["ok"])  # 治理面仅 admin/platform
        prop = self.h("tok-admin", "security", "gov_propose_threshold",
                      {"sla_warn": 900, "sla_breach": 3600,
                       "reason_hash": "r" * 16, "proposer": "mallory"})
        self.assertTrue(prop["ok"], prop)
        self.assertEqual(prop["result"]["proposer"], "boss")  # 自报剥离
        pid = prop["result"]["proposal_id"]
        self_app = self.h("tok-admin", "security",
                          "gov_approve_threshold",
                          {"proposal_id": pid})
        self.assertFalse(self_app["ok"])  # 自批拒
        ok = self.h("tok-plat", "security", "gov_approve_threshold",
                    {"proposal_id": pid})
        self.assertTrue(ok["ok"], ok)
        self.assertFalse(ok["result"]["applied"])  # 登记不偷改
        self.assertEqual(self.w.security_ops.sla_warn, 1800)
        bad = self.h("tok-admin", "security", "gov_apply_threshold",
                     {"version": 99})
        self.assertEqual(bad["result"]["verdict"], "待补")  # 版本对账
        applied = self.h("tok-admin", "security", "gov_apply_threshold",
                         {"version": 1})
        self.assertEqual(applied["result"]["verdict"], "过")
        # 同一 ops 账本: 在跑阈值真改
        self.assertEqual(self.w.security_ops.sla_warn, 900)
        self.assertEqual(self.w.security_ops.sla_breach, 3600)

    def test_drill_register_review_other_human(self):
        d = self.h("tok-admin", "security", "gov_register_drill",
                   {"scope": "global", "plan_hash": "p" * 16,
                    "initiator": "mallory"})
        self.assertTrue(d["ok"], d)
        self.assertEqual(d["result"]["initiator"], "boss")
        did = d["result"]["drill_id"]
        same = self.h("tok-admin", "security", "gov_review_drill",
                      {"drill_id": did, "result": "过",
                       "evidence_hash": "e" * 16})
        self.assertFalse(same["ok"])  # 复核须异于发起人
        ok = self.h("tok-plat", "security", "gov_review_drill",
                    {"drill_id": did, "result": "不过",
                     "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertFalse(ok["result"]["froze_production"])
        self.assertIsNotNone(ok["result"]["follow_up"])

    def test_review_meeting_sample_gate(self):
        r = self.h("tok-admin", "security", "gov_review_meeting",
                   {"co_human": "platform",
                    "decision_hash": "d" * 16})
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["result"]["verdict"], "待补")  # 样本不足
        r2 = self.h("tok-admin", "security", "gov_review_meeting",
                    {"co_human": "platform",
                     "decision_hash": "d" * 16, "min_sample": 0})
        self.assertEqual(r2["result"]["verdict"], "过")
        self.assertEqual(r2["result"]["review"]["humans"],
                         ["boss", "platform"])  # 本人令牌在席
        self.assertFalse(r2["result"]["review"]["auto_apply"])

    def test_handover_capacity_daily(self):
        cap = self.h("tok-admin", "security", "gov_capacity_budget")
        self.assertEqual(cap["result"]["verdict"], "待补")  # 假设缺失
        cap2 = self.h("tok-admin", "security", "gov_capacity_budget",
                      {"assumptions": {"evals_per_day": 1000,
                                       "incidents_per_day": 10}})
        self.assertEqual(cap2["result"]["verdict"], "过")
        pack = self.h("tok-admin", "security", "gov_handover_pack",
                      {"expected": ["pricing:close_month"]})
        self.assertTrue(pack["ok"], pack)
        self.assertIn("hash", pack["result"])
        self.assertNotIn("payload", str(pack["result"]["body"]))
        daily = self.h("tok-user", "security", "gov_daily_report")
        self.assertTrue(daily["ok"], daily)
        self.assertIn("hash", daily["result"])

    def test_enforce_exempts_governance(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-admin", "pricing", "sync_chase",
                        {"today": "2026-12-20"})
        self.assertFalse(denied["ok"])  # 无政策 fail-closed 承收口二
        plan = self.h("tok-user", "security", "gov_coverage_plan",
                      {"expected": ["pricing:sync_chase"]})
        self.assertTrue(plan["ok"], plan)  # security 豁免前置闸
        prop = self.h("tok-admin", "security", "gov_propose_threshold",
                      {"sla_warn": 900, "sla_breach": 3600,
                       "reason_hash": "r" * 16})
        self.assertTrue(prop["ok"], prop)  # 冻结/闸下治理面仍可达

    def test_secret_scan_and_idem_and_drain(self):
        bad = self.h("tok-admin", "security", "gov_propose_threshold",
                     {"sla_warn": 900, "sla_breach": 3600,
                      "reason_hash": "r" * 16,
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"])  # 秘钥值拒过总线
        a = self.h("tok-admin", "security", "gov_register_drill",
                   {"scope": "organ", "plan_hash": "p" * 16},
                   idem="req-4")
        b = self.h("tok-admin", "security", "gov_register_drill",
                   {"scope": "organ", "plan_hash": "p" * 16},
                   idem="req-4")
        self.assertEqual(a["result"], b["result"])  # 幂等不重复登记
        self.assertEqual(len(self.w.security_gov.drills), 1)
        drain = self.h("tok-admin", "security", "gov_audit_drain")
        self.assertTrue(drain["ok"], drain)
        self.assertGreaterEqual(len(drain["result"]["rows"]), 1)
        cursor = drain["result"]["cursor"]
        drain2 = self.h("tok-admin", "security", "gov_audit_drain",
                        {"cursor": cursor})
        self.assertEqual(drain2["result"]["rows"], [])  # 游标幂等
        cp = self.h("tok-admin", "security", "gov_checkpoint")
        self.assertTrue(cp["ok"], cp)
        self.assertIn("hash", cp["result"]["checkpoint"])


if __name__ == "__main__":
    unittest.main()
