import unittest
from compute_meter import ComputeMeter

class TestComputeMeter(unittest.TestCase):
    def setUp(self):
        # C=0.01元/千token, 费率0.1 -> 售价=0.01*1.5/0.9=0.016667元/千
        self.m = ComputeMeter(cost_c_yuan_per_1k=0.01, fee_rate=0.1)
        self.m.open_account("u1", byo_key_fingerprint="fp:abc123")
        self.m.open_account("admin", is_admin=True)

    def test_price_formula(self):
        self.assertAlmostEqual(self.m.price_per_1k(), 0.016667, places=6)

    def test_no_cost_no_sale(self):
        m = ComputeMeter()
        m.open_account("u", byo_key_fingerprint="fp:x")
        m.top_up("u", 10)
        with self.assertRaises(ValueError):
            m.meter("u", "platform", 1000, "a1")

    def test_byo_metered_free(self):
        r = self.m.meter("u1", "byo", 5000, "b1")
        self.assertEqual(r["charged_yuan"], 0.0)
        self.assertEqual(self.m.summary("u1")["byo_tokens"], 5000)

    def test_byo_needs_fingerprint(self):
        self.m.open_account("u2")
        with self.assertRaises(PermissionError):
            self.m.meter("u2", "byo", 100, "b2")

    def test_secret_value_rejected(self):
        with self.assertRaises(ValueError):
            self.m.open_account("u3", byo_key_fingerprint="sk-live-123")

    def test_platform_prepaid_debit(self):
        self.m.top_up("u1", 1.0)
        r = self.m.meter("u1", "platform", 30000, "p1")  # 30*0.016667=0.5
        self.assertAlmostEqual(r["charged_yuan"], 0.5, places=4)
        self.assertAlmostEqual(self.m.summary("u1")["balance_yuan"], 0.5, places=4)

    def test_insufficient_balance_rejected(self):
        with self.assertRaises(PermissionError):
            self.m.meter("u1", "platform", 1000, "p2")

    def test_idempotent_usage(self):
        self.m.top_up("u1", 1.0)
        self.m.meter("u1", "platform", 30000, "p3")
        r = self.m.meter("u1", "platform", 30000, "p3")
        self.assertEqual(r["type"], "duplicate")
        self.assertAlmostEqual(self.m.summary("u1")["balance_yuan"], 0.5, places=4)

    def test_track_switches(self):
        self.m.byo_track_on = False
        with self.assertRaises(PermissionError):
            self.m.meter("u1", "byo", 100, "s1")
        self.m.platform_track_on = False
        self.m.top_up("u1", 1.0)
        with self.assertRaises(PermissionError):
            self.m.meter("u1", "platform", 100, "s2")

    def test_admin_bypass_but_metered(self):
        r = self.m.meter("admin", "platform", 30000, "adm1")
        self.assertTrue(r["admin_bypass"])
        s = self.m.summary("admin")
        self.assertEqual(s["platform_tokens"], 30000)
        self.assertEqual(s["balance_yuan"], 0.0)

if __name__ == "__main__":
    unittest.main(verbosity=2)
