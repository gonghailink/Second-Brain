#!/usr/bin/env python3
"""manifest_check 测试：好清单/字段闸/gateway 明标/密文实算/_meta 互证/CLI。"""
import hashlib, json, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from manifest_check import check_manifest, hash_file, main

CIPHER = b"fake-ciphertext-bytes"
SHA = hashlib.sha256(CIPHER).hexdigest()


def good(**over):
    m = {"schema_version": 1, "date": "2026-12-25",
         "brain_version": "4.2.1", "export_schema_version": 3,
         "gateway_version": None, "gateway_version_source": "unreachable",
         "git_sha": "6ab9fc9e0", "workflow_run_id": 123456,
         "entries_count": 42, "ciphertext_bytes": len(CIPHER),
         "ciphertext_sha256": SHA,
         "exported_at_utc": "2026-12-24T21:30:00Z"}
    m.update(over)
    return m


META = {"brain_version": "4.2.1", "export_schema_version": 3,
        "exported_at": "2026-12-24T21:30:00Z", "entries_count": 42}


class ManifestCheckTest(unittest.TestCase):
    def test_good_with_cipher_and_meta(self):
        r = check_manifest(good(), (len(CIPHER), SHA), dict(META),
                           "backups/brain-2026-12-25.manifest.json",
                           "4.2.1", 3, "2026-12-25")
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual(r["fields"], 12)  # 11 + gateway source 明标
        self.assertTrue(r["ciphertext_checked"] and r["meta_checked"])

    def test_missing_and_extra_fields_no_echo(self):
        m = good(passphrase="should-not-echo")
        del m["git_sha"]
        r = check_manifest(m)
        self.assertFalse(r["ok"])
        joined = " ".join(r["errors"])
        self.assertIn("passphrase", joined)
        self.assertNotIn("should-not-echo", joined)
        self.assertIn("git_sha", joined)

    def test_gateway_null_needs_unreachable_mark(self):
        m = good()
        del m["gateway_version_source"]
        self.assertFalse(check_manifest(m)["ok"])
        self.assertTrue(check_manifest(
            good(gateway_version="2.23.0",
                 gateway_version_source="probe"))["ok"])
        self.assertFalse(check_manifest(
            good(gateway_version="2.23.0"))["ok"])  # source 仍 unreachable 矛盾

    def test_entries_and_types_fail_closed(self):
        self.assertFalse(check_manifest(good(entries_count=29))["ok"])
        self.assertFalse(check_manifest(good(entries_count=True))["ok"])
        self.assertFalse(check_manifest(good(ciphertext_bytes=0))["ok"])
        self.assertFalse(check_manifest(good(ciphertext_sha256="XYZ"))["ok"])
        self.assertFalse(check_manifest(good(workflow_run_id=0))["ok"])
        self.assertFalse(check_manifest(good(schema_version=2))["ok"])

    def test_ciphertext_mismatch_is_drift(self):
        r = check_manifest(good(), (len(CIPHER) + 1, "0" * 64))
        self.assertFalse(r["ok"])
        self.assertTrue(r["drift"])

    def test_meta_mismatch_is_drift(self):
        bad = dict(META, entries_count=41)
        r = check_manifest(good(), None, bad)
        self.assertFalse(r["ok"])
        self.assertTrue(r["drift"])
        bad2 = dict(META, brain_version="9.9.9")
        self.assertTrue(check_manifest(good(), None, bad2)["drift"])

    def test_name_date_and_expected_drift(self):
        r = check_manifest(good(), None, None,
                           "brain-2026-12-24.manifest.json")
        self.assertFalse(r["ok"])
        self.assertTrue(r["drift"])
        r2 = check_manifest(good(), None, None, None, "4.2.3")
        self.assertTrue(r2["drift"])
        self.assertFalse(check_manifest(
            good(exported_at_utc="2026-12-20T21:30:00Z"))["ok"])
        self.assertFalse(check_manifest(
            good(exported_at_utc="2026-12-24T21:30:00"))["ok"])  # 无时区

    def test_cli_exit_codes_and_hash_file(self):
        with tempfile.TemporaryDirectory() as td:
            td = Path(td)
            cipher = td / "brain-2026-12-25.json.gpg"
            cipher.write_bytes(CIPHER)
            self.assertEqual(hash_file(cipher), (len(CIPHER), SHA))
            mf = td / "brain-2026-12-25.manifest.json"
            mf.write_text(json.dumps(good()), encoding="utf-8")
            meta = td / "meta.json"
            meta.write_text(json.dumps({"_meta": META}), encoding="utf-8")
            self.assertEqual(main([str(mf), "--ciphertext", str(cipher),
                                   "--meta", str(meta)]), 0)
            mf.write_text(json.dumps(good(entries_count=1)), encoding="utf-8")
            self.assertEqual(main([str(mf)]), 1)
            self.assertEqual(main([str(td / "nope.json")]), 2)
            out = subprocess.run(
                [sys.executable, str(Path(__file__).parent / "manifest_check.py"),
                 str(mf)], capture_output=True, text=True)
            self.assertEqual(out.returncode, 1)


if __name__ == "__main__":
    unittest.main()
