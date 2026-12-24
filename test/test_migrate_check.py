#!/usr/bin/env python3
import copy, json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import migrate_check as mc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def components(prefix):
    return [
        {"role": "package", "key": f"{prefix}/brain-2026-12-24.json.gpg",
         "bytes": 1000, "sha256": "a" * 64, "encrypted": True},
        {"role": "manifest", "key": f"{prefix}/brain-2026-12-24.manifest.json",
         "bytes": 200, "sha256": "b" * 64},
        {"role": "receipt",
         "key": f"{prefix}/2026-12-24T05-30-00+08-00-brain-2026-12-24.json.gpg.json",
         "bytes": 100, "sha256": "c" * 64},
    ]


def receipt():
    return {"migrate_version": 1, "kind": "backup-migration-receipt",
            "migration_id": "backup-migrate-2026-12-24-ab12",
            "status": "migrated_verified",
            "started_at": "2026-12-24T18:00:00+08:00",
            "copied_at": "2026-12-24T18:10:00+08:00",
            "verified_at": "2026-12-24T18:20:00+08:00",
            "completed_at": "2026-12-24T18:30:00+08:00",
            "source_label": "r2-nexuscloud",
            "destination_label": "offline-disk",
            "synthetic": False, "declared_count": 3,
            "declared_total_bytes": 1300,
            "source_components": components("NexusPrime/brain-cold"),
            "destination_components": components("cold-backup"),
            "verification": {"method": "sha256_readback",
                             "readback_count": 3},
            "source_retained": True, "source_deleted": False}


class MigrateCheckTest(unittest.TestCase):
    def test_verified(self):
        r = mc.check(receipt(), as_of=AS_OF)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "migration_verified")
        self.assertEqual(r["component_count"], 3)
        self.assertEqual(r["total_bytes"], 1300)
        self.assertEqual(r["package_date"], "2026-12-24")
        self.assertTrue(r["source_retained"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_no_artifact(self):
        for bad in (None, {}, []):
            r = mc.check(bad, as_of=AS_OF)
            self.assertFalse(r["ok"])
            self.assertEqual(r["verdict"], "incomplete")

    def test_not_verified_status(self):
        b = receipt(); b["status"] = "copied"
        r = mc.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "not_verified")

    def test_destination_missing_component(self):
        b = receipt(); b["destination_components"] = \
            b["destination_components"][:2]
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("件数" in i for i in r["issues"]))

    def test_destination_sha_drift(self):
        b = receipt(); b["destination_components"][0]["sha256"] = "d" * 64
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("sha256 集合不对平" in i for i in r["issues"]))

    def test_destination_bytes_drift(self):
        b = receipt(); b["destination_components"][0]["bytes"] = 999
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("总字节" in i for i in r["issues"]))
        self.assertTrue(any("role/bytes 不对平" in i for i in r["issues"]))

    def test_renamed_destination_rejected(self):
        b = receipt()
        b["destination_components"][1]["key"] = \
            "cold-backup/renamed.manifest.json"
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("文件名集合不对平" in i for i in r["issues"]))

    def test_source_deleted_never_authorized(self):
        b = receipt(); b["source_deleted"] = True
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("不授权删除" in i for i in r["issues"]))
        b = receipt(); b["source_retained"] = False
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("source_retained" in i for i in r["issues"]))

    def test_verification_must_readback_all(self):
        b = receipt(); b["verification"]["method"] = "size_only"
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("sha256_readback" in i for i in r["issues"]))
        b = receipt(); b["verification"]["readback_count"] = 2
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("readback_count" in i for i in r["issues"]))

    def test_time_order_future_and_naive(self):
        b = receipt(); b["verified_at"] = "2026-12-24T18:05:00+08:00"
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("时序倒置" in i for i in r["issues"]))
        b = receipt(); b["completed_at"] = "2026-12-24T21:00:00+08:00"
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("未来" in i for i in r["issues"]))
        b = receipt(); b["started_at"] = "2026-12-24T18:00:00"
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("带时区" in i for i in r["issues"]))

    def test_same_labels_and_declared_drift(self):
        b = receipt(); b["destination_label"] = "r2-nexuscloud"
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("原地登记" in i for i in r["issues"]))
        b = receipt(); b["declared_total_bytes"] = 1299
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("declared_total_bytes" in i for i in r["issues"]))

    def test_unencrypted_plaintext_and_missing_receipt(self):
        b = receipt(); del b["destination_components"][0]["encrypted"]
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("encrypted" in i for i in r["issues"]))
        b = receipt(); b["source_components"][0]["plaintext"] = True
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("plaintext" in i for i in r["issues"]))
        b = receipt()
        for side in ("source_components", "destination_components"):
            b[side] = b[side][:2]
        b["declared_count"] = 2; b["declared_total_bytes"] = 1200
        b["verification"]["readback_count"] = 2
        r = mc.check(b, as_of=AS_OF)
        self.assertTrue(any("receipt 至少一张" in i for i in r["issues"]))

    def test_synthetic_and_credential_not_echoed(self):
        b = receipt(); b["synthetic"] = True
        r = mc.check(b, as_of=AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        b = receipt(); b["destination_components"][0]["api_key"] = \
            "SHOULD-NOT-ECHO"
        r = mc.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertNotIn("SHOULD-NOT-ECHO", json.dumps(r))

    def test_expected_package_sha_cross_check(self):
        r = mc.check(receipt(), as_of=AS_OF,
                     expected_package_sha256="a" * 64)
        self.assertTrue(r["ok"], r)
        r = mc.check(receipt(), as_of=AS_OF,
                     expected_package_sha256="e" * 64)
        self.assertTrue(any("漂移" in i for i in r["issues"]))
        with self.assertRaises(ValueError):
            mc.check(receipt(), expected_package_sha256="short")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "migrate_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("无迁移回执实物", p.stdout)
        p = subprocess.run([sys.executable, str(here / "migrate_check.py"),
                            "-", "--as-of", "2026-12-24T20:00:00+08:00"],
                           input=json.dumps(receipt()),
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        p = subprocess.run([sys.executable, str(here / "migrate_check.py"),
                            "/nonexistent/receipt.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
