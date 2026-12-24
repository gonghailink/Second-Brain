import json, subprocess, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from bucket_check import check

SHA = "a" * 64

def snap(objects=None, **kw):
    s = {"bucket": "nexuscloud", "listed_at": "2026-12-24T18:30:00+08:00",
         "pagination_complete": True,
         "objects": objects if objects is not None else [
             {"key": "NexusPrime/brain-cold/brain-2026-12-22.json.gpg",
              "bytes": 528794, "sha256": SHA},
             {"key": "NexusPrime/brain-cold/brain-2026-12-23.json.gpg",
              "bytes": 528796, "sha256": SHA},
             {"key": "NexusPrime/brain-cold/brain-2026-12-23.manifest.json",
              "bytes": 400},
             {"key": "backup-sync-run-receipt/x-brain-2026-12-23.json.gpg.json",
              "bytes": 300},
             {"key": "backup-sync-dryrun-receipt/y.json", "bytes": 200}]}
    s.update(kw); return s

class BucketCheck(unittest.TestCase):
    def test_good_listing_classified(self):
        r = check(snap())
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual((r["packs"], r["manifests"], r["receipts"],
                          r["dryrun_receipts"]), (2, 1, 1, 1))
        self.assertEqual(r["latest_pack_date"], "2026-12-23")
        self.assertEqual(len(r["keep2_candidates"]), 2)
        self.assertEqual(len(r["pack_without_manifest"]), 1)  # 旧包无清单只报
    def test_bucket_and_time_drift(self):
        self.assertFalse(check(snap(bucket="other"))["ok"])
        self.assertFalse(check(snap(listed_at="2026-12-24 18:30"))["ok"])
        self.assertFalse(check(snap(listed_at="2026-12-24T18:30:00"))["ok"])
    def test_pagination_must_be_complete(self):
        for kw in ({"pagination_complete": False}, {"truncated": True},
                   {"next_token": "tok"}):
            self.assertFalse(check(snap(**kw))["ok"], kw)
        s = snap(); del s["pagination_complete"]
        self.assertFalse(check(s)["ok"])
    def test_dup_escape_bytes_sha(self):
        dup = snap()["objects"] * 2
        self.assertFalse(check(snap(dup))["ok"])
        for obj in ({"key": "/NexusPrime/brain-cold/brain-2026-12-23.json.gpg", "bytes": 1},
                    {"key": "NexusPrime/brain-cold/../brain-2026-12-23.json.gpg", "bytes": 1},
                    {"key": "NexusPrime/brain-cold/brain-2026-12-23.json.gpg", "bytes": True},
                    {"key": "NexusPrime/brain-cold/brain-2026-12-23.json.gpg", "bytes": 0},
                    {"key": "NexusPrime/brain-cold/brain-2026-12-23.json.gpg",
                     "bytes": 1, "sha256": "A" * 64}):
            self.assertFalse(check(snap([obj]))["ok"], obj)
    def test_cold_prefix_unknown_file_and_bad_date(self):
        for key in ("NexusPrime/brain-cold/readme.txt",
                    "NexusPrime/brain-cold/brain-2026-02-30.json.gpg",
                    "NexusPrime/brain-cold/sub/brain-2026-12-23.json.gpg"):
            self.assertFalse(check(snap([{"key": key, "bytes": 1}]))["ok"], key)
    def test_unknown_prefix_scope_leak(self):
        objs = snap()["objects"] + [{"key": "other/file.txt", "bytes": 1}]
        r = check(snap(objs)); self.assertFalse(r["ok"])
        self.assertIn("other/file.txt", r["other"])
        self.assertTrue(check(snap(objs), allow_other=True)["ok"])
    def test_synthetic_never_counts(self):
        r = check(snap(synthetic=True))
        self.assertFalse(r["ok"]); self.assertEqual(r["verdict"], "synthetic_not_counted")
    def test_secret_fields_rejected_not_echoed(self):
        r = check(snap(api_key="should-not-echo"))
        self.assertFalse(r["ok"]); self.assertNotIn("should-not-echo", json.dumps(r))
        objs = [{"key": "backup-sync-run-receipt/x.json", "bytes": 1, "token": "nope"}]
        r = check(snap(objs)); self.assertFalse(r["ok"])
        self.assertNotIn("nope", json.dumps(r))
    def test_expected_latest_and_min_packs(self):
        self.assertTrue(check(snap(), expected_latest="2026-12-23", min_packs=2)["ok"])
        self.assertFalse(check(snap(), expected_latest="2026-12-24")["ok"])
        self.assertFalse(check(snap(), min_packs=3)["ok"])
    def test_empty_bucket_valid_but_no_packs(self):
        r = check(snap([]))
        self.assertTrue(r["ok"]); self.assertEqual(r["packs"], 0)
        self.assertIsNone(r["latest_pack_date"])
    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "snap.json"; p.write_text(json.dumps(snap()))
            ok = subprocess.run([sys.executable, str(here / "bucket_check.py"), str(p)],
                                capture_output=True, text=True)
            self.assertEqual(ok.returncode, 0, ok.stdout)
            bad = subprocess.run([sys.executable, str(here / "bucket_check.py"),
                                  str(Path(d) / "missing.json")],
                                 capture_output=True, text=True)
            self.assertEqual(bad.returncode, 2)

if __name__ == "__main__":
    unittest.main()
