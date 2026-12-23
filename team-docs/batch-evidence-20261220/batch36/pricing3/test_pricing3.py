import unittest
from pricing3 import (mrr, churn_rate, ltv, retention_curve, dunning_schedule,
                      grandfather, months_to_line, sensitivity, survival_forecast)

class TestPricing3(unittest.TestCase):
    def test_mrr_member_11_covers_operating(self):
        r = mrr({"member": 11})
        self.assertEqual(r["mrr_gross"], 319.0); self.assertEqual(r["paying"], 11)
        self.assertEqual(survival_forecast({"member": 11})["operating"], "过")
    def test_mrr_year_discount_and_fee(self):
        r = mrr({"member_year": 12}, fee_rate=0.01)
        self.assertAlmostEqual(r["mrr_gross"], 238.0, places=2)
        self.assertAlmostEqual(r["arr_net"], 238.0 * 0.99 * 12, places=2)
    def test_mrr_unknown_plan_rejected(self):
        with self.assertRaises(ValueError): mrr({"gold": 1})
    def test_churn_no_base_pending(self):
        self.assertIsNone(churn_rate(0, 0)); self.assertEqual(churn_rate(100, 5), 0.05)
    def test_ltv_pending_without_measured_churn(self):
        self.assertIsNone(ltv(29.0, None)); self.assertIsNone(ltv(29.0, 0))
        self.assertEqual(ltv(29.0, 0.05), 580.0)
    def test_retention_curve(self):
        self.assertIsNone(retention_curve(100, None, 3))
        c = retention_curve(100, 0.1, 2); self.assertEqual(c, [100.0, 90.0, 81.0])
    def test_dunning_alarm_rhythm_no_delete_no_ai_final(self):
        s = dunning_schedule(0)
        self.assertEqual(s["retry_days"], [1, 3, 7, 14])
        self.assertFalse(s["data_deleted"]); self.assertFalse(s["ai_final"])
    def test_grandfather(self):
        self.assertEqual(grandfather(29.0, 39.0, True), 29.0)
        self.assertEqual(grandfather(29.0, 39.0, False), 39.0)
        self.assertEqual(grandfather(29.0, 19.0, True), 19.0)
    def test_months_to_line(self):
        self.assertEqual(months_to_line(11, 0, 0.05), 0)          # 已过运营线(需11人)
        self.assertIsNone(months_to_line(0, 11, None))            # 流失未实测待补
        self.assertIsNone(months_to_line(0, 0, 0.05))             # 无新增永不到达
        m = months_to_line(0, 11, 0.05); self.assertTrue(1 <= m <= 3)
    def test_sensitivity_monotone(self):
        t = sensitivity()
        self.assertLessEqual(t["new50_churn0.02"], t["new5_churn0.1"] or 999)
    def test_team_line_pending_without_S(self):
        f = survival_forecast({"member": 200})
        self.assertEqual(f["team"], "待补"); self.assertEqual(f["bare"], "过")
        self.assertEqual(survival_forecast({"member": 200}, S=5000)["team"], "过")
    def test_below_bare_line(self):
        f = survival_forecast({"single_matrix": 1})
        self.assertEqual(f["bare"], "不过"); self.assertEqual(f["operating"], "不过")

if __name__ == "__main__":
    unittest.main(verbosity=2)
