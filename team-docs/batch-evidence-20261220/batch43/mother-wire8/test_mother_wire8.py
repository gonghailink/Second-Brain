import time
import unittest
from mother_wire8 import MotherWire8

NOW = "2026-12-20T09:00:00+08:00"


class Wire8(unittest.TestCase):
    def setUp(self):
        self.w = MotherWire8()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-other", "mallory", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None):
        return self.w.handle({"token": tok, "organ": organ,
                              "action": action, "payload": payload or {},
                              "idempotency_key": idem})

    def test_health_gen6_and_old_layers(self):
        h = self.w.health()
        self.assertEqual(h["gen6_layers"],
                         ["collect6", "ecosystem6", "pricing6", "service6"])
        self.assertEqual(h["gen5_layers"],
                         ["collect5", "ecosystem5", "pricing5", "service5"])
        r = self.h("tok-user", "pricing", "close_month",
                   {"subs": {"member": 11}, "today": "2026-12-20"})
        self.assertTrue(r["ok"])  # 五代动作仍通
        self.assertEqual(r["result"]["operating"], "过")

    def test_collect6_double_review_activate_run_public_retire(self):
        app = self.h("tok-user", "collect", "apply_source",
                     {"spec": {"name": "s6", "cadence_hours": 12,
                               "door": "official_api", "category": "cat01",
                               "key_ref": "fp:6"},
                      "applicant": "mallory", "now": NOW})
        self.assertTrue(app["result"]["ok"], app)
        app_id = app["result"]["id"]
        bad = self.h("tok-user", "collect", "review_source",
                     {"app_id": app_id, "aspect": "legality",
                      "approve": True})
        self.assertFalse(bad["ok"])  # 双审人工面
        one = self.h("tok-admin", "collect", "review_source",
                     {"app_id": app_id, "aspect": "legality",
                      "approve": True})
        self.assertEqual(one["result"]["status"], "pending")
        same = self.h("tok-admin", "collect", "review_source",
                      {"app_id": app_id, "aspect": "value",
                       "approve": True})
        self.assertFalse(same["result"]["ok"])  # 两道审须不同人
        two = self.h("tok-plat", "collect", "review_source",
                     {"app_id": app_id, "aspect": "value", "approve": True})
        self.assertEqual(two["result"]["status"], "registered_disabled")
        board = self.h("tok-user", "collect", "public_board", {"now": NOW})
        self.assertEqual(board["result"]["rows"][0]["source"], "s6")
        self.assertNotIn("key_ref", str(board["result"]))  # 公开面脱敏
        act = self.h("tok-admin", "collect", "activate_source",
                     {"name": "s6"})
        self.assertTrue(act["result"]["enabled"])  # 登记不等于开通
        row = {"metric": "m", "ts": "2026-12-20", "value": 3.0,
               "country": "CN", "original_lang": "zh"}
        run = self.h("tok-plat", "collect", "collect6_run",
                     {"rows_by_source": {"s6": [row]}, "now": NOW})
        self.assertTrue(run["ok"], run)
        cards = self.h("tok-user", "collect", "catalogue", {"now": NOW})
        self.assertEqual(cards["result"]["cards"][0]["points"], 1)  # 同账
        no_rep = self.h("tok-admin", "collect", "retire_source",
                        {"name": "s6"})
        self.assertFalse(no_rep["result"]["ok"])  # 无替代无证据不许退
        ret = self.h("tok-admin", "collect", "retire_source",
                     {"name": "s6", "accept_gap_evidence": "人工接受缺口"})
        self.assertTrue(ret["result"]["retired"])
        plan = self.h("tok-user", "collect", "coverage_plan", {"now": NOW})
        self.assertEqual(plan["result"]["retired_sources"], ["s6"])
        self.assertTrue(self.h("tok-admin", "collect", "collect6_verify")
                        ["result"]["verify"])

    def test_ecosystem6_public_shadow_policy(self):
        pub = self.h("tok-user", "ecosystem", "public_catalogue")
        self.assertEqual(pub["result"]["verdict"], "待补")  # 平台关诚实空
        self.assertFalse(pub["result"]["platform_on"])
        # 五代入驻双审登记两节点, 六代影子同账对照
        for app_id, node in (("app1", "n1"), ("app2", "n2")):
            self.h("tok-user", "ecosystem", "submit_application",
                   {"app_id": app_id, "node_id": node, "node_type": "kb",
                    "name": node.upper(), "protocols": ["mcp"],
                    "endpoint_label": "ep", "key_ref": "fp:1",
                    "scopes": ["read"], "capabilities": ["search"],
                    "languages": ["zh"]})
            self.h("tok-admin", "ecosystem", "review_application",
                   {"app_id": app_id, "lane": "capability", "approve": True})
            self.h("tok-plat", "ecosystem", "review_application",
                   {"app_id": app_id, "lane": "compliance", "approve": True})
        bad = self.h("tok-user", "ecosystem", "open_shadow",
                     {"shadow_id": "sh1", "incumbent": "n1",
                      "candidate": "n2", "capability": "search"})
        self.assertFalse(bad["ok"])  # 影子治理人工面
        opened = self.h("tok-admin", "ecosystem", "open_shadow",
                        {"shadow_id": "sh1", "incumbent": "n1",
                         "candidate": "n2", "capability": "search"})
        self.assertEqual(opened["result"]["shadow_id"], "sh1")
        verdict = self.h("tok-user", "ecosystem", "shadow_verdict",
                         {"shadow_id": "sh1"})
        self.assertEqual(verdict["result"]["verdict"], "待补")  # 样本不足
        for _ in range(5):
            self.h("tok-admin", "ecosystem", "record_shadow",
                   {"shadow_id": "sh1", "side": "incumbent",
                    "outcome": "fail"})
            self.h("tok-admin", "ecosystem", "record_shadow",
                   {"shadow_id": "sh1", "side": "candidate",
                    "outcome": "ok"})
        verdict = self.h("tok-user", "ecosystem", "shadow_verdict",
                         {"shadow_id": "sh1"})
        self.assertEqual(verdict["result"]["recommendation"],
                         "promote_candidate")  # 只建议不切流
        decide = self.h("tok-admin", "ecosystem", "decide_shadow",
                        {"shadow_id": "sh1", "promote": True,
                         "evidence_hash": "ev1", "decider": "mallory"})
        self.assertEqual(decide["result"]["status"], "decided")
        prop = self.h("tok-admin", "ecosystem", "propose_policy",
                      {"policy_id": "pol1", "kind": "quota",
                       "change_hash": "ch1", "proposer": "mallory"})
        self.assertEqual(prop["result"]["policy_id"], "pol1")
        self_appr = self.h("tok-admin", "ecosystem", "decide_policy",
                           {"policy_id": "pol1", "approve": True})
        self.assertFalse(self_appr["ok"])  # 自批拒绝
        appr = self.h("tok-plat", "ecosystem", "decide_policy",
                      {"policy_id": "pol1", "approve": True})
        self.assertEqual(appr["result"]["version"], 2)
        rep = self.h("tok-user", "ecosystem", "transparency_report")
        self.assertIsNone(rep["result"]["amount"])  # 金额待定案
        duty = self.h("tok-admin", "ecosystem", "eco_set_duty",
                      {"on_duty": True})
        self.assertEqual(duty["result"]["on_duty"], ["boss"])
        self.assertTrue(self.h("tok-admin", "ecosystem", "eco6_verify")
                        ["result"]["verify"])

    def test_pricing6_archive_trend_alerts_price(self):
        bad = self.h("tok-user", "pricing", "close_and_archive",
                     {"month": "2026-12", "subs": {"member": 11},
                      "today": "2026-12-20"})
        self.assertFalse(bad["ok"])  # 归档人工面
        pack = self.h("tok-admin", "pricing", "close_and_archive",
                      {"month": "2026-12", "subs": {"member": 11},
                       "today": "2026-12-20"})
        self.assertEqual(pack["result"]["operating"], "过")
        self.assertEqual(pack["result"]["team"], "待补")  # S 未登记
        self.assertEqual(pack["result"]["version"], 1)
        again = self.h("tok-admin", "pricing", "close_and_archive",
                       {"month": "2026-12", "subs": {"member": 11},
                        "today": "2026-12-20"})
        self.assertEqual(again["result"]["version"], 2)  # 旧版不覆盖
        trend = self.h("tok-user", "pricing", "close_trend")
        self.assertEqual(trend["result"]["verdict"], "待补")  # 月<2
        opened = self.h("tok-admin", "pricing", "raise_alert_cases",
                        {"pack": pack["result"]})
        self.assertTrue(opened["result"]["opened"])
        dup = self.h("tok-admin", "pricing", "raise_alert_cases",
                     {"pack": pack["result"]})
        self.assertEqual(dup["result"]["opened"], [])  # 未结去重
        case_id = opened["result"]["opened"][0]
        claim = self.h("tok-admin", "pricing", "claim_alert_case",
                       {"case_id": case_id})
        self.assertEqual(claim["result"]["assignee"], "boss")
        noev = self.h("tok-admin", "pricing", "close_alert_case",
                      {"case_id": case_id, "evidence_hash": ""})
        self.assertFalse(noev["ok"])  # 关闭须证据哈希
        other = self.h("tok-plat", "pricing", "close_alert_case",
                       {"case_id": case_id, "evidence_hash": "ev"})
        self.assertFalse(other["ok"])  # 只有认领人可关闭
        closed = self.h("tok-admin", "pricing", "close_alert_case",
                        {"case_id": case_id, "evidence_hash": "ev"})
        self.assertEqual(closed["result"]["status"], "closed")
        prop = self.h("tok-admin", "pricing", "propose_price",
                      {"plan": "member", "new_price": 39,
                       "reason_hash": "r1", "by": "mallory"})
        self.assertEqual(prop["result"]["by"], "boss")  # by 只来自令牌
        self_appr = self.h("tok-admin", "pricing", "approve_price",
                           {"pid": prop["result"]["pid"]})
        self.assertFalse(self_appr["ok"])  # 自批拒绝
        appr = self.h("tok-plat", "pricing", "approve_price",
                      {"pid": prop["result"]["pid"]})
        self.assertEqual(appr["result"]["registered_version"], 2)
        self.assertTrue(self.h("tok-admin", "pricing", "pricing6_verify")
                        ["result"]["verify"])

    def test_service6_shift_template_draft_report(self):
        self.h("tok-admin", "service_risk", "register_operator",
               {"operator": "op1", "langs": ["zh"]})
        self.h("tok-admin", "service_risk", "register_operator",
               {"operator": "op2", "langs": ["zh"]})
        bad = self.h("tok-user", "service_risk", "add_shift",
                     {"operator": "op1", "start": 0, "end": 3600})
        self.assertFalse(bad["ok"])  # 排班人工面
        shift = self.h("tok-admin", "service_risk", "add_shift",
                       {"operator": "op1", "start": 0, "end": 3600})
        self.assertEqual(shift["result"]["operator"], "op1")
        overlap = self.h("tok-admin", "service_risk", "add_shift",
                         {"operator": "op1", "start": 100, "end": 200})
        self.assertFalse(overlap["ok"])  # 同人重叠拒
        on = self.h("tok-user", "service_risk", "on_duty_at", {"now": 100})
        self.assertEqual(on["result"]["on_shift"], ["op1"])
        gaps = self.h("tok-admin", "service_risk", "coverage_gaps",
                      {"window_start": 0, "window_end": 7200})
        self.assertEqual(gaps["result"]["verdict"], "待补")
        self.assertFalse(gaps["result"]["auto_schedule"])
        lang = self.h("tok-user", "service_risk", "register_lang",
                      {"lang": "fr", "user_id": "mallory"})
        self.assertEqual(lang["result"]["user_id"], "alice")
        r = self.h("tok-user", "service_risk", "face_submit",
                   {"event_id": "e6", "email": "a@x.com",
                    "text": "线图打不开了", "ts": time.time()})
        receipt = r["result"]
        draft = self.h("tok-user", "service_risk", "service6_draft",
                       {"receipt": receipt})
        self.assertEqual(draft["result"]["verdict"], "待补")  # 不假翻译
        prop = self.h("tok-admin", "service_risk", "propose_template",
                      {"lang": "fr",
                       "received_text": "Votre ticket est bien recu.",
                       "human_review_text": "En verification humaine.",
                       "proposer": "mallory"})
        key = prop["result"]["proposal"]
        self_appr = self.h("tok-admin", "service_risk", "approve_template",
                           {"proposal": key})
        self.assertFalse(self_appr["ok"])  # 自批拒绝
        appr = self.h("tok-plat", "service_risk", "approve_template",
                      {"proposal": key})
        self.assertIn("fr", appr["result"]["ready_langs"])
        draft = self.h("tok-user", "service_risk", "service6_draft",
                       {"receipt": receipt})
        self.assertEqual(draft["result"]["verdict"], "过")
        self.assertEqual(draft["result"]["lang"], "fr")
        health = self.h("tok-user", "service_risk", "channel_health")
        self.assertEqual(health["result"]["verdict"], "待补")  # 样本不足
        cap = self.h("tok-user", "service_risk", "capacity_budget")
        self.assertEqual(cap["result"]["verdict"], "待补")  # 缺假设不编造
        rep = self.h("tok-admin", "service_risk", "service_daily_report",
                     {"now": 100})
        self.assertEqual(rep["result"]["on_shift"], ["op1"])
        self.assertFalse(rep["result"]["ai_final_money"])
        self.assertTrue(self.h("tok-admin", "service_risk",
                               "service6_verify")["result"]["verify"])

    def test_idem_secret_and_checkpoint_gate(self):
        a = self.h("tok-user", "pricing", "close_trend", idem="k8")
        b = self.h("tok-user", "pricing", "close_trend", idem="k8")
        self.assertEqual(a["result"], b["result"])  # 幂等重放
        bad = self.h("tok-user", "collect", "public_board",
                     {"now": NOW, "api_key": "sk-live-x"})
        self.assertFalse(bad["ok"])  # 秘钥值拒过总线
        ck = self.h("tok-user", "pricing", "pricing6_checkpoint")
        self.assertFalse(ck["ok"])  # 检查点人工面, 恢复不走总线
        drain = self.h("tok-admin", "ecosystem", "eco6_audit_drain")
        self.assertTrue(drain["ok"], drain)


if __name__ == "__main__":
    unittest.main()
