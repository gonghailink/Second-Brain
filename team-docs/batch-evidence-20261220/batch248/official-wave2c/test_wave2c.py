import gzip, json, unittest
from pathlib import Path
from wave2c_collector import conflict_audit, assert_same_calibre
SHELF = Path(__file__).parent / "shelf"
def load(name):
    with gzip.open(SHELF / name, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f]
class T(unittest.TestCase):
    def test_shelves_and_audit(self):
        total = 0
        for f in ["bis-dsr.jsonl.gz", "bis-debt-sec.jsonl.gz", "ilo-employment.jsonl.gz", "sec-edgar-sample.jsonl.gz"]:
            rows = load(f); total += len(rows)
            self.assertTrue(rows); self.assertTrue(conflict_audit(rows))
        self.assertGreater(total, 15000)
    def test_calibre_mix_raises(self):
        rows = load("bis-dsr.jsonl.gz")[:1] + load("ilo-employment.jsonl.gz")[:1]
        with self.assertRaises(ValueError):
            assert_same_calibre(rows)
    def test_dsr_anchor(self):
        rows = [r for r in load("bis-dsr.jsonl.gz") if r["country"] == "US" and r["borrowers"] == "P"]
        self.assertTrue(rows); self.assertTrue(all(5 < r["value_pct"] < 30 for r in rows))
    def test_debtsec_total_no_double_count(self):
        rows = [r for r in load("bis-debt-sec.jsonl.gz") if r["measure"] == "I" and r["sector_imm"] == "1"
                and r["sector_ult"] == "1" and r["issue_cur_group"] == "A" and r["period"] == "2025-Q1"]
        self.assertEqual(len(rows), 1)
        self.assertGreater(rows[0]["value_usd_mn"], 20_000_000)  # >$20tn outstanding
    def test_ilo_modelled_labelled_no_future(self):
        rows = load("ilo-employment.jsonl.gz")
        self.assertTrue(all(r["year"] <= 2025 for r in rows))
        self.assertTrue(all("modelled" in r["conflict_label"] for r in rows))
        chn = [r for r in rows if r["country"] == "CHN" and r["year"] == 2024
               and r["indicator"] == "unemployment_rate_pct"]
        self.assertEqual(len(chn), 1); self.assertAlmostEqual(chn[0]["value_pct"], 4.59, places=2)
    def test_sec_sample(self):
        rows = load("sec-edgar-sample.jsonl.gz")
        self.assertEqual({r["ticker"] for r in rows}, {"AAPL", "MSFT", "NVDA", "AMZN", "JPM"})
        self.assertTrue(all(r["form"] == "10-K" and r["accn"] for r in rows))
if __name__ == "__main__":
    unittest.main()
