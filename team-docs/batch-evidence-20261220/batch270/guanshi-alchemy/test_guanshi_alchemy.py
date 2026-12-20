import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from guanshi_alchemy import guanshi_ask2, ROUTES

class T(unittest.TestCase):
    def test_seven_routes_cover_catalog(self):
        self.assertEqual(len(ROUTES), 7)
    def test_free_has_color_freshness_no_leak(self):
        r = guanshi_ask2("巴基斯坦债务债权人集中吗")
        a = r["answers"][0]
        self.assertEqual(a["verdict_color"], "green")
        self.assertIn(a["freshness_status"], ("fresh","aging","stale"))
        self.assertNotIn("formula", a); self.assertNotIn("threshold_cuts", a)
    def test_member_deep_fields(self):
        a = guanshi_ask2("中美贸易镜像差", tier="member_deep")["answers"][0]
        self.assertEqual(a["verdict_color"], "yellow"); self.assertIn("formula", a)
    def test_vendor_unapproved_gated(self):
        r = guanshi_ask2("批量API合规筛查", tier="vendor_api", vendor_approved=False)
        self.assertEqual(r["verdict"], "待补·审核门"); self.assertNotIn("answers", r)
        self.assertIn("compliance_screening", r["vendor_services"])
    def test_vendor_approved_services(self):
        r = guanshi_ask2("俄罗斯债务和制裁 告警webhook", tier="vendor_api", vendor_approved=True)
        self.assertEqual(r["route"], ["debt_x_sanctions"])
        self.assertIn("custom_threshold_webhook", r["vendor_services"])
        self.assertIn("formula", r["answers"][0])
    def test_admin_superset(self):
        a = guanshi_ask2("中国人口就业压力", tier="admin")["answers"][0]
        self.assertIn("formula", a)
    def test_no_route_honest(self):
        self.assertIsNone(guanshi_ask2("明天彩票号码")["route"])
    def test_unknown_tier_refused(self):
        self.assertIsNone(guanshi_ask2("人口", tier="vip")["route"])
    def test_every_answer_color_freshness(self):
        for q in ["制裁名单暴露","粮食库存够吃吗","苏伊士航道"]:
            for a in guanshi_ask2(q)["answers"]:
                self.assertTrue(a["verdict_color"] and a["freshness_status"] and a["conflict_label"])
if __name__ == "__main__":
    unittest.main(verbosity=2)
