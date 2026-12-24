import copy
import hashlib
import json
import tempfile
import unittest
from pathlib import Path

import seal_check


def manifest():
    return {
        "sealed_at": "2026-12-24T18:00:00+08:00",
        "sealed_by": "sentinel",
        "seal_holder": "sentinel",
        "collector": "liudi-seat",
        "judge": "deeprhys-seat",
        "seal_key_hash": "c" * 64,
        "files": [
            {"name": "route-a.jsonl", "route": "A",
             "sha256": "a" * 64, "bytes": 1000, "rows": 100},
            {"name": "route-b.jsonl", "route": "B",
             "sha256": "b" * 64, "bytes": 1100, "rows": 100},
        ],
        "price": None,
    }


class SealCheckTest(unittest.TestCase):
    def test_valid_seal(self):
        r = seal_check.validate(manifest(), expected_rows=100)
        self.assertEqual(r["verdict"], "sealed_valid")
        self.assertEqual(r["routes"], ["A", "B"])
        self.assertEqual(r["rows"], 100)

    def test_single_side_never_seals(self):
        m = manifest()
        m["files"] = m["files"][:1]
        r = seal_check.validate(m)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("exactly one A and one B" in e for e in r["errors"]))

    def test_identity_route_and_leaky_name_rejected(self):
        m = manifest()
        m["files"][0]["route"] = "ours"
        m["files"][1]["name"] = "exa-contrast.jsonl"
        r = seal_check.validate(m)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("must be A or B" in e for e in r["errors"]))
        self.assertTrue(any("leaks route identity" in e for e in r["errors"]))

    def test_seal_key_content_and_mapping_forbidden(self):
        m = manifest()
        m["seal_key"] = "do-not-record"
        m["mapping"] = {"A": "x"}
        r = seal_check.validate(m)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("seal_key forbidden" in e for e in r["errors"]))
        self.assertNotIn("do-not-record", json.dumps(r))

    def test_role_separation(self):
        for field, value in (("seal_holder", "liudi-seat"),
                             ("seal_holder", "deeprhys-seat"),
                             ("sealed_by", "deeprhys-seat"),
                             ("judge", "liudi-seat")):
            m = manifest()
            m[field] = value
            self.assertEqual(seal_check.validate(m)["verdict"], "invalid", field)

    def test_row_mismatch_and_expected_rows(self):
        m = manifest()
        m["files"][1]["rows"] = 68
        self.assertEqual(seal_check.validate(m)["verdict"], "invalid")
        r = seal_check.validate(manifest(), expected_rows=68)
        self.assertEqual(r["verdict"], "invalid")

    def test_same_hash_both_sides_and_key_hash_collision(self):
        m = manifest()
        m["files"][1]["sha256"] = "a" * 64
        self.assertEqual(seal_check.validate(m)["verdict"], "invalid")
        m = manifest()
        m["seal_key_hash"] = "a" * 64
        self.assertEqual(seal_check.validate(m)["verdict"], "invalid")

    def test_not_sealed_synthetic_and_premature_unblind(self):
        m = manifest()
        m["status"] = "template"
        self.assertEqual(seal_check.validate(m)["verdict"], "not_sealed")
        m = manifest()
        m["synthetic"] = True
        self.assertEqual(seal_check.validate(m)["verdict"],
                         "synthetic_not_counted")
        m = manifest()
        m["unblinded_at"] = "2026-12-24T19:00:00+08:00"
        self.assertEqual(seal_check.validate(m)["verdict"], "invalid")

    def test_bad_hash_time_bytes_price(self):
        m = manifest()
        m["seal_key_hash"] = "XYZ"
        m["sealed_at"] = "2026-12-24 18:00"
        m["files"][0]["bytes"] = True
        m["price"] = 9
        r = seal_check.validate(m)
        self.assertEqual(r["verdict"], "invalid")
        self.assertGreaterEqual(len(r["errors"]), 4)

    def test_verify_files_on_disk(self):
        with tempfile.TemporaryDirectory() as td:
            m = manifest()
            for f, body in zip(m["files"], (b"a-rows\n", b"b-rows-longer\n")):
                Path(td, f["name"]).write_bytes(body)
                f["bytes"] = len(body)
                f["sha256"] = hashlib.sha256(body).hexdigest()
            r = seal_check.validate(copy.deepcopy(m), base_dir=td)
            self.assertEqual(r["verdict"], "sealed_valid")
            Path(td, "route-a.jsonl").write_bytes(b"tampered\n")
            r = seal_check.validate(m, base_dir=td)
            self.assertEqual(r["verdict"], "invalid")
            m2 = manifest()
            m2["files"][0]["name"] = "../escape.jsonl"
            r = seal_check.validate(m2, base_dir=td)
            self.assertTrue(any("escapes base dir" in e for e in r["errors"]))

    def test_cli_exit_codes(self):
        with tempfile.TemporaryDirectory() as td:
            good = Path(td, "seal.json")
            good.write_text(json.dumps(manifest()), encoding="utf-8")
            self.assertEqual(seal_check.main([str(good), "--expected-rows", "100"]), 0)
            bad = Path(td, "bad.json")
            m = manifest()
            m["files"] = []
            bad.write_text(json.dumps(m), encoding="utf-8")
            self.assertEqual(seal_check.main([str(bad)]), 1)
            self.assertEqual(seal_check.main([str(Path(td, "nope.json"))]), 2)


if __name__ == "__main__":
    unittest.main()
