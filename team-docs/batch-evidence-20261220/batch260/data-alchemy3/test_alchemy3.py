import unittest
from datetime import date
import alchemy3 as a

class TestAlchemy3(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cat = a.catalog()
        cls.by_id = {e["id"]: e for e in cls.cat["indicators"]}

    def test_seven_indicators_unified_catalog(self):
        self.assertEqual(self.cat["indicator_count"], 7)
        self.assertEqual(set(self.by_id), {
            "debt_concentration", "trade_mirror_gap", "food_stock_cover",
            "sanctions_exposure", "chokepoint_x_grain", "debt_x_sanctions",
            "population_x_employment"})

    def test_every_entry_complete(self):
        for e in self.cat["indicators"]:
            for k in ("formula", "components", "conflict_label", "anchor",
                      "calibration", "verdict", "freshness", "tiers", "eight_dim_note"):
                self.assertIn(k, e, e["id"])
            self.assertGreater(e["calibration"]["distribution"]["n"], 0, e["id"])
            self.assertIn(e["verdict"]["color"], ("green", "yellow", "orange", "red", "grey"))
            self.assertIn(e["freshness"]["status"], ("fresh", "aging", "stale"))

    def test_anchor_colors_from_real_distribution(self):
        # 巴基斯坦 HHI 0.1284 < p10 -> 绿; 中国小麦覆盖 9.78 > p95 -> 绿 (low_bad)
        self.assertEqual(self.by_id["debt_concentration"]["verdict"]["color"], "green")
        self.assertEqual(self.by_id["food_stock_cover"]["verdict"]["color"], "green")
        # 制裁头部程序 / 印尼小麦暴露 > p90 -> 红
        self.assertEqual(self.by_id["sanctions_exposure"]["verdict"]["color"], "red")
        self.assertEqual(self.by_id["chokepoint_x_grain"]["verdict"]["color"], "red")
        # 中美镜像偏离 19.44 落 p50-p75 黄带 (n=20 小样本校准实况)
        self.assertEqual(self.by_id["trade_mirror_gap"]["verdict"]["color"], "yellow")

    def test_missing_is_grey_not_zero(self):
        v = a.verdict_color(None, {"n": 10, "p50": 1, "p75": 2, "p90": 3})
        self.assertEqual(v["color"], "grey")

    def test_low_bad_direction(self):
        dist = {"n": 100, "p10": 0.0, "p25": 0.0, "p50": 1.05, "p75": 2.0, "p90": 3.56}
        self.assertEqual(a.verdict_color(9.78, dist, "low_bad")["color"], "green")
        # 零库存占样本>25% 使 p25=p10=0 退化, 0 落黄带是分布实况 (校准注记)
        self.assertEqual(a.verdict_color(0.0, dist, "low_bad")["color"], "yellow")

    def test_freshness_stale_flagged(self):
        f = a.freshness(date(2020, 1, 1), 365, "test")
        self.assertEqual(f["status"], "stale")
        f2 = a.freshness(date(2026, 12, 20), 30, "test")
        self.assertEqual(f2["status"], "fresh")

    def test_free_member_split_no_leak(self):
        free = a.view("free_basic")["indicators"][0]
        self.assertIn("verdict_color", free)
        self.assertIn("freshness_status", free)
        for leaked in ("calibration", "threshold_cuts", "components", "formula"):
            self.assertNotIn(leaked, free)
        member = a.view("member_deep")["indicators"][0]
        for k in ("calibration", "threshold_cuts", "components", "formula"):
            self.assertIn(k, member)

    def test_threshold_cuts_monotonic(self):
        for e in self.cat["indicators"]:
            d = e["calibration"]["distribution"]
            self.assertLessEqual(d["p10"], d["p50"])
            self.assertLessEqual(d["p50"], d["p90"])
            self.assertLessEqual(d["p90"], d["max"])

if __name__ == "__main__":
    unittest.main()
