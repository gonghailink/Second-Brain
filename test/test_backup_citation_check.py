#!/usr/bin/env python3
"""backup_citation_check 测试：合成引用验引用闸，合成永不计真。"""
import copy, hashlib, io, json, tempfile, unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from pathlib import Path

from backup_archive_check import entry_digest
from backup_citation_check import check_citation, main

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


def make_citation(archive):
    e = archive["archives"][-1]
    return {"citation_id": "CIT-20261224-001",
            "package_name": e["package_name"], "archive_seq": e["seq"],
            "archive_head_sha256": archive["head_entry_sha256"],
            "package_sha256": e["sha256"],
            "package_bytes": e["bytes"],
            "archive_location": e["archive_location"],
            "cited_at": "2026-12-24T10:00:00+08:00",
            "citer_role": "deeprhys-chair",
            "citation_context": "daily_report",
            "claimed_status": "archived_only",
            "citation_text": (f"冷存包 {e['package_name']} seq={e['seq']} "
                              f"sha256:{e['sha256'][:12]} 未翻证（0/4）"),
            "price": None}


class CitationCheckTest(unittest.TestCase):
    def setUp(self):
        self.archive = make_archive()
        self.doc = make_citation(self.archive)

    def check(self, doc=None, archive="default"):
        return check_citation(
            self.doc if doc is None else doc,
            archive=self.archive if archive == "default" else archive,
            as_of=AS_OF)

    def test_good_cross_checked(self):
        r = self.check()
        self.assertTrue(r["ok"], r["errors"])
        self.assertTrue(r["archive_cross_checked"])
        self.assertEqual(r["short_sha256"],
                         self.doc["package_sha256"][:12])
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])

    def test_no_archive_not_cross_checked(self):
        r = self.check(archive=None)
        self.assertFalse(r["ok"])
        self.assertFalse(r["archive_cross_checked"])
        self.assertTrue(any("未给归档" in e for e in r["errors"]))

    def test_archive_drift(self):
        for k, bad in (("archive_seq", 1),
                       ("archive_head_sha256", "b" * 64),
                       ("package_sha256", "c" * 64),
                       ("package_bytes", 1),
                       ("archive_location",
                        "NexusPrime/brain-cold/brain-2026-12-23.json.gpg")):
            doc = copy.deepcopy(self.doc)
            doc[k] = bad
            self.assertFalse(self.check(doc)["ok"], k)
        doc = copy.deepcopy(self.doc)
        doc["archive_seq"] = 99
        doc["citation_text"] = doc["citation_text"].replace(
            "seq=2", "seq=99")
        self.assertTrue(any("无此" in e
                            for e in self.check(doc)["errors"]))

    def test_broken_archive_rejected(self):
        archive = make_archive()
        archive["archives"][0]["bytes"] += 1
        self.assertFalse(self.check(archive=archive)["ok"])

    def test_citation_text_labels(self):
        e = self.archive["archives"][-1]
        for bad_text in ("冷存包已归档",
                         f"{e['package_name']} 未翻证",
                         f"{e['package_name']} seq=2 未翻证",
                         f"{e['package_name']} seq=2 "
                         f"sha256:{e['sha256'][:12]}",
                         ""):
            doc = copy.deepcopy(self.doc)
            doc["citation_text"] = bad_text
            self.assertFalse(self.check(doc)["ok"], bad_text)

    def test_overclaim_rejected(self):
        for bad in ("已解密", "已恢复", "已翻证", "四证全过"):
            doc = copy.deepcopy(self.doc)
            doc["citation_text"] += f"，{bad}"
            r = self.check(doc)
            self.assertFalse(r["ok"], bad)
            self.assertTrue(any("夸大" in e for e in r["errors"]))
        doc = copy.deepcopy(self.doc)
        doc["claimed_status"] = "restored"
        self.assertFalse(self.check(doc)["ok"])

    def test_role_context_time_gates(self):
        for k, bad in (("citer_role", "public-user"),
                       ("citation_context", "advertising"),
                       ("cited_at", "2026-12-25T10:00:00+08:00"),
                       ("cited_at", "2026-12-24T10:00:00"),
                       ("cited_at", "2026-12-23T10:00:00+08:00")):
            doc = copy.deepcopy(self.doc)
            doc[k] = bad
            self.assertFalse(self.check(doc)["ok"], (k, bad))

    def test_location_gate(self):
        for bad in ("elsewhere/brain-2026-12-24.json.gpg",
                    "NexusPrime/brain-cold/../brain-2026-12-24.json.gpg",
                    "NexusPrime/brain-cold/other.json.gpg"):
            doc = copy.deepcopy(self.doc)
            doc["archive_location"] = bad
            self.assertFalse(self.check(doc)["ok"], bad)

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
        for mutate in (lambda d: d.pop("citation_text"),
                       lambda d: d.update(extra=1),
                       lambda d: d.update(price=9),
                       lambda d: d.update(citation_id="CIT-1"),
                       lambda d: d.update(
                           package_name="brain-2026-02-30.json.gpg")):
            doc = copy.deepcopy(self.doc)
            mutate(doc)
            self.assertFalse(self.check(doc)["ok"])
        self.assertFalse(check_citation(None, as_of=AS_OF)["ok"])

    def test_cli(self):
        with tempfile.TemporaryDirectory() as td:
            cp, ap = Path(td) / "c.json", Path(td) / "a.json"
            cp.write_text(json.dumps(self.doc))
            ap.write_text(json.dumps(self.archive))
            out = io.StringIO()
            with redirect_stdout(out):
                rc = main([str(cp), "--archive", str(ap),
                           "--as-of", "2026-12-24T12:00:00+00:00"])
            self.assertEqual(rc, 0, out.getvalue())
            with redirect_stdout(io.StringIO()):
                self.assertEqual(main([str(cp)]), 1)
                self.assertEqual(main([]), 1)
                self.assertEqual(main([str(Path(td) / "no.json")]), 2)


if __name__ == "__main__":
    unittest.main()
