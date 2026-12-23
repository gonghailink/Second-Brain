import json, unittest
from alchemy_vendor2 import (VendorOnboarding, QuotaLedger, SLAMonitor,
                             WebhookBus, sign, verify_signature, demo)

PROFILE = {"legal_name": "Acme Ltd", "country": "SG",
           "contact_email": "ops@acme.example", "use_case": "screening",
           "agree_terms": True}

def approved_vendor(plan="trial", scopes=("compliance.screen", "indicator.debt")):
    ob = VendorOnboarding()
    ob.apply("v1", PROFILE, plan, list(scopes))
    ob.submit("v1"); ob.begin_review("v1"); ob.approve("v1")
    return ob

class TestOnboarding(unittest.TestCase):
    def test_full_flow_and_key_fingerprint_only(self):
        ob = approved_vendor()
        v = ob.view("v1")
        self.assertEqual(v["state"], "approved")
        self.assertTrue(v["key_id"].startswith("vk_"))
        self.assertEqual(len(v["key_fingerprint"]), 32)
        self.assertNotIn("secret", json.dumps(v).lower())
        self.assertEqual([a["action"] for a in ob.audit],
                         ["apply", "submit", "begin_review", "approve"])

    def test_incomplete_submit_and_bad_scope(self):
        ob = VendorOnboarding()
        ob.apply("v1", {"legal_name": "X"}, "trial", ["compliance.screen"])
        with self.assertRaises(ValueError):
            ob.submit("v1")
        with self.assertRaises(ValueError):
            ob.apply("v2", PROFILE, "trial", ["no.such.scope"])

    def test_platform_only_and_scope_subset(self):
        ob = VendorOnboarding()
        ob.apply("v1", PROFILE, "trial", ["compliance.screen"]); ob.submit("v1")
        with self.assertRaises(PermissionError):  # 厂商不能自批
            ob.approve("v1", actor_circle="vendor")
        with self.assertRaises(ValueError):  # 不能批未申请 scope
            ob.approve("v1", ["indicator.debt"])
        with self.assertRaises(ValueError):  # 驳回须留理由
            ob.reject("v1", "")

    def test_reject_suspend_reactivate_revoke(self):
        ob = VendorOnboarding()
        ob.apply("v1", PROFILE, "trial", ["compliance.screen"]); ob.submit("v1")
        self.assertEqual(ob.reject("v1", "资料不全")["state"], "rejected")
        ob2 = approved_vendor()
        ledger = QuotaLedger(ob2)
        ledger.charge("v1", "compliance.screen", "r1")
        ob2.suspend("v1", "异常调用")
        with self.assertRaises(PermissionError):  # 暂停即切断
            ledger.charge("v1", "compliance.screen", "r2")
        ob2.approve("v1")  # 平台恢复
        self.assertEqual(ledger.charge("v1", "compliance.screen", "r3")
                         ["points_charged"], 5)
        ob2.revoke("v1", "违规")
        with self.assertRaises(PermissionError):
            ledger.charge("v1", "compliance.screen", "r4")

class TestQuotaLedger(unittest.TestCase):
    def test_charge_idempotent_balance_threshold(self):
        ob = approved_vendor("trial")  # 1000 点
        ledger = QuotaLedger(ob)
        a = ledger.charge("v1", "compliance.screen", "r1", units=160)  # 800 点
        b = ledger.charge("v1", "compliance.screen", "r1", units=160)
        self.assertTrue(b["idempotent_replay"])
        self.assertEqual(len(ledger.entries), 1)  # 不重记
        bal = ledger.balance("v1")
        self.assertEqual((bal["used_points"], bal["remaining_points"]), (800, 200))
        self.assertEqual(bal["thresholds_crossed"], [80])
        self.assertIsNone(bal["price"])  # 只计点不标价

    def test_period_rollover_and_credit_and_chain(self):
        ob = approved_vendor("trial")
        ledger = QuotaLedger(ob)
        ledger.charge("v1", "indicator.debt", "r-dec", period="2026-12")
        ledger.credit("v1", 2, "sla-credit", period="2026-12")
        self.assertEqual(ledger.balance("v1", "2026-12")["used_points"], 0)
        self.assertEqual(ledger.balance("v1", "2027-01")["used_points"], 0)
        self.assertTrue(ledger.verify_chain())
        ledger.entries[0]["points"] = 999  # 篡改可检
        self.assertFalse(ledger.verify_chain())
        with self.assertRaises(PermissionError):
            ledger.credit("v1", 1, "x", actor_circle="vendor")

    def test_over_quota_refused_no_entry(self):
        ob = approved_vendor("trial")
        ledger = QuotaLedger(ob)
        with self.assertRaises(PermissionError):
            ledger.charge("v1", "compliance.screen", "big", units=1000)
        self.assertEqual(ledger.entries, [])

class TestSLAWebhook(unittest.TestCase):
    def test_sla_ok_breach_and_no_probe_pending(self):
        sla = SLAMonitor()
        self.assertEqual(sla.evaluate("v1", "vendor")["status"], "待补")
        for i in range(200):
            sla.record_probe("v1", ok=(i != 0), latency_ms=300)
        out = sla.evaluate("v1", "vendor")  # 99.5% 刚达标
        self.assertEqual((out["status"], out["uptime_pct"]), ("ok", 99.5))
        for _ in range(10):
            sla.record_probe("v1", ok=False, latency_ms=0)
        out = sla.evaluate("v1", "vendor")
        self.assertEqual(out["status"], "breach")
        self.assertIn("uptime", out["breaches"])
        self.assertGreater(out["suggested_credit_points"], 0)

    def test_webhook_sign_retry_dead_letter(self):
        bus = WebhookBus()
        sub = bus.subscribe("s1", "v1", "https://example.com/hook",
                            ["quota.threshold"], secret="s3cret")
        self.assertNotIn("s3cret", json.dumps(sub))  # 视图不带密钥
        with self.assertRaises(ValueError):
            bus.subscribe("s2", "v1", "http://example.com/hook",
                          ["quota.threshold"], secret="x")
        self.assertEqual(bus.publish("e1", "quota.threshold",
                                     {"pct": 80})["queued"], 1)
        self.assertTrue(bus.publish("e1", "quota.threshold",
                                    {"pct": 80})["idempotent_replay"])
        d = bus.deliveries[0]
        self.assertTrue(verify_signature("s3cret", d["body"].encode(),
                                         d["signature"]))
        self.assertFalse(verify_signature("wrong", d["body"].encode(),
                                          d["signature"]))
        for _ in range(4):  # 全失败 -> 死信
            bus.deliver_pending(lambda d: False)
        self.assertEqual(bus.deliveries[0]["status"], "dead_letter")
        self.assertEqual(len(bus.dead_letters), 1)
        self.assertNotIn("s3cret", json.dumps(bus.deliveries))

    def test_demo_no_secret_leak(self):
        out = demo()
        self.assertEqual(out["onboarding"]["state"], "approved")
        self.assertTrue(out["chain_valid"])
        self.assertNotIn("demo-secret", json.dumps(out))

if __name__ == "__main__":
    unittest.main()
