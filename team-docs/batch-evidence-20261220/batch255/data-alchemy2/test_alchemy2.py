import unittest
from alchemy2 import chokepoint_grain, debt_sanctions, population_employment, guanshi_ask

class T(unittest.TestCase):
    def test_chokepoint(self):
        r = chokepoint_grain()
        self.assertEqual(len(r["top5_dry_bulk_chokepoints"]), 5)
        self.assertGreater(r["top3_share_pct"], 20)
        ch = [c for c in r["grain_cases"] if c["country_code"] == "CH" and c["commodity"] == "Wheat"][0]
        self.assertAlmostEqual(ch["import_dependence_pct"], 3.64, delta=0.1)
        self.assertIn("NOT route-specific", r["calibre"])
    def test_egypt_exposure_gt_china(self):
        r = chokepoint_grain()
        eg = [c for c in r["grain_cases"] if c["country_code"] == "EG"][0]
        ch = [c for c in r["grain_cases"] if c["country_code"] == "CH" and c["commodity"] == "Wheat"][0]
        self.assertGreater(eg["channel_exposure_proxy"], ch["channel_exposure_proxy"] * 5)
    def test_debt_sanctions(self):
        r = debt_sanctions()
        rus = [x for x in r["rows"] if x["iso3"] == "RUS"][0]
        self.assertGreater(rus["ofac_entries"], 5000)
        self.assertIsNone(rus["external_debt_usd_bn_2024"])  # missing != zero
        irn = [x for x in r["rows"] if x["iso3"] == "IRN"][0]
        self.assertGreater(irn["un_entries"], 100)
        self.assertGreater(irn["external_debt_usd_bn_2024"], 0)
    def test_population_employment(self):
        r = population_employment()
        self.assertGreater(r["joined_countries"], 150)
        chn = [c for c in r["cases"] if c["iso3"] == "CHN"][0]
        self.assertAlmostEqual(chn["pop_mn_2024"], 1419.3, delta=1)
        self.assertLess(chn["pop_change_2024_2050_pct_forecast"], 0)
        self.assertIn("modelled", r["calibre"])
    def test_guanshi_routes(self):
        self.assertEqual(guanshi_ask("苏伊士航道粮食")["route"], "chokepoint_x_grain")
        self.assertEqual(guanshi_ask("俄罗斯债务制裁")["route"], "debt_x_sanctions")
        self.assertEqual(guanshi_ask("人口就业")["route"], "population_x_employment")
        self.assertIsNone(guanshi_ask("今天天气")["route"])
    def test_no_verdict_impersonation(self):
        for q in ["航道粮食", "债务制裁", "人口就业"]:
            self.assertIn("不冒充判定", guanshi_ask(q)["verdict"])

if __name__ == "__main__":
    unittest.main()
