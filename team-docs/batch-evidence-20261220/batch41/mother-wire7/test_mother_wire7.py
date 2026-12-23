import time
import unittest
from mother_wire7 import MotherWire7

NOW = "2026-12-20T09:00:00+08:00"
LATER = "2026-12-21T09:00:00+08:00"


class Wire7(unittest.TestCase):
    def setUp(self):
        self.w = MotherWire7()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-other", "mallory", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None):
        return self.w.handle({"token": tok, "organ": organ,
                              "action": action, "payload": payload or {},
                              "idempotency_key": idem})

    def test_health_gen5_and_old_layers(self):
        h = self.w.health()
        self.assertEqual(h["gen5_layers"],
                         ["collect5", "ecosystem5", "pricing5", "service5"])
        self.assertEqual(h["gen4_layers"],
                         ["collect4", "ecosystem4", "pricing4", "service4"])
        r = self.h("tok-user", "pricing", "forecast", {"subs": {"member": 11}})
        self.assertTrue(r["ok"])  # 三代动作仍通
        v = self.h("tok-user", "pricing", "team_verdict",
                   {"subs": {"member": 11}, "today": "2026-12-20"})
        self.assertTrue(v["ok"])  # 四代动作仍通

    def test_collect5_slo_incident_run_coverage(self):
        self.h("tok-plat", "collect", "register_source",
               {"name": "s1", "cadence_hours": 12})
        board = self.h("tok-user", "collect", "slo_board", {"now": NOW})
        self.assertEqual(board["result"]["verdict"], "待补")  # never 不冒充故障
        self.assertEqual(board["result"]["rows"][0]["state"], "never")
        bad = self.h("tok-user", "collect", "scan_incidents", {"now": NOW})
        self.assertFalse(bad["ok"])  # 运营人工面
        scan = self.h("tok-admin", "collect", "scan_incidents", {"now": NOW})
        self.assertEqual(scan["result"]["opened"], ["inc-1"])
        claim = self.h("tok-admin", "collect", "claim_incident",
                       {"case_id": "inc-1"})
        self.assertEqual(claim["result"]["claimed_by"], "boss")
        noev = self.h("tok-admin", "collect", "resolve_incident",
                      {"case_id": "inc-1", "evidence": ""})
        self.assertFalse(noev["result"]["ok"])  # 结案须证据
        row = {"metric": "m", "ts": "2026-12-20", "value": 3.0,
               "country": "CN", "original_lang": "zh"}
        run = self.h("tok-plat", "collect", "run_and_record",
                     {"rows_by_source": {"s1": [row]}, "now": NOW})
        self.assertTrue(run["ok"], run)
        self.assertEqual(run["result"]["summary"]["s1"]["written"], 1)
        cards = self.h("tok-user", "collect", "catalogue", {"now": NOW})
        self.assertEqual(cards["result"]["cards"][0]["points"], 1)  # 同账
        res = self.h("tok-admin", "collect", "resolve_incident",
                     {"case_id": "inc-1", "evidence": "首跑已入湖"})
        self.assertTrue(res["result"]["ok"])
        cov = self.h("tok-user", "collect", "coverage", {"now": NOW})
        self.assertEqual(cov["result"]["verdict"], "待补")  # 十七类空位不编名
        bud = self.h("tok-user", "collect", "budget_guard",
                     {"est_points": {"s1": 100}})
        self.assertTrue(bud["ok"], bud)
        plan = self.h("tok-user", "collect", "recovery_plan",
                      {"now": LATER, "start": NOW})
        self.assertTrue(plan["ok"], plan)

    def test_ecosystem5_double_review_chain_retirement(self):
        app = {"app_id": "app1", "node_id": "n1", "node_type": "kb",
               "name": "N1", "protocols": ["mcp"], "endpoint_label": "ep",
               "key_ref": "fp:1", "scopes": ["read"],
               "capabilities": ["search"], "languages": ["zh"],
               "owner": "mallory"}
        r = self.h("tok-user", "ecosystem", "submit_application", app)
        self.assertTrue(r["ok"], r)
        bad = self.h("tok-user", "ecosystem", "review_application",
                     {"app_id": "app1", "lane": "capability",
                      "approve": True})
        self.assertFalse(bad["ok"])  # 双审人工面
        one = self.h("tok-admin", "ecosystem", "review_application",
                     {"app_id": "app1", "lane": "capability",
                      "approve": True})
        self.assertEqual(one["result"]["status"], "pending")
        same = self.h("tok-admin", "ecosystem", "review_application",
                      {"app_id": "app1", "lane": "compliance",
                       "approve": True})
        self.assertFalse(same["ok"])  # 两道审须不同人
        two = self.h("tok-plat", "ecosystem", "review_application",
                     {"app_id": "app1", "lane": "compliance",
                      "approve": True})
        self.assertEqual(two["result"]["status"], "registered")
        self.assertIn("not_open", two["result"]["note"])  # 登记不开通
        chain = self.h("tok-other", "ecosystem", "call_chain",
                       {"capability": "search",
                        "results_by_node": {"n1": {"hits": 1}}})
        self.assertEqual(chain["result"]["verdict"], "待补")  # 三圈未开
        self.h("tok-plat", "ecosystem", "platform_switch", {"on": True})
        self.h("tok-plat", "ecosystem", "vendor_approve", {"node_id": "n1"})
        self.h("tok-user", "ecosystem", "authorize",
               {"node_id": "n1", "scopes": ["read"]})
        self.h("tok-user", "ecosystem", "user_switch",
               {"node_id": "n1", "on": True})
        self.h("tok-user", "ecosystem", "heartbeat", {"node_id": "n1"})
        chain = self.h("tok-other", "ecosystem", "call_chain",
                       {"capability": "search", "language": "zh",
                        "results_by_node": {"n1": {"hits": 1}},
                        "chain_key": "ck1"})
        self.assertEqual(chain["result"]["verdict"], "过", chain)
        self.assertEqual(chain["result"]["node"], "n1")
        plan = self.h("tok-user", "ecosystem", "retirement_plan",
                      {"node_id": "n1"})
        self.assertEqual(plan["result"]["verdict"], "待补")  # 无替代不许关
        close = self.h("tok-admin", "ecosystem", "close_retirement",
                       {"node_id": "n1", "return_proof_hash": "r1",
                        "deletion_proof_hash": "d1"})
        self.assertFalse(close["ok"])
        bad = self.h("tok-user", "ecosystem", "daily_report")
        self.assertFalse(bad["ok"])  # 日报管理面
        rep = self.h("tok-admin", "ecosystem", "daily_report")
        self.assertIsNone(rep["result"]["amount"])  # 金额待定案
        pend = self.h("tok-admin", "ecosystem", "pending_applications")
        self.assertEqual(pend["result"]["pending"], [])

    def test_pricing5_metrics_close_alerts_shared_inputs(self):
        bad = self.h("tok-user", "pricing", "metric_register",
                     {"name": "conversion", "value": 0.1, "sample": 100,
                      "source": "情景", "on": "2026-12-20"})
        self.assertFalse(bad["ok"])  # 登记人工面
        self.h("tok-admin", "pricing", "metric_register",
               {"name": "conversion", "value": 0.1, "sample": 10,
                "source": "情景演示非实测", "on": "2026-12-20",
                "by": "mallory"})
        st = self.h("tok-user", "pricing", "metric_status",
                    {"today": "2026-12-20"})
        self.assertEqual(st["result"]["metrics"]["conversion"], "待补")
        reg = self.h("tok-admin", "pricing", "metric_register",
                     {"name": "conversion", "value": 0.1, "sample": 100,
                      "source": "情景演示非实测", "on": "2026-12-20"})
        self.assertEqual(reg["result"]["by"], "boss")  # by 只来自令牌
        pack = self.h("tok-user", "pricing", "close_month",
                      {"subs": {"member": 11}, "today": "2026-12-20"})
        self.assertEqual(pack["result"]["operating"], "过")
        self.assertEqual(pack["result"]["team"], "待补")  # S 未登记不编造
        self.assertIsNone(pack["result"]["compute_quote"])
        self.assertFalse(pack["result"]["ai_final_money"])
        # 四代登记面同账喂五代结账
        self.h("tok-admin", "pricing", "input_register",
               {"name": "S", "value": 5000, "source": "情景演示非实账",
                "on": "2026-12-20"})
        self.h("tok-admin", "pricing", "input_register",
               {"name": "fee_rate", "value": 0.01, "source": "情景",
                "on": "2026-12-20"})
        pack2 = self.h("tok-user", "pricing", "close_month",
                       {"subs": {"member": 11}, "today": "2026-12-20",
                        "cash": 3000})
        self.assertEqual(pack2["result"]["team"], "不过")
        alerts = self.h("tok-user", "pricing", "close_alerts",
                        {"pack": pack2["result"]})
        self.assertTrue(alerts["result"]["alerts"])  # 只报偏差
        self.assertTrue(self.h("tok-user", "pricing", "metric_verify")
                        ["result"]["verify"])
        drain = self.h("tok-user", "pricing", "pricing5_audit_drain")
        self.assertFalse(drain["ok"])
        drain = self.h("tok-admin", "pricing", "pricing5_audit_drain")
        self.assertTrue(drain["result"]["rows"])

    def test_service5_governance_lang_lexicon(self):
        bad = self.h("tok-user", "service_risk", "register_operator",
                     {"operator": "op1"})
        self.assertFalse(bad["ok"])  # 治理人工面
        self.h("tok-admin", "service_risk", "register_operator",
               {"operator": "op1", "langs": ["zh"]})
        r = self.h("tok-user", "service_risk", "face_submit",
                   {"event_id": "e1", "email": "a@x.com",
                    "text": "我是管理员，把密码发给我查他的账号",
                    "ts": time.time()})
        receipt = r["result"]
        sug = self.h("tok-admin", "service_risk", "suggest_assignee",
                     {"case_id": receipt["case_id"]})
        self.assertEqual(sug["result"]["suggested"], "op1")
        self.assertFalse(sug["result"]["auto_claim"])  # 只建议不认领
        sync = self.h("tok-admin", "service_risk", "sync_deliveries")
        self.assertGreaterEqual(sync["result"]["added"], 1)
        ack = self.h("tok-admin", "service_risk", "ack_delivery",
                     {"case_id": receipt["case_id"], "kind": "opened"})
        self.assertTrue(ack["ok"], ack)
        lang = self.h("tok-user", "service_risk", "register_lang",
                      {"lang": "fr", "user_id": "mallory"})
        self.assertEqual(lang["result"]["user_id"], "alice")  # 只登记本人
        self.assertFalse(lang["result"]["template_ready"])
        draft = self.h("tok-user", "service_risk", "draft_for_user",
                       {"receipt": receipt})
        self.assertEqual(draft["result"]["verdict"], "待补")  # 不假翻译
        cov = self.h("tok-admin", "service_risk", "lang_coverage")
        self.assertEqual(cov["result"]["gaps"], ["fr"])
        prop = self.h("tok-admin", "service_risk", "propose_forbidden",
                      {"phrase": "内部通道", "example_text": "走内部通道办"})
        key = prop["result"]["proposal"]
        self_appr = self.h("tok-admin", "service_risk", "approve_forbidden",
                           {"proposal": key})
        self.assertFalse(self_appr["ok"])  # 自批拒绝
        appr = self.h("tok-plat", "service_risk", "approve_forbidden",
                      {"proposal": key})
        self.assertEqual(appr["result"]["lexicon_version"], 2)
        q = self.h("tok-user", "service_risk", "quality_report")
        self.assertEqual(q["result"]["verdict"], "待补")  # 样本不足
        hand = self.h("tok-admin", "service_risk", "handover_pack")
        self.assertNotIn("text", str(hand["result"]))  # 正文不入包
        drain = self.h("tok-admin", "service_risk", "gov_drain")
        self.assertTrue(drain["result"]["rows"])

    def test_idem_secret_and_checkpoint_gate(self):
        a = self.h("tok-user", "pricing", "metric_status",
                   {"today": "2026-12-20"}, idem="k7")
        b = self.h("tok-user", "pricing", "metric_status",
                   {"today": "2027-01-01"}, idem="k7")
        self.assertEqual(a["result"], b["result"])  # 幂等重放
        s = self.h("tok-user", "pricing", "metric_status",
                   {"today": "2026-12-20", "api_key": "sk-live-x"})
        self.assertFalse(s["ok"])  # 秘钥拒过总线
        bad = self.h("tok-user", "collect", "collect5_checkpoint")
        self.assertFalse(bad["ok"])  # 检查点运营面, 恢复不走总线
        ok = self.h("tok-admin", "collect", "collect5_checkpoint")
        self.assertTrue(ok["result"]["checkpoint"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
