import copy
import time
import unittest

from wire_close5 import WireClose5


class WireClose5Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose5()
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

    def _policy(self):
        app = self.h("tok-admin", "security", "propose_policy",
                     {"organ": "pricing",
                      "target_action": "close_month",
                      "roles": ["user", "admin", "platform"]})
        self.h("tok-plat", "security", "approve_policy",
               {"proposal_id": app["result"]["proposal_id"]})

    def _ready(self):
        self._policy()
        prop = self.h("tok-admin", "security", "gov_propose_threshold",
                      {"sla_warn": 900, "sla_breach": 3600,
                       "reason_hash": "r" * 16})
        self.h("tok-plat", "security", "gov_approve_threshold",
               {"proposal_id": prop["result"]["proposal_id"]})
        self.h("tok-admin", "security", "gov_apply_threshold",
               {"version": 1})
        d = self.h("tok-admin", "security", "gov_register_drill",
                   {"scope": "global", "plan_hash": "p" * 16})
        self.h("tok-plat", "security", "gov_review_drill",
               {"drill_id": d["result"]["drill_id"], "result": "过",
                "evidence_hash": "e" * 16})

    def test_health_inventory(self):
        h = self.w.health()
        self.assertTrue(h["security_close_wired"])
        self.assertTrue(h["security_gov_wired"])  # 收口四不破
        self.assertIn("security4", h["gen_close5_layers"])
        inv = self.h("tok-user", "security", "closeout5_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(inv["result"]["close_enforce_state"], "off")
        self.assertFalse(inv["result"]["security_enforce"])
        self.assertIs(self.w.security_close.gov, self.w.security_gov)
        self.assertIs(self.w.security_close.core, self.w.security)

    def test_readiness_missing_then_ready_shared_ledger(self):
        r = self.h("tok-user", "security", "close_enforce_readiness",
                   {"expected": ["pricing:close_month"]})
        self.assertEqual(r["result"]["verdict"], "待补")
        self.assertIn("coverage", r["result"]["missing_gates"])
        self._ready()  # 政策/阈值/演练经收口二四登记, 同账可见
        r2 = self.h("tok-user", "security", "close_enforce_readiness",
                    {"expected": ["pricing:close_month"]})
        self.assertEqual(r2["result"]["verdict"], "过", r2)
        r3 = self.h("tok-user", "security", "close_enforce_readiness")
        self.assertEqual(r3["result"]["verdict"], "待补")  # 无清单不就绪

    def test_enforce_dual_approve_not_bus_enforce(self):
        denied = self.h("tok-user", "security", "close_request_enforce",
                        {"evidence_hash": "e" * 16,
                         "expected": ["pricing:close_month"]})
        self.assertFalse(denied["ok"])  # 收口面仅 admin/platform
        early = self.h("tok-admin", "security", "close_request_enforce",
                       {"evidence_hash": "e" * 16,
                        "expected": ["pricing:close_month"]})
        self.assertEqual(early["result"]["verdict"], "待补")  # 门未齐
        self.assertEqual(early["result"]["state"], "off")
        self._ready()
        req = self.h("tok-admin", "security", "close_request_enforce",
                     {"evidence_hash": "e" * 16,
                      "expected": ["pricing:close_month"],
                      "requester": "mallory"})
        self.assertEqual(req["result"]["state"], "requested")
        self.assertEqual(self.w.security_close.enforce["requested_by"],
                         "boss")  # 自报剥离, 只认令牌
        self_app = self.h("tok-admin", "security",
                          "close_approve_enforce")
        self.assertFalse(self_app["ok"])  # 自批拒
        ok = self.h("tok-plat", "security", "close_approve_enforce")
        self.assertEqual(ok["result"]["state"], "on")
        # 真接缝: 本层登记开闸不等于总线前置闸已开
        self.assertFalse(self.w.security_enforce)
        inv = self.h("tok-user", "security", "closeout5_inventory")
        self.assertEqual(inv["result"]["close_enforce_state"], "on")
        self.assertFalse(inv["result"]["security_enforce"])
        off = self.h("tok-admin", "security", "close_close_enforce")
        self.assertEqual(off["result"]["state"], "off")

    def test_policy_review_due_and_guards(self):
        self._policy()  # 批准人 platform
        due = self.h("tok-user", "security", "close_policy_review_due")
        self.assertEqual(due["result"]["unknown"],
                         ["pricing:close_month"])  # 未登记判待补
        reg = self.h("tok-admin", "security",
                     "close_register_policy_review",
                     {"target_organ": "pricing",
                      "target_action": "close_month",
                      "interval_days": 30,
                      "last_reviewed_at": time.time() - 31 * 86400})
        self.assertTrue(reg["ok"], reg)
        self.assertEqual(reg["result"]["registrar"], "boss")
        due2 = self.h("tok-user", "security", "close_policy_review_due")
        self.assertEqual(len(due2["result"]["due"]), 1)
        bad = self.h("tok-plat", "security", "close_review_policy",
                     {"target_organ": "pricing",
                      "target_action": "close_month",
                      "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"])  # 复核须异于批准人
        ok = self.h("tok-admin", "security", "close_review_policy",
                    {"target_organ": "pricing",
                     "target_action": "close_month",
                     "evidence_hash": "e" * 16})
        self.assertEqual(ok["result"]["verdict"], "过")
        due3 = self.h("tok-user", "security", "close_policy_review_due")
        self.assertEqual(due3["result"]["verdict"], "过")

    def test_postmortem_flow(self):
        d = self.h("tok-admin", "security", "evaluate",
                   {"organ": "pricing", "target_action": "refund"})
        inc = d["result"]["incident"]["incident_id"]
        gaps = self.h("tok-user", "security", "close_postmortem_gaps")
        self.assertEqual(gaps["result"]["verdict"], "过")  # 未关闭不计缺口
        early = self.h("tok-plat", "security", "close_postmortem",
                       {"incident_id": inc, "evidence_hash": "e" * 16})
        self.assertFalse(early["ok"])  # 未关闭不可复盘
        self.h("tok-admin", "security", "claim_incident",
               {"incident_id": inc})
        self.h("tok-admin", "security", "close_incident",
               {"incident_id": inc, "evidence_hash": "c" * 16})
        gaps2 = self.h("tok-user", "security", "close_postmortem_gaps")
        self.assertEqual(gaps2["result"]["missing_postmortem"], [inc])
        same = self.h("tok-admin", "security", "close_postmortem",
                      {"incident_id": inc, "evidence_hash": "e" * 16})
        self.assertFalse(same["ok"])  # 关闭人自复盘拒
        ok = self.h("tok-plat", "security", "close_postmortem",
                    {"incident_id": inc, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewer"], "platform")
        gaps3 = self.h("tok-user", "security", "close_postmortem_gaps")
        self.assertEqual(gaps3["result"]["verdict"], "过")

    def test_channel_health_and_monthly(self):
        ch = self.h("tok-user", "security", "close_channel_health")
        self.assertEqual(ch["result"]["verdict"], "待补")  # 样本不足
        self.assertNotIn("failure_rate", ch["result"])
        monthly = self.h("tok-user", "security", "close_monthly_report",
                         {"expected": ["pricing:close_month"]})
        self.assertTrue(monthly["ok"], monthly)
        self.assertIn("hash", monthly["result"])
        self.assertNotIn("payload", str(monthly["result"]["body"]))
        self.assertEqual(
            monthly["result"]["body"]["enforce_state"], "off")

    def test_handover_dual_sign(self):
        pack = self.h("tok-admin", "security", "gov_handover_pack",
                      {"expected": ["pricing:close_month"]})
        self.assertTrue(pack["ok"], pack)
        same = self.h("tok-admin", "security", "close_sign_handover",
                      {"pack": pack["result"], "incoming": "boss"})
        self.assertFalse(same["ok"])  # 双签须两位不同真人
        bad_pack = copy.deepcopy(pack["result"])
        bad_pack["body"]["policies"] = 999
        bad = self.h("tok-admin", "security", "close_sign_handover",
                     {"pack": bad_pack, "incoming": "platform"})
        self.assertFalse(bad["ok"])  # 哈希不符拒签收
        ok = self.h("tok-admin", "security", "close_sign_handover",
                    {"pack": pack["result"], "incoming": "platform",
                     "outgoing": "mallory"})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["outgoing"], "boss")  # 自报剥离
        self.assertFalse(ok["result"]["auto_claim"])

    def test_bus_enforce_exempts_close_actions(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-admin", "pricing", "sync_chase",
                        {"today": "2026-12-20"})
        self.assertFalse(denied["ok"])  # 无政策 fail-closed 承收口二
        ready = self.h("tok-user", "security",
                       "close_enforce_readiness",
                       {"expected": ["pricing:sync_chase"]})
        self.assertTrue(ready["ok"], ready)  # security 豁免前置闸
        reg = self.h("tok-admin", "security", "close_close_enforce")
        self.assertTrue(reg["ok"], reg)  # 闸下收口面仍可达

    def test_secret_scan_and_idem_and_drain(self):
        bad = self.h("tok-admin", "security", "close_request_enforce",
                     {"evidence_hash": "e" * 16,
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"])  # 秘钥值拒过总线
        self._policy()
        payload = {"target_organ": "pricing",
                   "target_action": "close_month", "interval_days": 30,
                   "last_reviewed_at": time.time()}
        a = self.h("tok-admin", "security",
                   "close_register_policy_review", payload, idem="req-5")
        b = self.h("tok-admin", "security",
                   "close_register_policy_review", payload, idem="req-5")
        self.assertEqual(a["result"], b["result"])  # 幂等不重复登记
        drain = self.h("tok-admin", "security", "close_audit_drain")
        self.assertTrue(drain["ok"], drain)
        self.assertGreaterEqual(len(drain["result"]["rows"]), 1)
        self.assertTrue(drain["result"]["rows"][0]["event_id"]
                        .startswith("security4:"))
        drain2 = self.h("tok-admin", "security", "close_audit_drain",
                        {"cursor": drain["result"]["cursor"]})
        self.assertEqual(drain2["result"]["rows"], [])  # 游标幂等
        cp = self.h("tok-admin", "security", "close_checkpoint")
        self.assertTrue(cp["ok"], cp)
        self.assertIn("hash", cp["result"]["checkpoint"])


if __name__ == "__main__":
    unittest.main()
