import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from debt_collectors import (CalibreMixError, assert_same_calibre, bis_url,
                             imf_url, parse_bis, parse_imf, read_shelf)
from guanshi_debt_qa import answer

HERE = os.path.dirname(os.path.abspath(__file__))

class TestDebt3(unittest.TestCase):
    def test_urls(self):
        self.assertIn("api.imf.org/external/sdmx/2.1/data/WEO/USA+JPN.GGXWDG_NGDP",
                      imf_url(["USA", "JPN"]))
        self.assertIn("WS_TC/2.0/Q.US+JP.C+G+P.A.M.770.A", bis_url(["US", "JP"]))

    def test_parse_imf_fixture(self):
        payload = b'''{"dataSets":[{"series":{"0:0:0":{"observations":{"0":["122.334277"]}}}}],
        "structure":{"dimensions":{"series":[
          {"id":"COUNTRY","values":[{"id":"USA","name":"United States"}]},
          {"id":"INDICATOR","values":[{"id":"GGXWDG_NGDP"}]},
          {"id":"FREQUENCY","values":[{"id":"A"}]}],
          "observation":[{"id":"TIME_PERIOD","values":[{"id":"2024"}]}]}}}'''
        rows = parse_imf(payload)
        self.assertEqual(rows[0]["value_pct_gdp"], 122.334277)
        self.assertEqual(rows[0]["source"], "IMF_WEO")

    def test_parse_bis_fixture(self):
        csv_text = ("FREQ,BORROWERS_CTY,TC_BORROWERS,TC_LENDERS,VALUATION,UNIT_TYPE,"
                    "TC_ADJUST,COLLECTION,DECIMALS,UNIT_MULT,UNIT_MEASURE,TITLE_TS,"
                    "TIME_PERIOD,OBS_VALUE,OBS_STATUS,OBS_PRE_BREAK,OBS_CONF\n"
                    "Q,US,N,A,M,770,A,E,1,0,367,t,2024-Q1,77.5,A,,F\n")
        rows = parse_bis(csv_text)
        self.assertEqual(rows[0]["value_pct_gdp"], 77.5)
        self.assertEqual(rows[0]["borrower_label"], "非金融企业")

    def test_mix_guard(self):
        with self.assertRaises(CalibreMixError):
            assert_same_calibre([{"source": "IMF_WEO"}, {"source": "BIS_TC"}])
        self.assertEqual(assert_same_calibre([{"source": "BIS_TC"}]), "BIS_TC")

    def test_shelf_live_anchors(self):
        imf = read_shelf(os.path.join(HERE, "shelf", "imf-weo-govdebt.jsonl.gz"))
        usa24 = [r for r in imf if r["country"] == "USA" and r["year"] == 2024][0]
        self.assertAlmostEqual(usa24["value_pct_gdp"], 122.33, places=1)
        jpn24 = [r for r in imf if r["country"] == "JPN" and r["year"] == 2024][0]
        self.assertAlmostEqual(jpn24["value_pct_gdp"], 213.59, places=1)
        bis = read_shelf(os.path.join(HERE, "shelf", "bis-tc-credit.jsonl.gz"))
        self.assertFalse(any(r["country"] == "PAK" for r in bis))  # BIS不覆盖巴基斯坦,如实缺
        us_c = [r for r in bis if r["country"] == "USA" and r["borrower"] == "C"
                and r["period"] == "2024-Q1"][0]
        self.assertAlmostEqual(us_c["value_pct_gdp"], 252.5, places=1)

    def test_qa_pakistan(self):
        a = answer("PAK")
        self.assertIn("欠中国223.8亿美元", a)
        self.assertIn("禁混算", a)
        self.assertIn("IMF WEO", a)

    def test_qa_usa_developed_gap_filled(self):
        a = answer("USA")
        self.assertIn("IDS只覆盖中低收入债务国", a)   # IDS缺口如实
        self.assertIn("122.3%", a)                      # IMF补
        self.assertIn("BIS总信贷", a)                   # BIS补

if __name__ == "__main__":
    unittest.main(verbosity=2)
