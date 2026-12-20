import unittest

from pricing5 import MetricLedger, SurvivalClose


def full_close():
    sc = SurvivalClose()
    sc.inputs.register("S", 5000, "情景演示非实账", "2026-12-20", "demo")
    sc.inputs.register("C", 0.01, "情景演示非询价", "2026-12-20", "demo")
    sc.inputs.register("fee_rate", 0.01, "情景演示非费率表", "2026-12-20", "demo")
    sc.metrics.register("conversion", 0.1, 200, "情景演示非实测", "2026-12-20", "demo")
    sc.metrics.register("refund_rate", 0.02, 200, "情景演示非实测", "2026-12-20", "demo")
    sc.metrics.register("churn", 0.05, 200, "情景演示非实测", "2026-12-20", "demo")
    return sc


class TestPricing5(unittest.TestCase):
    def test_empty_ledgers_all_pending(self):
        pack = SurvivalClose().close_month({"member": 11}, "2026-12-20")
        self.assertEqual(pack["operating"], "过")
        self.assertEqual(pack["team"], "待补")
        self.assertIsNone(pack["compute_quote"])
        self.assertIsNone(pack["refund_reserve"])
        self.assertIsNone(pack["funnel_operating"])
        self.assertFalse(pack["ai_final_money"])

    def test_full_scenario_pack(self):
        pack = full_close().close_month({"member": 200}, "2026-12-20",
                                        cash=10000, monthly_new=20)
        self.assertEqual(pack["team"], "过")
        self.assertIsNotNone(pack["compute_quote"])
        self.assertIsNotNone(pack["refund_reserve"])
        self.assertEqual(pack["funnel_operating"]["paying_needed"], 11)
        self.assertEqual(pack["months_to_operating"], 0)
        self.assertIsNone(pack["cash_runway_months"])  # 盈余不画饼

    def test_team_line_fail_and_runway(self):
        pack = full_close().close_month({"member": 11}, "2026-12-20", cash=5300)
        self.assertEqual(pack["team"], "不过")
        self.assertLess(pack["monthly_net_team"], 0)
        self.assertIsNotNone(pack["cash_runway_months"])

    def test_metric_no_source_rejected(self):
        with self.assertRaises(ValueError):
            MetricLedger().register("churn", 0.05, 100, "", "2026-12-20", "x")

    def test_metric_small_sample_pending(self):
        m = MetricLedger()
        m.register("churn", 0.05, 10, "小样本演示", "2026-12-20", "x")
        self.assertIsNone(m.get("churn", "2026-12-20"))
        self.assertEqual(m.status("2026-12-20")["churn"], "待补")

    def test_metric_stale_pending(self):
        m = MetricLedger()
        m.register("conversion", 0.1, 100, "演示", "2026-10-01", "x")
        self.assertIsNone(m.get("conversion", "2026-12-20"))

    def test_metric_bounds_and_unknown(self):
        m = MetricLedger()
        with self.assertRaises(ValueError):
            m.register("conversion", 1.5, 100, "演示", "2026-12-20", "x")
        with self.assertRaises(ValueError):
            m.register("nope", 0.1, 100, "演示", "2026-12-20", "x")

    def test_alerts_report_only(self):
        sc = SurvivalClose()
        pack = sc.close_month({"member": 5}, "2026-12-20")
        items = {a["item"] for a in sc.alerts(pack)}
        self.assertIn("operating_line", items)
        self.assertIn("team_line", items)
        self.assertIn("input:S", items)
        self.assertIn("metric:churn", items)

    def test_pack_hash_stable_and_audit_drain_idempotent(self):
        sc = full_close()
        p1 = sc.close_month({"member": 200}, "2026-12-20")
        p2 = sc.close_month({"member": 200}, "2026-12-20")
        self.assertEqual(p1["pack_hash"], p2["pack_hash"])
        d1 = sc.audit_drain(0)
        d2 = sc.audit_drain(d1["cursor"])
        self.assertEqual(len(d1["rows"]), 2)
        self.assertEqual(d2["rows"], [])
        self.assertTrue(sc.verify_audit())

    def test_metric_chain_tamper_detected(self):
        m = MetricLedger()
        m.register("churn", 0.05, 100, "演示", "2026-12-20", "x")
        self.assertTrue(m.verify())
        m.history[0]["value"] = 0.01
        self.assertFalse(m.verify())

    def test_unknown_plan_rejected(self):
        with self.assertRaises(ValueError):
            SurvivalClose().close_month({"nope": 1}, "2026-12-20")

    def test_months_pending_without_churn(self):
        pack = SurvivalClose().close_month({"member": 5}, "2026-12-20", monthly_new=20)
        self.assertIsNone(pack["months_to_operating"])


if __name__ == "__main__":
    unittest.main()
