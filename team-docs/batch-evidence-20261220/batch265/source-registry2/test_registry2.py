import unittest, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from registry2_audit import load, audit, freshness_status
class T(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.reg = load(); cls.by = {s["id"]: s for s in cls.reg["sources"]}
    def test_audit_counts(self):
        a = audit(self.reg)
        self.assertEqual((a["sources"], a["alchemy"]), (69, 7))
    def test_sem_five_split(self):
        for i in ["sem-cn-tax","sem-us-labor","sem-cn-court","sem-us-housing","sem-cn-health"]:
            self.assertEqual(self.by[i]["split_from"], "semantic-legal")
            self.assertIn("真卡", self.by[i]["existing_status"])
        self.assertIn("新挂载禁用", self.by["semantic-legal"]["existing_status"])
        # us-labor不挂bls-bea防错位
        self.assertNotIn("bls", self.by["sem-us-labor"]["id"])
    def test_wave2c_status(self):
        self.assertIn("7457", self.by["bis-ids-sec"]["existing_status"])
        self.assertIn("WS_DEBT_SEC2_PUB", self.by["bis-ids-sec"]["entry"])
        self.assertIn("5866", self.by["ilo"]["existing_status"])
        self.assertIn("937", self.by["sec-edgar"]["existing_status"])
    def test_wave3_status_no_fabrication(self):
        for i in ["wto","eia"]:
            self.assertIn("只登记不注册", self.by[i]["existing_status"])
        for i in ["iea","iata"]:
            self.assertIn("付费", self.by[i]["existing_status"])
        self.assertIn("148", self.by["ecmwf"]["existing_status"])
    def test_sla_all_and_portwatch(self):
        self.assertTrue(all(s["freshness_sla"]["sla_days"] for s in self.reg["sources"]))
        self.assertEqual(self.by["imf-portwatch"]["freshness_sla"]["sla_days"], 12)
        self.assertEqual(self.by["wb-ids"]["freshness_sla"]["sla_days"], 400)
        self.assertEqual(self.by["sem-cn-tax"]["freshness_sla"]["sla_days"], 180)
    def test_freshness_status(self):
        s = self.by["ofac"]
        self.assertEqual(freshness_status(s, None), "grey_missing")
        self.assertEqual(freshness_status(s, 9999), "stale")
        self.assertEqual(freshness_status(s, 0), "fresh")
    def test_alchemy_components_exist(self):
        for ind in self.reg["alchemy_indicators"]:
            for c in ind["components"]:
                self.assertIn(c, self.by)
    def test_long_en_not_claimed_split(self):
        self.assertNotIn("sem-long-en", self.by)
        self.assertIn("等价待核", self.by["semantic-legal"]["note_long_en"])
if __name__ == "__main__":
    unittest.main()
