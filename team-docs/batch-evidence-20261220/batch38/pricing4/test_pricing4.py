import unittest
from pricing4 import (InputLedger, team_verdict, compute_quote, trials_needed,
                      discount_guard, refund_reserve, cash_runway)

TODAY = "2026-12-20"


def full_ledger():
    led = InputLedger()
    led.register("S", 5000, "两席Token月账单汇总", TODAY, "commander")
    led.register("C", 0.01, "算力厂商报价单", TODAY, "commander")
    led.register("fee_rate", 0.006, "支付通道合同费率", TODAY, "commander")
    return led


class TestPricing4(unittest.TestCase):
    def test_register_requires_source(self):
        led = InputLedger()
        with self.assertRaises(ValueError):
            led.register("S", 5000, "", TODAY, "x")
        with self.assertRaises(ValueError):
            led.register("unknown", 1, "源", TODAY, "x")

    def test_stale_input_drops_to_pending(self):
        led = InputLedger()
        led.register("S", 5000, "月账单", "2026-11-01", "x")  # 49天>35过期
        self.assertIsNone(led.get("S", TODAY))
        self.assertEqual(led.status(TODAY)["S"], "待补")

    def test_team_verdict_pending_until_inputs_fresh(self):
        led = InputLedger()
        out = team_verdict(led, {"member": 11}, TODAY)
        self.assertEqual(out["operating"], "过")
        self.assertEqual(out["team"], "待补")
        self.assertTrue(out["fee_pending"])

    def test_team_verdict_judged_when_registered(self):
        out = team_verdict(full_ledger(), {"member": 200}, TODAY)
        self.assertEqual(out["team"], "过")  # 200*29*0.994=5765>=5300
        out2 = team_verdict(full_ledger(), {"member": 11}, TODAY)
        self.assertEqual(out2["team"], "不过")

    def test_compute_quote_gated(self):
        self.assertIsNone(compute_quote(InputLedger(), TODAY))
        q = compute_quote(full_ledger(), TODAY)
        self.assertAlmostEqual(q, 0.01 * 1.5 / 0.994, places=4)

    def test_history_hash_chain(self):
        led = full_ledger()
        self.assertTrue(led.verify())
        led.history[0]["value"] = 1
        self.assertFalse(led.verify())

    def test_trials_needed(self):
        self.assertIsNone(trials_needed(300, 29, None))
        r = trials_needed(300, 29, 0.1)
        self.assertEqual(r, {"paying_needed": 11, "trials_needed": 110})

    def test_discount_guard_floor(self):
        self.assertEqual(discount_guard(29, 0.2)["verdict"], "过")   # 23.2>=19
        self.assertEqual(discount_guard(29, 0.5)["verdict"], "不过")  # 14.5<19
        self.assertFalse(discount_guard(29, 0.2)["stacking"])

    def test_refund_reserve_pending_and_calc(self):
        self.assertIsNone(refund_reserve(1000, None))
        r = refund_reserve(1000, 0.03)
        self.assertEqual(r["reserve"], 30.0)
        self.assertEqual(r["mrr_after_reserve"], 970.0)
        self.assertFalse(r["ai_final"])

    def test_cash_runway(self):
        self.assertEqual(cash_runway(3000, -300), 10.0)
        self.assertIsNone(cash_runway(3000, 100))  # 盈余不称无限
        self.assertIsNone(cash_runway(3000, 0))

    def test_fee_rate_bounds(self):
        led = InputLedger()
        with self.assertRaises(ValueError):
            led.register("fee_rate", 1.0, "源", TODAY, "x")

    def test_admin_not_counted_via_pricing3(self):
        out = team_verdict(full_ledger(), {}, TODAY)
        self.assertEqual(out["paying"], 0)
        self.assertEqual(out["bare"], "不过")


if __name__ == "__main__":
    unittest.main()
