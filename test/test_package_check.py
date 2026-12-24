#!/usr/bin/env python3
"""package_check 测试：合成 OpenPGP 包验结构闸，合成永不计真。"""
import hashlib, io, json, tempfile, unittest
from contextlib import redirect_stdout
from datetime import date
from pathlib import Path

from package_check import check_package, main

NAME = "brain-2026-12-24.json.gpg"


def length_octets(n):
    if n < 192:
        return bytes([n])
    if n <= 8383:
        n -= 192
        return bytes([192 + (n >> 8), n & 0xFF])
    return b"\xff" + n.to_bytes(4, "big")


def packet(tag, body):
    return bytes([0xC0 | tag]) + length_octets(len(body)) + body


def skesk(cipher=9, s2k_type=3, s2k_hash=10, version=4):
    body = bytes([version, cipher, s2k_type, s2k_hash]) \
        + b"\x01\x02\x03\x04\x05\x06\x07\x08" + bytes([200])
    return packet(3, body)


def seipd(payload=2000, version=1):
    return packet(18, bytes([version]) + b"x" * payload)


def good(**kw):
    return skesk(**kw) + seipd()


class PackageCheckTest(unittest.TestCase):
    def test_good_package(self):
        data = good()
        r = check_package(data, NAME, as_of=date(2026, 12, 24))
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual(r["sha256"], hashlib.sha256(data).hexdigest())
        self.assertEqual([p["tag"] for p in r["packets"]], [3, 18])
        self.assertEqual((r["cipher"], r["s2k_hash"], r["age_days"]),
                         (9, 10, 0))
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_and_small_and_plaintext(self):
        self.assertFalse(check_package(None, NAME)["ok"])
        self.assertFalse(check_package(b"", NAME)["ok"])
        self.assertFalse(check_package(good()[:100], NAME)["ok"])
        plain = b'{"entries": []}' + b" " * 2000
        r = check_package(plain, NAME)
        self.assertTrue(any("明文" in e for e in r["errors"]))
        armor = b"-----BEGIN PGP MESSAGE-----\n" + b"A" * 2000
        r = check_package(armor, NAME)
        self.assertTrue(any("armor" in e for e in r["errors"]))

    def test_name_and_date_gates(self):
        for name in ("brain.json.gpg", "brain-2026-02-30.json.gpg",
                     "brain-2026-12-24.json", "x-" + NAME):
            self.assertFalse(check_package(good(), name)["ok"], name)
        r = check_package(good(), NAME, expected_name="brain-2026-12-25.json.gpg")
        self.assertFalse(r["ok"])
        r = check_package(good(), NAME, expected_date="2026-12-23")
        self.assertFalse(r["ok"])
        r = check_package(good(), NAME, as_of=date(2026, 12, 23))
        self.assertTrue(any("晚于" in e for e in r["errors"]))
        r = check_package(good(), NAME, as_of=date(2026, 12, 30),
                          max_age_days=2)
        self.assertTrue(any("包龄" in e for e in r["errors"]))
        self.assertTrue(check_package(
            good(), NAME, as_of=date(2026, 12, 26),
            max_age_days=2)["ok"])

    def test_expected_bytes_sha(self):
        data = good()
        sha = hashlib.sha256(data).hexdigest()
        self.assertTrue(check_package(
            data, NAME, expected_bytes=len(data),
            expected_sha256=sha)["ok"])
        self.assertFalse(check_package(
            data, NAME, expected_bytes=len(data) + 1)["ok"])
        self.assertFalse(check_package(
            data, NAME, expected_sha256="a" * 64)["ok"])
        self.assertFalse(check_package(
            data, NAME, expected_sha256="XYZ")["ok"])

    def test_skesk_field_drift(self):
        for kw in ({"cipher": 7}, {"s2k_type": 1},
                   {"s2k_hash": 8}, {"version": 5}):
            r = check_package(good(**kw), NAME)
            self.assertFalse(r["ok"], kw)
        r = check_package(skesk() + seipd(version=2), NAME)
        self.assertTrue(any("SEIPD" in e for e in r["errors"]))

    def test_structure_gates(self):
        self.assertFalse(check_package(skesk(), NAME)["ok"])
        self.assertFalse(check_package(seipd(), NAME)["ok"])
        extra = good() + packet(10, b"PGP")
        self.assertFalse(check_package(extra, NAME)["ok"])
        trailing = good() + b"\x00"
        self.assertFalse(check_package(trailing, NAME)["ok"])
        truncated = good()[:-10]
        r = check_package(truncated, NAME)
        self.assertTrue(any("截断" in e for e in r["errors"]))
        swapped = seipd() + skesk()
        self.assertFalse(check_package(swapped, NAME)["ok"])

    def test_partial_and_old_format(self):
        body = bytes([1]) + b"y" * 1023  # first partial chunk 1024
        partial = bytes([0xD2, 224 + 10]) + body \
            + length_octets(500) + b"z" * 500
        r = check_package(skesk() + partial, NAME)
        self.assertTrue(r["ok"], r["errors"])
        self.assertTrue(r["packets"][1]["partial"])
        old_body = bytes([4, 9, 3, 10]) + b"\x01" * 8 + bytes([200])
        old_skesk = bytes([0x8C, len(old_body)]) + old_body
        self.assertTrue(check_package(old_skesk + seipd(), NAME)["ok"])

    def test_synthetic_never_counts(self):
        r = check_package(good(), NAME, synthetic=True)
        self.assertFalse(r["ok"])
        self.assertTrue(r["synthetic_not_counted"])

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / NAME
            p.write_bytes(good())
            out = io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(main([str(p)]), 0)
            self.assertTrue(json.loads(out.getvalue())["ok"])
            link = Path(td) / "brain-2026-12-25.json.gpg"
            link.symlink_to(p)
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main([str(link)]), 1)
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main([]), 1)
                self.assertEqual(main([str(Path(td) / "nope.gpg")]), 2)


if __name__ == "__main__":
    unittest.main()
