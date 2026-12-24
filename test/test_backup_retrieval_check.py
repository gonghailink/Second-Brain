#!/usr/bin/env python3
"""backup_retrieval_check 测试：合成回执验取回闸，合成永不计真。"""
import copy, hashlib, io, json, tempfile, unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from pathlib import Path

from backup_archive_check import entry_digest
from backup_retrieval_check import check_retrieval, main

AS_OF = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)


def make_archive():
    entries, prev = [], None
    for i, d in enumerate(("2026-12-23", "2026-12-24")):
        e = {"seq": i + 1, "package_name": f"brain-{d}.json.gpg",
             "bytes": 500000 + i,
             "sha256": hashlib.sha256(d.encode()).hexdigest(),
             "archived_at": f"{d}T05:35:00+08:00",
             "archive_location": f"NexusPrime/brain-cold/brain-{d}.json.gpg",
             "prev_entry_sha256": prev}
        e["entry_sha256"] = entry_digest(e)
        prev = e["entry_sha256"]
        entries.append(e)
    return {"archives": entries, "count": 2,
            "total_bytes": sum(e["bytes"] for e in entries),
            "latest_package": entries[-1]["package_name"],
            "head_entry_sha256": entries[-1]["entry_sha256"],
            "price": None}


def make_receipt(archive):
    e = archive["archives"][-1]
    return {"retrieval_id": "RET-20261224-001",
            "package_name": e["package_name"], "archive_seq": e["seq"],
            "archive_head_sha256": archive["head_entry_sha256"],
            "source_location": e["archive_location"],
            "archived_sha256": e["sha256"],
            "retrieved_sha256": e["sha256"],
            "archived_bytes": e["bytes"], "retrieved_bytes": e["bytes"],
            "requested_at": "2026-12-24T10:00:00+08:00",
            "retrieved_at": "2026-12-24T10:05:00+08:00",
            "hash_verified_at": "2026-12-24T10:06:00+08:00",
            "requester_role": "deeprhys-chair",
            "purpose": "decrypt_proof",
            "staging_path": f"staging/{e['package_name']}",
            "encrypted": True, "decrypted": False, "price": None}


class RetrievalCheckTest(unittest.TestCase):
    def setUp(self):
        self.archive = make_archive()
        self.doc = make_receipt(self.archive)

    def check(self, doc=None, archive="default"):
        return check_retrieval(
            self.doc if doc is None else doc,
            archive=self.archive if archive == "default" else archive,
            as_of=AS_OF)

    def test_good_cross_checked(self):
        r = self.check()
        self.assertTrue(r["ok"], r["errors"])
        self.assertTrue(r["hash_match"] and r["archive_cross_checked"])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_no_archive_not_cross_checked(self):
        r = self.check(archive=None)
        self.assertFalse(r["ok"])
        self.assertFalse(r["archive_cross_checked"])
        self.assertTrue(any("未给归档" in e for e in r["errors"]))

    def test_hash_and_bytes_mismatch(self):
        for k, bad in (("retrieved_sha256", "a" * 64),
                       ("retrieved_bytes", 1)):
            doc = copy.deepcopy(self.doc)
            doc[k] = bad
            r = self.check(doc)
            self.assertFalse(r["ok"], k)
            self.assertFalse(r["hash_match"], k)

    def test_archive_drift(self):
        for k, bad in (("archive_seq", 1),
                       ("archive_head_sha256", "b" * 64),
                       ("archived_sha256", "c" * 64),
                       ("source_location",
                        "NexusPrime/brain-cold/brain-2026-12-23.json.gpg")):
            doc = copy.deepcopy(self.doc)
            doc[k] = bad
            if k == "archived_sha256":
                doc["retrieved_sha256"] = bad
            self.assertFalse(self.check(doc)["ok"], k)
        doc = copy.deepcopy(self.doc)
        doc["archive_seq"] = 99
        self.assertTrue(any("无此" in e
                            for e in self.check(doc)["errors"]))

    def test_broken_archive_rejected(self):
        archive = make_archive()
        archive["archives"][0]["bytes"] += 1
        self.assertFalse(self.check(archive=archive)["ok"])

    def test_time_chain_and_future(self):
        doc = copy.deepcopy(self.doc)
        doc["retrieved_at"] = "2026-12-24T09:00:00+08:00"
        self.assertTrue(any("时刻链" in e
                            for e in self.check(doc)["errors"]))
        doc = copy.deepcopy(self.doc)
        doc["hash_verified_at"] = "2026-12-25T10:06:00+08:00"
        self.assertFalse(self.check(doc)["ok"])
        doc = copy.deepcopy(self.doc)
        doc["requested_at"] = "2026-12-24T10:00:00"
        self.assertFalse(self.check(doc)["ok"])

    def test_role_purpose_encryption_gates(self):
        for k, bad in (("requester_role", "public-user"),
                       ("purpose", "sell"),
                       ("encrypted", False), ("decrypted", True)):
            doc = copy.deepcopy(self.doc)
            doc[k] = bad
            self.assertFalse(self.check(doc)["ok"], k)

    def test_paths(self):
        for k, bad in (("source_location", "elsewhere/brain-2026-12-24.json.gpg"),
                       ("staging_path", "production/brain-2026-12-24.json.gpg"),
                       ("staging_path", "staging/../brain-2026-12-24.json.gpg"),
                       ("staging_path", "staging/other.json.gpg")):
            doc = copy.deepcopy(self.doc)
            doc[k] = bad
            self.assertFalse(self.check(doc)["ok"], (k, bad))

    def test_shape_synthetic_cred_price(self):
        doc = copy.deepcopy(self.doc)
        doc["synthetic"] = True
        r = self.check(doc)
        self.assertFalse(r["ok"])
        self.assertTrue(r["synthetic_not_counted"])
        doc = copy.deepcopy(self.doc)
        doc["nested"] = {"passphrase": "x"}
        r = self.check(doc)
        self.assertTrue(any("凭证" in e for e in r["errors"]))
        self.assertNotIn("passphrase", json.dumps(r))
        for mutate in (lambda d: d.pop("purpose"),
                       lambda d: d.update(extra=1),
                       lambda d: d.update(price=9),
                       lambda d: d.update(retrieval_id="RET-1"),
                       lambda d: d.update(package_name="brain-2026-02-30.json.gpg")):
            doc = copy.deepcopy(self.doc)
            mutate(doc)
            self.assertFalse(self.check(doc)["ok"])
        self.assertFalse(check_retrieval(None, as_of=AS_OF)["ok"])

    def test_cli(self):
        with tempfile.TemporaryDirectory() as td:
            rp, ap = Path(td) / "r.json", Path(td) / "a.json"
            rp.write_text(json.dumps(self.doc))
            ap.write_text(json.dumps(self.archive))
            out = io.StringIO()
            with redirect_stdout(out):
                rc = main([str(rp), "--archive", str(ap),
                           "--as-of", "2026-12-24T12:00:00+00:00"])
            self.assertEqual(rc, 0, out.getvalue())
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main([str(rp)]), 1)
                self.assertEqual(main([]), 1)
                self.assertEqual(main([str(Path(td) / "no.json")]), 2)


if __name__ == "__main__":
    unittest.main()
