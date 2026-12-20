import gzip, json, unittest
from pathlib import Path
SHELF = Path(__file__).parent / "shelf"
def load(n):
    with gzip.open(SHELF / n, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f]
class T(unittest.TestCase):
    def test_usda(self):
        rows = load("usda-psd-grains-2020plus.jsonl.gz")
        self.assertGreater(len(rows), 20000)
        self.assertTrue(all(r["source"] == "usda-psd" and "do not merge" in r["conflict_label"] for r in rows))
        cn = [r for r in rows if r["commodity"] == "Wheat" and r["country"] == "China" and r["market_year"] == 2025 and r["attribute"] == "Production"]
        self.assertEqual(len(cn), 1); self.assertGreater(cn[0]["value"], 100000)
    def test_ofac(self):
        rows = load("ofac-sdn.jsonl.gz")
        self.assertGreater(len(rows), 15000)
        self.assertTrue(all(r["source"] == "ofac-sdn" for r in rows))
        self.assertGreater(len([r for r in rows if "RUSSIA" in r["program"]]), 1000)
    def test_fao_ffpi_stale_labelled(self):
        rows = load("fao-ffpi.jsonl.gz")
        self.assertEqual(rows[-1]["month"], "Mar-18")  # entrance alive, data frozen: must stay labelled
        self.assertTrue(all("do not merge" in r["conflict_label"] for r in rows))
    def test_manifest(self):
        m = json.loads((SHELF / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(set(m["shards"]), {"usda-psd-grains", "ofac-sdn", "fao-ffpi"})
        self.assertIn("fenix_api", m["fao_probe"])
    def test_no_merge_sources(self):
        srcs = set()
        for n in ["usda-psd-grains-2020plus.jsonl.gz", "ofac-sdn.jsonl.gz", "fao-ffpi.jsonl.gz"]:
            srcs |= {r["source"] for r in load(n)}
        self.assertEqual(srcs, {"usda-psd", "ofac-sdn", "fao-ffpi"})
if __name__ == "__main__":
    unittest.main(verbosity=2)
