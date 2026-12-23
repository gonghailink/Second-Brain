import unittest
import pricing1 as p


class TestPricing1(unittest.TestCase):
    def test_bare_and_operating_lines(self):
        self.assertAlmostEqual(p.bare_line_cny(), 46.1, places=1)
        self.assertAlmostEqual(p.operating_line_cny(), 276.6, places=1)

    def test_team_line_unknown_s_is_pending(self):
        self.assertIsNone(p.team_line_cny(None))
        self.assertAlmostEqual(p.team_line_cny(4723.4), 5000.0, places=1)
        with self.assertRaises(ValueError):
            p.team_line_cny(-1)

    def test_breakeven_members(self):
        self.assertEqual(p.breakeven_members(300), 11)   # 运营线约300->11人
        self.assertEqual(p.breakeven_members(5000), 173)  # 团队线情景
        self.assertEqual(p.breakeven_members(10000), 345)
        self.assertIsNone(p.breakeven_members(None))

    def test_breakeven_with_payment_fee(self):
        self.assertGreater(p.breakeven_members(5000, payment_fee_rate=0.03), 173)
        with self.assertRaises(ValueError):
            p.breakeven_members(300, payment_fee_rate=1)

    def test_monthly_revenue_dual_mode(self):
        rev = p.monthly_revenue_cny(members=200)
        self.assertEqual(rev, 5800.0)  # 1万注册x2%转化情景
        rev2 = p.monthly_revenue_cny(singles={"matrix_social": 10},
                                     data_packages=2, vendors=1)
        self.assertAlmostEqual(rev2, 99 + 98 + 99, places=2)
        with self.assertRaises(ValueError):
            p.monthly_revenue_cny(singles={"nope": 1})

    def test_survival_verdict_ladder(self):
        self.assertTrue(p.survival_verdict(10).startswith("不过"))
        self.assertTrue(p.survival_verdict(100).startswith("不过"))
        self.assertTrue(p.survival_verdict(5800).startswith("待补"))
        self.assertTrue(p.survival_verdict(5800, 4723.4).startswith("过"))
        self.assertTrue(p.survival_verdict(1000, 4723.4).startswith("不过"))

    def test_compute_price_no_sell_before_calc(self):
        self.assertIsNone(p.compute_token_price_cny(None))
        self.assertAlmostEqual(p.compute_token_price_cny(10), 15.0)
        self.assertGreater(p.compute_token_price_cny(10, 0.03), 15.0)

    def test_access_admin_superset_and_free_tier(self):
        self.assertTrue(p.access("admin", "matrix_social"))
        self.assertTrue(p.access("user", "mother_basic_charts"))
        self.assertTrue(p.access("user", "byo_key"))
        self.assertFalse(p.access("user", "matrix_social"))
        self.assertTrue(p.access("user", "matrix_social", ["matrix_social"]))

    def test_conversion_needed(self):
        self.assertAlmostEqual(p.conversion_needed(10000, 5000), 0.0173)
        self.assertIsNone(p.conversion_needed(0, 5000))


if __name__ == "__main__":
    unittest.main(verbosity=2)
