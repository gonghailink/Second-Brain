import gzip, json, unittest
from pathlib import Path
from wave2_collector import conflict_audit, assert_same_calibre, REG_IDS
SHELF = Path(__file__).parent / "shelf"
FILES = {"oecd": "oecd-cli-2023plus.jsonl.gz", "who-gho": "who-gho-2015plus.jsonl.gz",
         "usgs": "usgs-quake-m45-90d.jsonl.gz", "unhcr": "unhcr-population.jsonl.gz"}

def load(name):
    with gzip.open(SHELF / name, "rt", encoding="utf-8") as f:
        return [json.loads(x) for x in f]

class Wave2(unittest.TestCase):
    def test_shelf_rows_and_registry(self):
        for rid, fn in FILES.items():
            rows = load(fn)
            self.assertGreater(len(rows), 0, fn)
            self.assertTrue(all(r["registry_id"] == rid for r in rows))
            self.assertTrue(conflict_audit(rows[:50]))

    def test_conflict_labels(self):
        oecd = load(FILES["oecd"])[0]
        self.assertIn("eurostat", oecd["conflict_label"])
        who = load(FILES["who-gho"])[0]
        self.assertIn("do not merge", who["conflict_label"])

    def test_calibre_mix_raises(self):
        rows = load(FILES["oecd"])[:1] + load(FILES["who-gho"])[:1]
        with self.assertRaises(ValueError):
            assert_same_calibre(rows)

    def test_anchors(self):
        unhcr = [r for r in load(FILES["unhcr"]) if r["scope"] == "global" and r["year"] == 2023]
        self.assertEqual(unhcr[0]["refugees"], 31637408)
        quakes = load(FILES["usgs"])
        self.assertTrue(all(r["mag"] >= 4.5 for r in quakes if r["mag"] is not None))
        who = [r for r in load(FILES["who-gho"]) if r["country"] == "CHN"
               and r["indicator_name"] == "life_expectancy_years"]
        self.assertTrue(who and 70 < max(who, key=lambda x: x["year"])["value"] < 90)

    def test_manifest(self):
        m = json.loads((SHELF / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(set(m["shards"]), {"oecd-cli", "who-gho", "usgs-quake", "unhcr"})
        for s in m["shards"].values():
            self.assertGreater(s["rows"], 0); self.assertEqual(len(s["sha256"]), 64)

if __name__ == "__main__":
    unittest.main()
