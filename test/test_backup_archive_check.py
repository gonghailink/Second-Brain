#!/usr/bin/env python3
"""backup_archive_check 测试：合成归档索引验哈希链闸，合成永不计真。"""
import copy, hashlib, io, json, tempfile, unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from pathlib import Path

from backup_archive_check import check_archive, entry_digest, main

AS_OF = datetime(2026, 12, 24, 12, 0, tzinfo=timezone.utc)


def make(days=("2026-12-22", "2026-12-23", "2026-12-24")):
    entries, prev = [], None
    for i, d in enumerate(days):
        e = {"seq": i + 1,
             "package_name": f"brain-{d}.json.gpg",
             "bytes": 500000 + i,
             "sha256": hashlib.sha256(d.encode()).hexdigest(),
             "archived_at": f"{d}T05:35:00+08:00",
             "archive_location": f"NexusPrime/brain-cold/brain-{d}.json.gpg",
             "prev_entry_sha256": prev}
        e["entry_sha256"] = entry_digest(e)
        prev = e["entry_sha256"]
        entries.append(e)
    return {"archives": entries, "count": len(entries),
            "total_bytes": sum(e["bytes"] for e in entries),
            "latest_package": entries[-1]["package_name"],
            "head_entry_sha256": entries[-1]["entry_sha256"],
            "price": None}


class ArchiveCheckTest(unittest.TestCase):
    def test_good_chain(self):
        r = check_archive(make(), as_of=AS_OF)
        self.assertTrue(r["ok"], r["errors"])
        self.assertEqual((r["count"], r["latest_package"]),
                         (3, "brain-2026-12-24.json.gpg"))
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_tamper_breaks_chain(self):
        doc = make()
        doc["archives"][1]["bytes"] += 1  # 改字段不重算
        r = check_archive(doc, as_of=AS_OF)
        self.assertTrue(any("复算" in e for e in r["errors"]))
        doc = make()  # 改后重算本条，下一条 prev 不咬合
        doc["archives"][1]["bytes"] += 1
        doc["archives"][1]["entry_sha256"] = entry_digest(
            doc["archives"][1])
        r = check_archive(doc, as_of=AS_OF)
        self.assertTrue(any("不咬合" in e for e in r["errors"]))

    def test_seq_and_declared_drift(self):
        doc = make()
        doc["archives"][2]["seq"] = 9
        doc["archives"][2]["entry_sha256"] = entry_digest(
            doc["archives"][2])
        self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"])
        for key, bad in (("count", 2), ("total_bytes", 1),
                         ("latest_package", "brain-2026-12-23.json.gpg"),
                         ("head_entry_sha256", "a" * 64)):
            doc = make()
            doc[key] = bad
            self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"], key)

    def test_package_gates(self):
        doc = make(days=("2026-12-23", "2026-12-23"))
        self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"])
        doc = make()
        doc["archives"][0]["package_name"] = "brain-2026-02-30.json.gpg"
        doc["archives"][0]["entry_sha256"] = entry_digest(
            doc["archives"][0])
        self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"])
        doc = make()
        doc["archives"][1]["sha256"] = doc["archives"][0]["sha256"]
        doc["archives"][1]["entry_sha256"] = entry_digest(
            doc["archives"][1])
        doc["archives"][2]["prev_entry_sha256"] = \
            doc["archives"][1]["entry_sha256"]
        doc["archives"][2]["entry_sha256"] = entry_digest(
            doc["archives"][2])
        r = check_archive(doc, as_of=AS_OF)
        self.assertTrue(any("重复归档" in e for e in r["errors"]))

    def test_location_and_time_gates(self):
        doc = make()
        doc["archives"][0]["archive_location"] = "elsewhere/x.gpg"
        doc["archives"][0]["entry_sha256"] = entry_digest(
            doc["archives"][0])
        self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"])
        doc = make()
        doc["archives"][2]["archived_at"] = "2027-01-01T05:35:00+08:00"
        doc["archives"][2]["entry_sha256"] = entry_digest(
            doc["archives"][2])
        r = check_archive(doc, as_of=AS_OF)
        self.assertTrue(any("未来" in e for e in r["errors"]))
        doc = make()
        doc["archives"][1]["archived_at"] = "2026-12-23T05:35:00"
        doc["archives"][1]["entry_sha256"] = entry_digest(
            doc["archives"][1])
        self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"])

    def test_synthetic_cred_price(self):
        doc = make()
        doc["synthetic"] = True
        r = check_archive(doc, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertTrue(r["synthetic_not_counted"])
        doc = make()
        doc["archives"][0]["note"] = {"passphrase": "x"}
        r = check_archive(doc, as_of=AS_OF)
        self.assertTrue(any("凭证" in e for e in r["errors"]))
        self.assertNotIn("x", json.dumps(r))
        doc = make()
        doc["price"] = 9
        self.assertFalse(check_archive(doc, as_of=AS_OF)["ok"])
        self.assertFalse(check_archive(None, as_of=AS_OF)["ok"])
        self.assertFalse(check_archive({"archives": []},
                                       as_of=AS_OF)["ok"])

    def test_expected_head_count_and_cli(self):
        doc = make()
        head = doc["head_entry_sha256"]
        self.assertTrue(check_archive(
            doc, as_of=AS_OF, expected_head=head,
            expected_count=3)["ok"])
        self.assertFalse(check_archive(
            doc, as_of=AS_OF, expected_head="b" * 64)["ok"])
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "archive.json"
            p.write_text(json.dumps(doc))
            out = io.StringIO()
            with redirect_stdout(out):
                self.assertEqual(main([str(p), "--as-of",
                                       "2026-12-24T12:00:00+00:00"]), 0)
            self.assertTrue(json.loads(out.getvalue())["ok"])
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main([]), 1)
                self.assertEqual(main([str(Path(td) / "nope.json")]), 2)


if __name__ == "__main__":
    unittest.main()
