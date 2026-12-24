#!/usr/bin/env python3
import copy, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import export_check as ec

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def bundle():
    comps = [
        {"role": "package", "key": "NexusPrime/brain-cold/brain-2026-12-24.json.gpg",
         "bytes": 1000, "sha256": "a" * 64, "encrypted": True},
        {"role": "manifest", "key": "NexusPrime/brain-cold/brain-2026-12-24.manifest.json",
         "bytes": 200, "sha256": "b" * 64},
        {"role": "receipt",
         "key": "backup-sync-run-receipt/2026-12-24T05-30-00+08-00-brain-2026-12-24.json.gpg.json",
         "bytes": 100, "sha256": "c" * 64},
    ]
    return {"export_version": 1, "kind": "backup-export-bundle",
            "export_id": "backup-export-2026-12-24-ab12",
            "exported_at": "2026-12-24T19:00:00+08:00",
            "source_label": "r2-nexuscloud", "destination_label": "offline-disk",
            "synthetic": False, "declared_count": 3,
            "declared_total_bytes": 1300, "components": comps}


class ExportCheckTest(unittest.TestCase):
    def test_ready(self):
        r = ec.check(bundle(), as_of=AS_OF)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "export_ready")
        self.assertEqual(r["total_bytes"], 1300)
        self.assertEqual(r["package_date"], "2026-12-24")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_no_artifact(self):
        for bad in (None, {}, []):
            r = ec.check(bad, as_of=AS_OF)
            self.assertFalse(r["ok"])
            self.assertEqual(r["verdict"], "incomplete")

    def test_missing_receipt_not_ready(self):
        b = bundle(); b["components"] = b["components"][:2]
        b["declared_count"] = 2; b["declared_total_bytes"] = 1200
        r = ec.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertTrue(any("receipt" in i for i in r["issues"]))

    def test_two_packages_rejected(self):
        b = bundle()
        dup = copy.deepcopy(b["components"][0])
        dup["key"] = "x/brain-2026-12-24.json.gpg"; dup["sha256"] = "d" * 64
        b["components"].append(dup)
        b["declared_count"] = 4; b["declared_total_bytes"] = 2300
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("package 须恰一件" in i for i in r["issues"]))

    def test_date_mismatch_package_manifest(self):
        b = bundle()
        b["components"][1]["key"] = "x/brain-2026-12-23.manifest.json"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("不对平" in i for i in r["issues"]))

    def test_declared_totals_drift(self):
        b = bundle(); b["declared_total_bytes"] = 1299
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("declared_total_bytes" in i for i in r["issues"]))
        b = bundle(); b["declared_count"] = 4
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("declared_count" in i for i in r["issues"]))

    def test_unencrypted_and_plaintext_rejected(self):
        b = bundle(); del b["components"][0]["encrypted"]
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("encrypted" in i for i in r["issues"]))
        b = bundle(); b["components"][0]["plaintext"] = True
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("plaintext" in i for i in r["issues"]))

    def test_duplicate_key_and_sha(self):
        b = bundle(); b["components"][2]["key"] = b["components"][1]["key"]
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("key 重复" in i for i in r["issues"]))
        b = bundle(); b["components"][2]["sha256"] = "a" * 64
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("sha256" in i and "重复" in i for i in r["issues"]))

    def test_same_source_destination_and_future(self):
        b = bundle(); b["destination_label"] = "r2-nexuscloud"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("原地导出" in i for i in r["issues"]))
        b = bundle(); b["exported_at"] = "2026-12-24T21:00:00+08:00"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("未来" in i for i in r["issues"]))

    def test_export_id_date_mismatch_and_naive_time(self):
        b = bundle(); b["export_id"] = "backup-export-2026-12-23-ab12"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("export_id 日期" in i for i in r["issues"]))
        b = bundle(); b["exported_at"] = "2026-12-24T19:00:00"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("带时区" in i for i in r["issues"]))

    def test_synthetic_and_credential_not_echoed(self):
        b = bundle(); b["synthetic"] = True
        r = ec.check(b, as_of=AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        b = bundle(); b["components"][0]["api_key"] = "SHOULD-NOT-ECHO"
        r = ec.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertNotIn("SHOULD-NOT-ECHO", json.dumps(r))

    def test_expected_sha_cross_check(self):
        r = ec.check(bundle(), as_of=AS_OF,
                     expected_sha256={"package": "a" * 64})
        self.assertTrue(r["ok"], r)
        r = ec.check(bundle(), as_of=AS_OF,
                     expected_sha256={"package": "e" * 64})
        self.assertTrue(any("漂移" in i for i in r["issues"]))
        with self.assertRaises(ValueError):
            ec.check(bundle(), expected_sha256={"bogus": "a" * 64})

    def test_bad_key_and_receipt_prefix(self):
        b = bundle(); b["components"][0]["key"] = "../brain-2026-12-24.json.gpg"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("相对路径" in i for i in r["issues"]))
        b = bundle(); b["components"][2]["key"] = "elsewhere/receipt.json"
        r = ec.check(b, as_of=AS_OF)
        self.assertTrue(any("前缀" in i for i in r["issues"]))

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "export_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("无导出清单实物", p.stdout)
        p = subprocess.run([sys.executable, str(here / "export_check.py"), "-",
                            "--as-of", "2026-12-24T20:00:00+08:00"],
                           input=json.dumps(bundle()),
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        p = subprocess.run([sys.executable, str(here / "export_check.py"),
                            "/nonexistent/bundle.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
