#!/usr/bin/env python3
"""v8 两席候选包样机测试（batch1765）。"""
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comms_format_guard as base
import comms_format_guard_v8 as v8

PACK = Path(__file__).resolve().parent


class TestPack(unittest.TestCase):
    def test_verify_pack_ok(self):
        r = v8.verify_pack()
        self.assertTrue(r["ok"], r["problems"])
        self.assertGreaterEqual(r["files_checked"], 5)
        self.assertFalse(r["production_decision"])

    def test_bundled_v7_hash_unchanged(self):
        self.assertEqual(v8.sha256_of(PACK / "comms_format_guard_v7.py")[:8],
                         "31b23c93")
        self.assertEqual(v8.sha256_of(PACK / "comms_format_guard.py")[:8],
                         "47b2317d")

    def test_tamper_named(self):
        with tempfile.TemporaryDirectory() as td:
            dst = Path(td) / "pack"
            shutil.copytree(PACK, dst,
                            ignore=shutil.ignore_patterns("__pycache__"))
            f = dst / "comms_format_guard_v7.py"
            f.write_bytes(f.read_bytes() + b"\n# tamper\n")
            r = v8.verify_pack(dst)
            self.assertFalse(r["ok"])
            self.assertTrue(any("comms_format_guard_v7.py" in p
                                for p in r["problems"]))

    def test_missing_named(self):
        with tempfile.TemporaryDirectory() as td:
            dst = Path(td) / "pack"
            shutil.copytree(PACK, dst,
                            ignore=shutil.ignore_patterns("__pycache__"))
            (dst / "INSTALL.md").unlink()
            r = v8.verify_pack(dst)
            self.assertFalse(r["ok"])
            self.assertIn("missing:INSTALL.md", r["problems"])

    def test_receipt_three_numbers_both_seats(self):
        for seat, prefix in (("commander", "CMD"), ("liudi", "LIUDI")):
            r = v8.receipt_three_numbers(seat)
            self.assertEqual(r["v7_sha8"], "31b23c93")
            self.assertEqual(r["self_test"], "14/14")
            self.assertEqual(r["first_letter_id"], "待首封")
            self.assertEqual(r["prefix"], prefix)
            self.assertTrue(r["verify_ok"])

    def test_receipt_with_first_letter(self):
        r = v8.receipt_three_numbers("liudi", "LIUDI202612210002")
        self.assertEqual(r["first_letter_id"], "LIUDI202612210002")

    def test_unknown_seat_rejected(self):
        with self.assertRaises(ValueError):
            v8.receipt_three_numbers("gemini")

    def test_alignment_options_not_prejudged(self):
        self.assertEqual(set(v8.ALIGNMENT_DECISION_OPTIONS),
                         {"expand_hint_enum", "heartbeat_exemption"})
        man = v8.load_manifest()
        self.assertIsNone(man["alignment_decision"])

    def test_rollback_is_v6_baseline(self):
        r = v8.rollback_plan()
        self.assertEqual(r["send_flow_sha8"], "99068462")
        self.assertEqual(r["self_test"], "34/34")

    def test_production_enable_refused(self):
        r = v8.enable_production()
        self.assertFalse(r["enabled"])
        self.assertFalse(r["production_decision"])
        self.assertFalse(v8.PRODUCTION_DECISION)

    def test_manifest_flags(self):
        man = v8.load_manifest()
        self.assertEqual(man["pack"], "comms-format-guard-v8")
        self.assertFalse(man["production_decision"])
        self.assertEqual(man["based_on"], "batch1752/comms-format-guard-v7")

    def test_no_credential_material_in_source(self):
        for name in ("comms_format_guard_v8.py",
                     "test_comms_format_guard_v8.py"):
            src = (PACK / name).read_text(encoding="utf-8")
            self.assertIsNone(base.CRED_RE.search(src), name)


if __name__ == "__main__":
    unittest.main()
