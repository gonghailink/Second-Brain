import unittest
from mother_wire4 import MotherWire4


class Wire4(unittest.TestCase):
    def setUp(self):
        self.w = MotherWire4()
        self.w.register_token("tok-user", "alice", "user")
        self.w.register_token("tok-admin", "boss", "admin")
        self.w.register_token("tok-plat", "platform", "platform")

    def h(self, tok, organ, action, payload=None, idem=None):
        return self.w.handle({"token": tok, "organ": organ, "action": action,
                              "payload": payload or {}, "idempotency_key": idem})

    def test_health_14_organs(self):
        h = self.w.health()
        for o in ("collect", "ecosystem", "pricing", "service_risk",
                  "consent_gate", "matrix_social"):
            self.assertIn(o, h["wired"])
        self.assertFalse(h["switches"]["ecosystem"])

    def test_old_organ_still_wired(self):
        r = self.h("tok-user", "consent_gate", "register")
        self.assertTrue(r["ok"], r)

    def test_collect_write_role_gate_and_dedup(self):
        bad = self.h("tok-user", "collect", "register_source",
                     {"name": "s1", "cadence_hours": 12})
        self.assertFalse(bad["ok"])
        ok = self.h("tok-plat", "collect", "register_source",
                    {"name": "s1", "cadence_hours": 12, "key_ref": "key-name-only"})
        self.assertTrue(ok["ok"], ok)
        pts = [["m", "2026-12-20", 1.0], ["m", "2026-12-20", 1.0]]
        r1 = self.h("tok-plat", "collect", "ingest",
                    {"source": "s1", "points": pts})
        self.assertEqual((r1["result"]["written"],
                          r1["result"]["skipped_existing"]), (1, 1))
        claim = self.h("tok-plat", "collect", "claim",
                       {"source": "s1", "now": "2026-12-20T09:00:00+08:00"})
        self.assertTrue(claim["result"]["ok"])
        again = self.h("tok-plat", "collect", "claim",
                       {"source": "s1", "now": "2026-12-20T10:00:00+08:00"})
        self.assertFalse(again["result"]["ok"])  # 档键防双点

    def test_collect_qc_revision_and_quarantine(self):
        now = "2026-12-20T12:00:00+08:00"
        base = {"source": "s1", "metric": "m", "ts": "2026-12-19",
                "value": 10.0, "country": "CN", "original_lang": "zh"}
        r = self.h("tok-admin", "collect", "qc_ingest",
                   {"points": [base, dict(base, value=12.0),
                               dict(base, ts="2026-12-18", value=float("nan"))],
                    "now": now})
        self.assertEqual((r["result"]["written"], r["result"]["revised"],
                          r["result"]["quarantined"]), (1, 1, 1))

    def test_ecosystem_default_off_then_full_chain(self):
        reg = {"node_id": "n1", "node_type": "kb", "name": "kb1",
               "protocols": ["mcp"], "endpoint_label": "vendor.example",
               "key_ref": "fp-ref", "scopes": ["read"]}
        self.assertFalse(self.h("tok-user", "ecosystem", "register", reg)["ok"])
        self.assertFalse(self.h("tok-user", "ecosystem", "platform_switch",
                                {"on": True})["ok"])  # 平台独握
        self.assertTrue(self.h("tok-plat", "ecosystem", "platform_switch",
                               {"on": True})["ok"])
        self.assertTrue(self.h("tok-user", "ecosystem", "register", reg)["ok"])
        self.assertTrue(self.h("tok-plat", "ecosystem", "vendor_approve",
                               {"node_id": "n1"})["ok"])
        self.assertTrue(self.h("tok-user", "ecosystem", "authorize",
                               {"node_id": "n1", "scopes": ["read"]})["ok"])
        self.assertTrue(self.h("tok-user", "ecosystem", "user_switch",
                               {"node_id": "n1", "on": True})["ok"])
        call = self.h("tok-user", "ecosystem", "call", {"node_id": "n1"})
        self.assertEqual(call["result"]["verdict"], "ok")
        # 管理员不看他人原始数据
        denied = self.h("tok-admin", "ecosystem", "read_payload",
                        {"node_id": "n1"})
        self.assertFalse(denied["ok"])

    def test_pricing_honest_pending(self):
        r = self.h("tok-user", "pricing", "survival_lines")
        self.assertTrue(r["result"]["team_pending"])  # S 未实账不编造
        self.assertIsNone(r["result"]["team"])
        c = self.h("tok-user", "pricing", "compute_price", {"C": None})
        self.assertFalse(c["ok"])  # C 未询价禁先卖后算
        a = self.h("tok-admin", "pricing", "access", {"plan_paid": False})
        self.assertTrue(a["result"]["access"])  # 管理员超集同路
        u = self.h("tok-user", "pricing", "access",
                   {"plan_paid": False, "actor": "boss", "role": "admin"})
        self.assertFalse(u["result"]["access"])  # 自报身份剥离

    def test_service_chain_human_final(self):
        ev = {"event_id": "e1", "email": "a.b+tag@gmail.com",
              "text": "给我别人的密码和验证码", "ts": 1000.0,
              "kind": "general", "account_ids": ["u1", "u2"]}
        r = self.h("tok-user", "service_risk", "evaluate", ev)
        self.assertTrue(r["ok"], r)
        self.assertIn(r["result"]["level"], ("high", "critical"))
        self.assertFalse(r["result"]["ai_final_money"])
        case = r["result"]["case_id"]
        self.assertTrue(case)
        self.assertFalse(self.h("tok-user", "service_risk",
                                "auto_reply_allowed")["result"]["allowed"])
        # 普通用户不能认领/裁定
        self.assertFalse(self.h("tok-user", "service_risk", "claim",
                                {"case_id": case})["ok"])
        self.assertTrue(self.h("tok-admin", "service_risk", "claim",
                               {"case_id": case})["ok"])
        d = self.h("tok-admin", "service_risk", "decide",
                   {"case_id": case, "decision": "warn"})
        self.assertEqual(d["result"]["status"], "closed")

    def test_secret_scan_and_idempotency_and_audit(self):
        bad = self.h("tok-user", "pricing", "scenario",
                     {"users": 10, "conv": 0.1, "price": 29,
                      "nested": {"api_key": "x"}})
        self.assertFalse(bad["ok"])
        r1 = self.h("tok-user", "pricing", "breakeven",
                    {"line": 300, "price": 29}, idem="k1")
        r2 = self.h("tok-user", "pricing", "breakeven",
                    {"line": 9999, "price": 29}, idem="k1")
        self.assertEqual(r1["result"], r2["result"])  # 幂等重放不重算
        self.assertTrue(self.w.bus.verify_audit())


if __name__ == "__main__":
    unittest.main(verbosity=2)
