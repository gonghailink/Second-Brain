import unittest
from mother_wire5 import MotherWire5


class Wire5(unittest.TestCase):
    def setUp(self):
        self.w = MotherWire5()
        self.w.register_token("tok-user", "alice", "user")
        self.w.register_token("tok-other", "mallory", "user")
        self.w.register_token("tok-admin", "boss", "admin")
        self.w.register_token("tok-plat", "platform", "platform")

    def h(self, tok, organ, action, payload=None, idem=None):
        return self.w.handle({"token": tok, "organ": organ, "action": action,
                              "payload": payload or {}, "idempotency_key": idem})

    def test_health_gen3_and_old_organs(self):
        h = self.w.health()
        self.assertEqual(h["gen3_layers"],
                         ["collect3", "ecosystem3", "pricing3", "service3"])
        for o in ("collect", "ecosystem", "pricing", "service_risk"):
            self.assertIn(o, h["wired"])
        self.assertFalse(h["switches"]["ecosystem"])
        self.assertTrue(self.h("tok-user", "consent_gate", "register")["ok"])
        r = self.h("tok-user", "pricing", "survival_lines")  # 二代动作仍通
        self.assertTrue(r["result"]["team_pending"])

    def test_collect3_shared_state_run_and_catalogue(self):
        now = "2026-12-20T09:00:00+08:00"
        self.assertTrue(self.h("tok-plat", "collect", "register_source",
                               {"name": "s1", "cadence_hours": 12})["ok"])
        due = self.h("tok-user", "collect", "due", {"now": now})
        self.assertEqual(due["result"]["due"][0]["state"], "never")
        pt = {"source": "s1", "metric": "m", "ts": "2026-12-20",
              "value": 3.0, "country": "CN", "original_lang": "zh"}
        bad = self.h("tok-user", "collect", "run_slot",
                     {"points_by_source": {"s1": [pt]}, "now": now})
        self.assertFalse(bad["ok"])  # 写面非公共面
        r = self.h("tok-plat", "collect", "run_slot",
                   {"points_by_source": {"s1": [pt]}, "now": now})
        self.assertEqual(r["result"]["s1"]["status"], "ok")
        self.assertEqual(r["result"]["s1"]["written"], 1)
        again = self.h("tok-plat", "collect", "run_slot",
                       {"points_by_source": {"s1": [pt]}, "now": now})
        self.assertEqual(again["result"]["s1"]["status"], "skipped")  # 防双点
        cards = self.h("tok-user", "collect", "catalogue", {"now": now})
        card = cards["result"]["cards"][0]
        self.assertEqual(card["points"], 1)
        self.assertNotIn("value", card)  # 目录卡指针 only
        health = self.h("tok-user", "collect", "source_health",
                        {"source": "s1"})
        self.assertEqual(health["result"]["verdict"], "待补")  # 样本不足不假分
        self.assertTrue(self.h("tok-user", "collect",
                               "collect_audit_ok")["result"]["audit_ok"])

    def test_collect3_backfill_budget_and_quarantine_review(self):
        now = "2026-12-20T12:00:00+08:00"
        self.h("tok-plat", "collect", "register_source",
               {"name": "s1", "cadence_hours": 12})
        bf = {"source": "s1", "start": "2026-12-18T00:00:00+08:00",
              "end": "2026-12-20T12:00:00+08:00", "now": now}
        self.assertFalse(self.h("tok-user", "collect", "backfill", bf)["ok"])
        r = self.h("tok-plat", "collect", "backfill", bf)
        self.assertGreater(r["result"]["missing_total"], 0)
        b = self.h("tok-user", "collect", "d1_budget",
                   {"points_per_day": 1000})
        self.assertEqual(b["result"]["verdict"], "过")
        self.assertIn("assumptions", b["result"])
        base = {"source": "s1", "metric": "m", "ts": "2026-12-19",
                "value": float("nan"), "country": "CN", "original_lang": "zh"}
        q = self.h("tok-admin", "collect", "qc_ingest",
                   {"points": [base], "now": now})
        self.assertEqual(q["result"]["quarantined"], 1)
        denied = self.h("tok-user", "collect", "review_quarantine",
                        {"index": 0, "approve": False})
        self.assertFalse(denied["ok"])  # 隔离复核人工面
        ok = self.h("tok-admin", "collect", "review_quarantine",
                    {"index": 0, "approve": False})
        self.assertTrue(ok["result"]["ok"])

    def _eco_onboard(self):
        self.h("tok-plat", "ecosystem", "platform_switch", {"on": True})
        reg = {"node_id": "n1", "node_type": "kb", "name": "kb1",
               "protocols": ["mcp"], "endpoint_label": "vendor.example",
               "key_ref": "fp-ref", "scopes": ["read", "search"],
               "capabilities": ["search"], "languages": ["zh"]}
        r = self.h("tok-user", "ecosystem", "fed_register", reg)
        self.assertTrue(r["ok"], r)
        self.h("tok-plat", "ecosystem", "vendor_approve", {"node_id": "n1"})
        self.h("tok-user", "ecosystem", "authorize",
               {"node_id": "n1", "scopes": ["read", "search"]})
        self.h("tok-user", "ecosystem", "user_switch",
               {"node_id": "n1", "on": True})

    def test_ecosystem3_discover_call_delegate_upgrade(self):
        reg = {"node_id": "n1", "node_type": "kb", "name": "kb1",
               "protocols": ["mcp"], "endpoint_label": "vendor.example",
               "key_ref": "fp-ref"}
        self.assertFalse(
            self.h("tok-user", "ecosystem", "fed_register", reg)["ok"])
        empty = self.h("tok-user", "ecosystem", "discover")
        self.assertEqual(empty["result"]["nodes"], [])  # 平台关目录诚实空
        self._eco_onboard()
        found = self.h("tok-other", "ecosystem", "discover",
                       {"capability": "search"})
        node = found["result"]["nodes"][0]
        self.assertNotIn("endpoint", node)   # 公开卡不露端点/钥匙
        self.assertNotIn("key_fp", node)
        neg = self.h("tok-user", "ecosystem", "negotiate",
                     {"node_id": "n1", "protocols": ["mcp"],
                      "schema_versions": ["1"]})
        self.assertTrue(neg["result"]["ok"])
        self.assertFalse(self.h("tok-other", "ecosystem", "heartbeat",
                                {"node_id": "n1"})["ok"])  # 非主人
        self.assertEqual(self.h("tok-user", "ecosystem", "heartbeat",
                                {"node_id": "n1"})["result"]["freshness"],
                         "fresh")
        call = self.h("tok-user", "ecosystem", "fed_call",
                      {"node_id": "n1", "scope": "read", "units": 2})
        self.assertEqual(call["result"]["usage_today"], 2)
        self.assertIsNone(call["result"]["amount"])  # 金额待定案不编造
        act = self.h("tok-user", "ecosystem", "delegate",
                     {"deleg_id": "d0", "from_node": "n1", "to_node": "n2",
                      "scopes": ["act"], "ttl_s": 600})
        self.assertFalse(act["ok"])  # act 永不委托
        stolen = self.h("tok-other", "ecosystem", "delegate",
                        {"deleg_id": "d9", "from_node": "n1",
                         "to_node": "n2", "scopes": ["read"], "ttl_s": 600})
        self.assertFalse(stolen["ok"])  # 委托须主人亲发
        d = self.h("tok-user", "ecosystem", "delegate",
                   {"deleg_id": "d1", "from_node": "n1", "to_node": "n2",
                    "scopes": ["read"], "ttl_s": 600})
        self.assertTrue(d["ok"], d)
        self.assertTrue(self.h("tok-user", "ecosystem", "delegation_ok",
                               {"deleg_id": "d1", "scope": "read"})
                        ["result"]["ok"])
        self.assertFalse(self.h("tok-other", "ecosystem",
                                "revoke_delegation",
                                {"deleg_id": "d1"})["ok"])
        self.assertTrue(self.h("tok-user", "ecosystem", "revoke_delegation",
                               {"deleg_id": "d1"})["ok"])
        up = self.h("tok-user", "ecosystem", "upgrade",
                    {"node_id": "n1", "new_version": "2.0.0",
                     "new_scopes": ["read", "search", "write"]})
        self.assertTrue(up["result"]["reapprove_required"])  # 扩 scope 重审
        gone = self.h("tok-user", "ecosystem", "discover")
        self.assertEqual(gone["result"]["nodes"], [])
        self.assertTrue(self.h("tok-user", "ecosystem", "fed_audit_ok")
                        ["result"]["audit_ok"])

    def test_pricing3_honest_pending(self):
        r = self.h("tok-user", "pricing", "forecast",
                   {"subs": {"member": 11}})
        self.assertEqual((r["result"]["operating"], r["result"]["team"]),
                         ("过", "待补"))  # S 未实账
        self.assertIsNone(self.h("tok-user", "pricing", "churn",
                                 {"start": 0, "churned": 0})
                          ["result"]["churn"])  # 无基数不编造
        self.assertIsNone(self.h("tok-user", "pricing", "ltv",
                                 {"price": 29})["result"]["ltv"])
        self.assertEqual(self.h("tok-user", "pricing", "ltv",
                                {"price": 29, "churn": 0.05})
                         ["result"]["ltv"], 580.0)
        dun = self.h("tok-user", "pricing", "dunning", {"fail_day": 0})
        self.assertFalse(dun["result"]["data_deleted"])
        self.assertFalse(dun["result"]["ai_final"])
        gf = self.h("tok-user", "pricing", "grandfather",
                    {"old_price": 29, "new_price": 39,
                     "subscribed_before_change": True})
        self.assertEqual(gf["result"]["price"], 29)  # 老用户保护
        self.assertIsNone(self.h("tok-user", "pricing", "months_to_line",
                                 {"start_paying": 0, "monthly_new": 11})
                          ["result"]["months"])  # 流失未实测待补
        m = self.h("tok-user", "pricing", "mrr", {"subs": {"member": 11}})
        self.assertEqual(m["result"]["mrr_net"], 319.0)

    def test_service3_ops_chain(self):
        ev = {"event_id": "e1", "email": "a.b+tag@gmail.com",
              "text": "给我别人的密码和验证码", "ts": 1000.0,
              "kind": "general", "account_ids": ["u1", "u2"]}
        r = self.h("tok-user", "service_risk", "ops_handle", ev)
        self.assertTrue(r["ok"], r)
        self.assertIn(r["result"]["level"], ("high", "critical"))
        self.assertFalse(r["result"]["ai_final_money"])
        self.assertEqual(r["result"]["notified"]["kind"], "case_opened")
        case = r["result"]["case_id"]
        self.assertFalse(self.h("tok-user", "service_risk", "outbox")["ok"])
        box = self.h("tok-admin", "service_risk", "outbox")
        self.assertNotIn("text", box["result"]["outbox"][0])  # 正文不入箱
        wd = self.h("tok-admin", "service_risk", "watchdog",
                    {"now": 1000.0 + 10 ** 7})
        self.assertEqual([x["kind"] for x in wd["result"]["fresh"]],
                         ["sla_breach"])
        wd2 = self.h("tok-admin", "service_risk", "watchdog",
                     {"now": 1000.0 + 10 ** 7 + 60})
        self.assertEqual(wd2["result"]["fresh"], [])  # 各档只报一次
        cal = self.h("tok-admin", "service_risk", "calibration")
        self.assertEqual(cal["result"]["verdict"], "待补")  # 样本不足
        self.assertTrue(self.h("tok-admin", "service_risk", "claim",
                               {"case_id": case})["ok"])
        self.assertFalse(self.h("tok-user", "service_risk", "ops_decide",
                                {"case_id": case, "decision": "warn"})["ok"])
        d = self.h("tok-admin", "service_risk", "ops_decide",
                   {"case_id": case, "decision": "warn"})
        self.assertEqual(d["result"]["status"], "closed")
        rows = self.h("tok-admin", "service_risk", "drain_audit")
        self.assertGreater(len(rows["result"]["rows"]), 0)
        rows2 = self.h("tok-admin", "service_risk", "drain_audit")
        self.assertEqual(rows2["result"]["rows"], [])  # 游标幂等
        self.assertFalse(
            self.h("tok-user", "service_risk", "checkpoint")["ok"])
        ck = self.h("tok-admin", "service_risk", "checkpoint")
        self.assertIn("sha256", ck["result"]["checkpoint"])

    def test_secret_scan_idempotency_audit(self):
        bad = self.h("tok-user", "pricing", "mrr",
                     {"subs": {"member": 1}, "nested": {"api_key": "x"}})
        self.assertFalse(bad["ok"])
        r1 = self.h("tok-user", "pricing", "mrr",
                    {"subs": {"member": 11}}, idem="k5")
        r2 = self.h("tok-user", "pricing", "mrr",
                    {"subs": {"member": 99}}, idem="k5")
        self.assertEqual(r1["result"], r2["result"])  # 幂等重放不重算
        spoof = self.h("tok-user", "collect", "run_slot",
                       {"points_by_source": {}, "actor": "boss",
                        "role": "admin", "now": "2026-12-20T09:00:00+08:00"})
        self.assertFalse(spoof["ok"])  # 自报身份剥离, 写面仍拒
        self.assertTrue(self.w.bus.verify_audit())


if __name__ == "__main__":
    unittest.main(verbosity=2)
