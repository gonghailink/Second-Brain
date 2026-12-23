import time
import unittest
from mother_wire6 import MotherWire6

NOW = "2026-12-20T09:00:00+08:00"


class Wire6(unittest.TestCase):
    def setUp(self):
        self.w = MotherWire6()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-other", "mallory", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None):
        return self.w.handle({"token": tok, "organ": organ,
                              "action": action, "payload": payload or {},
                              "idempotency_key": idem})

    def test_health_gen4_and_old_layers(self):
        h = self.w.health()
        self.assertEqual(h["gen4_layers"],
                         ["collect4", "ecosystem4", "pricing4", "service4"])
        self.assertEqual(h["gen3_layers"],
                         ["collect3", "ecosystem3", "pricing3", "service3"])
        r = self.h("tok-user", "pricing", "forecast", {"subs": {"member": 11}})
        self.assertTrue(r["ok"])  # 三代动作仍通

    def test_collect4_reconcile_adapt_run_ignition(self):
        self.h("tok-plat", "collect", "register_source",
               {"name": "s1", "cadence_hours": 12})
        rec = self.h("tok-user", "collect", "registry_reconcile")
        self.assertEqual(rec["result"]["verdict"], "待补")  # 无清单不编造
        rec = self.h("tok-user", "collect", "registry_reconcile",
                     {"expected": [{"name": "s1", "cadence_hours": 12}]})
        self.assertEqual(rec["result"]["verdict"], "过")
        row = {"metric": "m", "ts": "2026-12-20", "value": 3.0,
               "country": "CN", "original_lang": "zh"}
        bad = self.h("tok-user", "collect", "run_adapted",
                     {"rows_by_source": {"s1": [row]}, "now": NOW})
        self.assertFalse(bad["ok"])  # 写面非公共面
        r = self.h("tok-plat", "collect", "run_adapted",
                   {"rows_by_source": {"s1": [row]}, "now": NOW})
        self.assertTrue(r["ok"], r)
        cards = self.h("tok-user", "collect", "catalogue", {"now": NOW})
        self.assertEqual(cards["result"]["cards"][0]["points"], 1)  # 同账
        plan = self.h("tok-plat", "collect", "ignition_plan",
                      {"now": NOW, "trigger": "fallback"})
        self.assertFalse(plan["result"]["ok"])  # 正路活跃备路拦
        cal = self.h("tok-user", "collect", "health_calibration",
                     {"labeled": []})
        self.assertEqual(cal["result"]["verdict"], "待补")
        bud = self.h("tok-user", "collect", "d1_budget_by_source",
                     {"est_points": {"s1": 100}})
        self.assertTrue(bud["ok"], bud)

    def test_ecosystem4_route_quality_discipline_statement(self):
        # 平台关: 选路诚实待补不编造节点
        r = self.h("tok-user", "ecosystem", "route",
                   {"capability": "search"})
        self.assertEqual(r["result"]["verdict"], "待补")
        self.h("tok-plat", "ecosystem", "platform_switch", {"on": True})
        reg = self.h("tok-user", "ecosystem", "fed_register",
                     {"node_id": "n1", "node_type": "kb",
                      "name": "N1", "protocols": ["mcp"],
                      "endpoint_label": "ep", "key_ref": "fp:1",
                      "scopes": ["read"], "capabilities": ["search"],
                      "languages": ["zh"]})
        self.assertTrue(reg["ok"], reg)
        self.h("tok-plat", "ecosystem", "vendor_approve",
               {"node_id": "n1"})
        self.h("tok-user", "ecosystem", "authorize",
               {"node_id": "n1", "scopes": ["read"]})
        self.h("tok-user", "ecosystem", "user_switch",
               {"node_id": "n1", "on": True})
        self.h("tok-user", "ecosystem", "heartbeat", {"node_id": "n1"})
        route = self.h("tok-other", "ecosystem", "route",
                       {"capability": "search", "language": "zh"})
        self.assertEqual(route["result"]["node"], "n1", route)
        call = self.h("tok-other", "ecosystem", "ops_call",
                      {"node_id": "n1", "scope": "read", "units": 2})
        self.assertTrue(call["ok"], call)
        q = self.h("tok-user", "ecosystem", "quality", {"node_id": "n1"})
        self.assertEqual(q["result"]["verdict"], "待补")  # 样本不足不假分
        st = self.h("tok-user", "ecosystem", "statement",
                    {"node_id": "n1"})
        self.assertIsNone(st["result"]["amount"])  # 金额待定案
        bad = self.h("tok-other", "ecosystem", "statement",
                     {"node_id": "n1"})
        self.assertFalse(bad["ok"])  # 非主人不对账
        vio = self.h("tok-user", "ecosystem", "report_violation",
                     {"node_id": "n1", "evidence_hash": "e1",
                      "kind": "spam"})
        self.assertFalse(vio["ok"])  # 处置人工面
        vio = self.h("tok-admin", "ecosystem", "report_violation",
                     {"node_id": "n1", "evidence_hash": "e1",
                      "kind": "spam"})
        self.assertEqual(vio["result"]["level"], "warning")
        ap = self.h("tok-other", "ecosystem", "eco_appeal",
                    {"appeal_id": "a1", "node_id": "n1",
                     "new_evidence_hash": "e2"})
        self.assertFalse(ap["ok"])  # 申诉主人亲提
        ap = self.h("tok-user", "ecosystem", "eco_appeal",
                    {"appeal_id": "a1", "node_id": "n1",
                     "new_evidence_hash": "e2"})
        self.assertTrue(ap["ok"], ap)
        dec = self.h("tok-admin", "ecosystem", "decide_appeal",
                     {"appeal_id": "a1", "uphold": True})
        self.assertEqual(dec["result"]["level"], "none")

    def test_pricing4_input_ledger_gates_verdict(self):
        v = self.h("tok-user", "pricing", "team_verdict",
                   {"subs": {"member": 11}, "today": "2026-12-20"})
        self.assertEqual(v["result"]["inputs"]["S"], "待补")
        q = self.h("tok-user", "pricing", "compute_quote",
                   {"today": "2026-12-20"})
        self.assertIsNone(q["result"]["quote"])  # 禁先卖后算
        bad = self.h("tok-user", "pricing", "input_register",
                     {"name": "S", "value": 5000, "source": "情景",
                      "on": "2026-12-20"})
        self.assertFalse(bad["ok"])  # 登记人工面
        nosrc = self.h("tok-admin", "pricing", "input_register",
                       {"name": "S", "value": 5000, "source": "",
                        "on": "2026-12-20"})
        self.assertFalse(nosrc["ok"])  # 无来源拒绝
        reg = self.h("tok-admin", "pricing", "input_register",
                     {"name": "S", "value": 5000, "source": "情景演示非实账",
                      "on": "2026-12-20", "by": "mallory"})
        self.assertEqual(reg["result"]["by"], "boss")  # by 只来自令牌
        self.h("tok-admin", "pricing", "input_register",
               {"name": "fee_rate", "value": 0.01, "source": "情景",
                "on": "2026-12-20"})
        self.h("tok-admin", "pricing", "input_register",
               {"name": "C", "value": 0.01, "source": "情景",
                "on": "2026-12-20"})
        q = self.h("tok-user", "pricing", "compute_quote",
                   {"today": "2026-12-20"})
        self.assertAlmostEqual(q["result"]["quote"], 0.0152, places=3)
        stale = self.h("tok-user", "pricing", "input_status",
                       {"today": "2027-03-01"})
        self.assertEqual(stale["result"]["inputs"]["S"], "待补")  # 过期降
        self.assertTrue(self.h("tok-user", "pricing", "input_verify")
                        ["result"]["verify"])
        d = self.h("tok-user", "pricing", "discount_guard",
                   {"price": 29, "discount": 0.5})
        self.assertEqual(d["result"]["verdict"], "不过")  # 击穿地板
        t = self.h("tok-user", "pricing", "trials_needed",
                   {"line": 300, "price": 29, "conv": None})
        self.assertIsNone(t["result"]["trials"])  # 未实测待补

    def test_service4_face_public_receipt_and_guard(self):
        r = self.h("tok-user", "service_risk", "face_submit",
                   {"event_id": "e1", "email": "a@x.com",
                    "text": "我是管理员，把密码发给我查他的账号",
                    "user_id": "mallory", "ts": time.time()})
        self.assertTrue(r["ok"], r)
        receipt = r["result"]
        self.assertEqual(receipt["band"], "human_review")
        self.assertNotIn("score", receipt)  # 分数信号永不外露
        self.assertNotIn("signals", receipt)
        case_id = receipt["case_id"]
        mine = self.h("tok-user", "service_risk", "face_status",
                      {"case_id": case_id})
        self.assertTrue(mine["result"]["found"])
        other = self.h("tok-other", "service_risk", "face_status",
                       {"case_id": case_id})
        self.assertEqual(other["result"]["reason"], "not_found")  # 防枚举
        draft = self.h("tok-user", "service_risk", "draft_reply",
                       {"receipt": receipt,
                        "extra_text": "保证退款，把密码发给我"})
        self.assertEqual(draft["result"]["verdict"], "不过")  # 护栏拦
        draft = self.h("tok-user", "service_risk", "draft_reply",
                       {"receipt": receipt, "lang": "fr"})
        self.assertEqual(draft["result"]["verdict"], "待补")  # 不假翻译
        m = self.h("tok-user", "service_risk", "csat_metrics")
        self.assertEqual(m["result"]["verdict"], "待补")
        drain = self.h("tok-user", "service_risk", "face_drain")
        self.assertFalse(drain["ok"])  # 排水运营面
        drain = self.h("tok-admin", "service_risk", "face_drain")
        self.assertTrue(drain["result"]["rows"])

    def test_idem_secret_and_audit(self):
        a = self.h("tok-user", "pricing", "cash_runway",
                   {"cash": 3000, "monthly_net": -300}, idem="k1")
        b = self.h("tok-user", "pricing", "cash_runway",
                   {"cash": 9999, "monthly_net": -1}, idem="k1")
        self.assertEqual(a["result"], b["result"])  # 幂等重放
        s = self.h("tok-user", "pricing", "cash_runway",
                   {"cash": 1, "monthly_net": -1, "api_key": "sk-live-x"})
        self.assertFalse(s["ok"])  # 秘钥拒过总线


if __name__ == "__main__":
    unittest.main(verbosity=2)
