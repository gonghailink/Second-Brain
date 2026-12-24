#!/usr/bin/env python3
import json, subprocess, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import verify_check as vc

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def receipt():
    checks = []
    for i, name in enumerate(vc.CHECKS):
        checks.append({
            "name": name, "status": "pass",
            "checked_at": f"2026-12-24T18:{10 + i:02d}:00+08:00",
            "evidence_sha256": str(i + 1) * 64,
            "detail_code": "ok"})
    return {"verify_version": 1, "kind": "backup-verification-receipt",
            "verification_id": "backup-verify-2026-12-24-ab12",
            "status": "verified",
            "started_at": "2026-12-24T18:00:00+08:00",
            "completed_at": "2026-12-24T18:30:00+08:00",
            "verifier": "deeprhys-chair", "synthetic": False,
            "package": {"name": "brain-2026-12-24.json.gpg",
                        "bytes": 1000, "sha256": "a" * 64,
                        "encrypted": True},
            "manifest": {"name": "brain-2026-12-24.manifest.json",
                         "bytes": 200, "sha256": "b" * 64,
                         "ciphertext_bytes": 1000,
                         "ciphertext_sha256": "a" * 64,
                         "entries_count": 42},
            "sync_receipt": {
                "started_at": "2026-12-24T05:30:00+08:00",
                "package_name": "brain-2026-12-24.json.gpg",
                "bytes": 1000, "sha256": "a" * 64,
                "remote_key": "NexusPrime/brain-cold/brain-2026-12-24.json.gpg",
                "outcome": "synced_readback_ok"},
            "checks": checks,
            "declared_pass_count": 5, "declared_fail_count": 0,
            "declared_skipped_count": 0,
            "plaintext_present": False, "source_retained": True}


class VerifyCheckTest(unittest.TestCase):
    def test_verified(self):
        r = vc.check(receipt(), as_of=AS_OF)
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["verdict"], "verified")
        self.assertEqual(r["pass_count"], 5)
        self.assertEqual(r["package_date"], "2026-12-24")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_no_artifact(self):
        for bad in (None, {}, []):
            r = vc.check(bad, as_of=AS_OF)
            self.assertFalse(r["ok"])
            self.assertEqual(r["verdict"], "incomplete")

    def test_partial_and_failed_not_verified(self):
        b = receipt()
        b["checks"][4].update(status="skipped", detail_code="not_run")
        b["status"] = "partial"
        b["declared_pass_count"] = 4
        b["declared_skipped_count"] = 1
        r = vc.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "partial")
        b = receipt()
        b["checks"][0].update(status="fail", detail_code="mismatch")
        b["status"] = "failed"
        b["declared_pass_count"] = 4
        b["declared_fail_count"] = 1
        r = vc.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "failed")

    def test_status_cannot_mask_skip_or_fail(self):
        b = receipt()
        b["checks"][4].update(status="skipped", detail_code="not_run")
        b["declared_pass_count"] = 4
        b["declared_skipped_count"] = 1
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("不冒充全过" in i for i in r["issues"]))

    def test_checks_must_be_exact_order(self):
        b = receipt(); b["checks"] = b["checks"][:4]
        b["declared_pass_count"] = 4
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("恰按序" in i for i in r["issues"]))
        b = receipt(); b["checks"][0], b["checks"][1] = \
            b["checks"][1], b["checks"][0]
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("恰按序" in i for i in r["issues"]))

    def test_manifest_cross_check(self):
        b = receipt(); b["manifest"]["ciphertext_sha256"] = "c" * 64
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("ciphertext_sha256" in i for i in r["issues"]))
        b = receipt()
        b["manifest"]["name"] = "brain-2026-12-23.manifest.json"
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("manifest 日期" in i for i in r["issues"]))
        b = receipt(); b["manifest"]["entries_count"] = 29
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("entries_count" in i for i in r["issues"]))

    def test_sync_receipt_cross_check(self):
        b = receipt(); b["sync_receipt"]["sha256"] = "c" * 64
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("sync_receipt.sha256" in i for i in r["issues"]))
        b = receipt(); b["sync_receipt"]["outcome"] = "dryrun_ok"
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("outcome" in i for i in r["issues"]))
        b = receipt()
        b["sync_receipt"]["started_at"] = "2026-12-24T19:00:00+08:00"
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("未同步先复验" in i for i in r["issues"]))

    def test_evidence_distinct_and_not_package(self):
        b = receipt()
        b["checks"][1]["evidence_sha256"] = \
            b["checks"][0]["evidence_sha256"]
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("同一证据冒充" in i for i in r["issues"]))
        b = receipt(); b["checks"][0]["evidence_sha256"] = "a" * 64
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("不得等于 package" in i for i in r["issues"]))

    def test_declared_counts_drift(self):
        b = receipt(); b["declared_pass_count"] = 4
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("declared_pass_count" in i for i in r["issues"]))

    def test_time_window_future_and_naive(self):
        b = receipt()
        b["checks"][2]["checked_at"] = "2026-12-24T17:59:00+08:00"
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("早于复验 started_at" in i for i in r["issues"]))
        b = receipt(); b["completed_at"] = "2026-12-24T21:00:00+08:00"
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("未来" in i for i in r["issues"]))
        b = receipt(); b["started_at"] = "2026-12-24T18:00:00"
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("带时区" in i for i in r["issues"]))

    def test_plaintext_source_and_unencrypted(self):
        b = receipt(); b["plaintext_present"] = True
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("plaintext_present" in i for i in r["issues"]))
        b = receipt(); b["source_retained"] = False
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("source_retained" in i for i in r["issues"]))
        b = receipt(); b["package"]["encrypted"] = False
        r = vc.check(b, as_of=AS_OF)
        self.assertTrue(any("encrypted" in i for i in r["issues"]))

    def test_synthetic_and_credential_not_echoed(self):
        b = receipt(); b["synthetic"] = True
        r = vc.check(b, as_of=AS_OF)
        self.assertEqual(r["verdict"], "synthetic_not_counted")
        b = receipt(); b["checks"][0]["api_key"] = "SHOULD-NOT-ECHO"
        r = vc.check(b, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertNotIn("SHOULD-NOT-ECHO", json.dumps(r))

    def test_expected_package_sha_cross_check(self):
        r = vc.check(receipt(), as_of=AS_OF,
                     expected_package_sha256="a" * 64)
        self.assertTrue(r["ok"], r)
        r = vc.check(receipt(), as_of=AS_OF,
                     expected_package_sha256="e" * 64)
        self.assertTrue(any("漂移" in i for i in r["issues"]))
        with self.assertRaises(ValueError):
            vc.check(receipt(), expected_package_sha256="short")

    def test_cli_exit_codes(self):
        here = Path(__file__).parent
        p = subprocess.run([sys.executable, str(here / "verify_check.py")],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 1)
        self.assertIn("无整包复验回执实物", p.stdout)
        p = subprocess.run([sys.executable, str(here / "verify_check.py"),
                            "-", "--as-of", "2026-12-24T20:00:00+08:00"],
                           input=json.dumps(receipt()),
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        p = subprocess.run([sys.executable, str(here / "verify_check.py"),
                            "/nonexistent/receipt.json"],
                           capture_output=True, text=True)
        self.assertEqual(p.returncode, 2)


if __name__ == "__main__":
    unittest.main()
