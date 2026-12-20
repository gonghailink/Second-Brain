import gzip, json, unittest
from pathlib import Path
from wave2b_collector import conflict_audit, assert_same_calibre
SHELF = Path(__file__).parent / "shelf"
FILES = {"eurostat-trade": "eurostat-hicp-unemp.jsonl.gz", "un-population": "un-wpp2024-population.jsonl.gz",
         "noaa-climate": "noaa-climate.jsonl.gz", "un-sc-sanctions": "un-sc-sanctions.jsonl.gz"}
def load(fn):
    with gzip.open(SHELF / fn, "rt", encoding="utf-8") as f: return [json.loads(x) for x in f]
class Wave2b(unittest.TestCase):
    def test_shelf_rows_and_registry(self):
        for rid, fn in FILES.items():
            rows = load(fn); self.assertGreater(len(rows), 0, fn)
            self.assertTrue(all(r["registry_id"] == rid for r in rows))
            self.assertTrue(conflict_audit(rows[:50]))
    def test_conflict_labels(self):
        self.assertIn("oecd", load(FILES["eurostat-trade"])[0]["conflict_label"])
        self.assertIn("wb-wdi", load(FILES["un-population"])[0]["do_not_merge_with"])
        self.assertIn("ecmwf", load(FILES["noaa-climate"])[0]["conflict_label"])
        self.assertIn("ofac", load(FILES["un-sc-sanctions"])[0]["conflict_label"])
    def test_calibre_mix_raises(self):
        rows = load(FILES["eurostat-trade"])[:1] + load(FILES["noaa-climate"])[:1]
        with self.assertRaises(ValueError): assert_same_calibre(rows)
    def test_anchors(self):
        pop = load(FILES["un-population"])
        world = [r for r in pop if r["location"] == "World" and r["year"] == 2024][0]
        self.assertTrue(8_000_000 < world["pop_total_thousands"] < 8_300_000)
        self.assertTrue(all(r["is_forecast"] for r in pop if r["year"] > 2024))
        temp = [r for r in load(FILES["noaa-climate"]) if r["indicator"] == "global_temp_anomaly_c" and r["year"] == 2024]
        self.assertTrue(temp and 1.0 < temp[0]["value"] < 1.6)
        san = load(FILES["un-sc-sanctions"])
        self.assertTrue(any(r["kind"] == "entity" for r in san))
        ea = [r for r in load(FILES["eurostat-trade"]) if r["geo"] == "EA20" and r["indicator"] == "hicp_yoy_pct"]
        self.assertTrue(ea and all(-2 < r["value"] < 15 for r in ea))
    def test_manifest_eu_honest(self):
        m = json.loads((SHELF / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(set(m["shards"]), {"eurostat", "un-population", "noaa-climate", "sanctions"})
        for s in m["shards"].values():
            self.assertGreater(s["rows"], 0); self.assertEqual(len(s["sha256"]), 64)
        self.assertIn("eu_fsd", m["shards"]["sanctions"])  # blocked recorded, no fabricated EU rows
if __name__ == "__main__":
    unittest.main()
