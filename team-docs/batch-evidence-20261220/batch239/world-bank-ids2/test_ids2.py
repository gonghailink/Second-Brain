import gzip, io, json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ids2_collector import build_url, fetch_page, normalize, query_shelf

class FakeResp:
    def __init__(self, payload): self._b = json.dumps(payload).encode()
    def read(self): return self._b
    def __enter__(self): return self
    def __exit__(self, *a): pass

def payload(value=123.0):
    return {"lastupdated": "2026-11-05", "source": {"data": [
        {"variable": [{"concept": "Country", "id": "PAK", "value": "Pakistan"},
                      {"concept": "Series", "id": "DT.DOD.DECT.CD", "value": "x"},
                      {"concept": "Time", "id": "YR2024", "value": "2024"},
                      {"concept": "Counterpart-Area", "id": "730", "value": "China"}],
         "value": value},
        {"variable": [{"concept": "Country", "id": "AGO", "value": "Angola"},
                      {"concept": "Series", "id": "DT.DOD.DECT.CD", "value": "x"},
                      {"concept": "Time", "id": "YR2024", "value": "2024"},
                      {"concept": "Counterpart-Area", "id": "730", "value": "China"}],
         "value": None}]}}

class T(unittest.TestCase):
    def test_url(self):
        u = build_url("all", ["A", "B"], "all", "YR2024", page=2)
        self.assertIn("/country/all/series/A;B/counterpart-area/all/time/YR2024", u)
        self.assertIn("page=2", u)
    def test_normalize_null_not_zero(self):
        rows, nulls = normalize(payload())
        self.assertEqual((len(rows), nulls), (1, 1))
        self.assertEqual(rows[0]["value"], 123.0)
    def test_retry_recovers(self):
        calls = {"n": 0}
        def flaky(req):
            calls["n"] += 1
            if calls["n"] < 3: raise OSError("boom")
            return FakeResp(payload())
        stats = {}
        out = fetch_page("http://x", opener=flaky, sleep=lambda s: None, stats=stats)
        self.assertEqual(out["lastupdated"], "2026-11-05")
        self.assertEqual((stats["attempts"], stats["failures"]), (3, 2))
    def test_retry_exhausts(self):
        def dead(req): raise OSError("down")
        with self.assertRaises(OSError):
            fetch_page("http://x", opener=dead, retries=2, sleep=lambda s: None)
    def test_query(self):
        with tempfile.NamedTemporaryFile(suffix=".jsonl.gz", delete=False) as tf:
            path = tf.name
        with gzip.open(path, "wt") as f:
            for r in [{"debtor":"PAK","debtor_name":"Pakistan","creditor_code":"730",
                       "creditor":"China","series":"DT.DOD.DECT.CD","year":2024,"value":22.385e9},
                      {"debtor":"AGO","debtor_name":"Angola","creditor_code":"730",
                       "creditor":"China","series":"DT.DOD.DECT.CD","year":2024,"value":14.402e9}]:
                f.write(json.dumps(r) + "\n")
        rows = query_shelf([path], creditor="China", year=2024)
        self.assertEqual([r["debtor"] for r in rows], ["PAK", "AGO"])
        self.assertEqual(query_shelf([path], debtor="PAK")[0]["value"], 22.385e9)
        os.unlink(path)

if __name__ == "__main__":
    unittest.main(verbosity=2)
