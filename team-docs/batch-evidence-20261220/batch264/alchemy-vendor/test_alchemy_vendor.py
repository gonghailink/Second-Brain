import unittest
from alchemy_vendor import (VendorGate, SCOPES, screen, screen_batch,
                            debt, trade, grain, industry_aggregate)

class TestVendorGate(unittest.TestCase):
    def test_default_off_and_platform_only(self):
        g = VendorGate(); g.apply("v1")
        with self.assertRaises(PermissionError):  # 未审核开关关
            g.charge("v1", "compliance.screen", "r1")
        with self.assertRaises(PermissionError):  # 厂商圈不能自批
            g.approve("v1", ["compliance.screen"], by_circle="vendor")
        g.approve("v1", ["compliance.screen"])
        self.assertEqual(g.charge("v1", "compliance.screen", "r1")["points_charged"], 5)
        with self.assertRaises(PermissionError):  # 未开 scope 拒
            g.charge("v1", "indicator.debt", "r2")

    def test_idempotent_and_quota_and_revoke(self):
        g = VendorGate(); g.apply("v1", "trial"); g.approve("v1", list(SCOPES))
        a = g.charge("v1", "indicator.debt", "r1")
        b = g.charge("v1", "indicator.debt", "r1")
        self.assertTrue(b["idempotent_replay"]); self.assertEqual(a["points_used"], b["points_used"])
        with self.assertRaises(PermissionError):  # 超配额
            g.charge("v1", "industry.aggregate", "r-big", units=1000)
        g.revoke("v1")
        with self.assertRaises(PermissionError):  # 关开关切断
            g.charge("v1", "indicator.debt", "r3")

class TestApis(unittest.TestCase):
    def test_screen_real_shelf(self):
        r = screen("KIM")["data"]
        self.assertGreater(r["hit_counts"]["ofac-sdn"], 0)
        self.assertIn("EU FSD", r["coverage_gap"])  # 缺口明标
        clean = screen("ZZZZQQQQ NONEXISTENT")["data"]
        self.assertEqual(clean["signal"], "no-hit")

    def test_screen_batch_metered(self):
        g = VendorGate(); g.apply("v1", "vendor"); g.approve("v1", ["compliance.screen"])
        out = screen_batch(["KIM", "AEROCARIBBEAN AIRLINES"], g, "v1", "b1")
        self.assertEqual(out["receipt"]["points_charged"], 10)
        self.assertEqual(len(out["results"]), 2)
        self.assertEqual(out["results"][1]["data"]["signal"], "ofac-only")

    def test_debt_pak_anchor(self):
        d = debt("PAK")["data"]
        self.assertAlmostEqual(d["total_usd_bn"], 129.921, places=2)
        self.assertEqual(d["top5"][0]["creditor"], "Other Multiple Lenders")
        china = [c for c in d["top5"] if c["creditor"] == "China"][0]
        self.assertAlmostEqual(china["share_pct"], 17.23, places=1)
        self.assertEqual(debt("USA")["data"]["status"], "待补")  # 缺失非零

    def test_trade_mirror_anchor(self):
        t = trade()["data"]
        self.assertAlmostEqual(t["mirror_gap_pct"], -11.99, places=1)

    def test_grain_anchor(self):
        g = grain()["data"]
        self.assertAlmostEqual(g["coverage_months"], 9.78, places=1)
        self.assertAlmostEqual(g["import_dependency_pct"], 3.64, places=1)

    def test_industry_aggregate_gate(self):
        small = [{"industry": "x", "value": 1, "consent": True}] * 10
        self.assertEqual(industry_aggregate(small)["data"]["x"]["status"], "拒出")
        big = [{"industry": "x", "value": 2, "consent": True}] * 60
        big += [{"industry": "x", "value": 999, "consent": False}] * 5  # 无同意剔除
        out = industry_aggregate(big)["data"]["x"]
        self.assertEqual((out["status"], out["n"], out["mean"]), ("ok", 60, 2))

if __name__ == "__main__":
    unittest.main()
