import gzip
import json
import os
import unittest

from wave1_collector import (comtrade_url, mirror_gap, normalize_comtrade,
                             normalize_portwatch, portwatch_url)

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name):
    with gzip.open(os.path.join(HERE, "shelf", name), "rt", encoding="utf-8") as fh:
        return [json.loads(line) for line in fh]


class TestWave1(unittest.TestCase):
    def test_comtrade_url_single_period(self):
        u = comtrade_url(2023)
        self.assertIn("period=2023", u)
        self.assertIn("preview", u)

    def test_normalize_drops_self_and_labels_conflict(self):
        rows = normalize_comtrade([
            {"reporterCode": 156, "partnerCode": 156, "refYear": 2023,
             "flowCode": "X", "cmdCode": "TOTAL", "primaryValue": 1},
            {"reporterCode": 156, "partnerCode": 842, "refYear": 2023,
             "flowCode": "X", "cmdCode": "TOTAL", "primaryValue": 10,
             "fobvalue": 10, "cifvalue": None}])
        self.assertEqual(len(rows), 1)
        self.assertIn("do not merge", rows[0]["conflict_label"])

    def test_mirror_gap_never_merges(self):
        rows = normalize_comtrade([
            {"reporterCode": 156, "partnerCode": 842, "refYear": 2023,
             "flowCode": "X", "cmdCode": "TOTAL", "primaryValue": 100,
             "fobvalue": 100, "cifvalue": None},
            {"reporterCode": 842, "partnerCode": 156, "refYear": 2023,
             "flowCode": "M", "cmdCode": "TOTAL", "primaryValue": 90,
             "fobvalue": 85, "cifvalue": 90}])
        g = mirror_gap(rows, 156, 842, 2023)
        self.assertEqual(g["gap_pct_vs_export"], -10.0)
        self.assertEqual(g["export_reported_usd"], 100)
        self.assertEqual(g["import_reported_usd"], 90)

    def test_portwatch_url_and_label(self):
        self.assertIn("Daily_Chokepoints_Data", portwatch_url(
            "Daily_Chokepoints_Data", "date>='2026-11-14'"))
        rows = normalize_portwatch(
            [{"attributes": {"date": "2026-12-13", "portname": "Suez Canal",
                             "n_total": 37, "ObjectId": 1}}], "chokepoint")
        self.assertNotIn("ObjectId", rows[0])
        self.assertIn("separate", rows[0]["conflict_label"])

    def test_shelf_live_samples(self):
        com = load("comtrade-total-2022-2024.jsonl.gz")
        self.assertGreater(len(com), 100)
        g = mirror_gap(com, 156, 842, 2023)
        self.assertIsNotNone(g)
        self.assertGreater(g["export_reported_usd"], 4e11)
        choke = load("portwatch-chokepoints-30d.jsonl.gz")
        self.assertGreater(len(choke), 500)
        self.assertTrue(any(r["portname"] == "Suez Canal" for r in choke))
        ports = load("portwatch-ports-top20-30d.jsonl.gz")
        self.assertGreater(len(ports), 300)


if __name__ == "__main__":
    unittest.main()
