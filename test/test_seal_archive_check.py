import copy
import hashlib
import unittest

from seal_archive_check import archive_digest, check_seal_archive


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


PKG = h("sealed-package")
PKG_BYTES = 4096


def make_copy(role, loc, domain, **over):
    c = {"role": role, "location_id": loc,
         "failure_domain": domain, "sha256": PKG,
         "bytes": PKG_BYTES, "encrypted": True,
         "write_once": True, "contents_exposed": False,
         "symlink": False}
    c.update(over)
    return c


def make_check(when, **over):
    chk = {"checked_at": when, "checked_by": "sentinel",
           "method": "hash_only", "hash_matches": True,
           "opened": False}
    chk.update(over)
    return chk


def make_archive(**over):
    copies = [make_copy("primary", "vault-a", "domain-a"),
              make_copy("backup", "vault-b", "domain-b")]
    rec = {
        "archive_id": "semantic-seal-archive-1",
        "item": "semantic_contrast100",
        "seal_manifest_hash": h("manifest"),
        "seal_key_hash": h("seal-key"),
        "sealed_file_hashes": sorted([h("file-a"), h("file-b")]),
        "package_hash": PKG,
        "package_bytes": PKG_BYTES,
        "sealed_at": "2026-12-24T19:00:00+08:00",
        "archived_at": "2026-12-24T20:00:00+08:00",
        "archived_by": "liudi-seat",
        "verified_by": "sentinel",
        "retention_until": "2027-12-24T20:00:00+08:00",
        "declared_total_copies": len(copies),
        "declared_total_bytes": PKG_BYTES * len(copies),
        "price": None,
        "copies": copies,
        "integrity_checks": [
            make_check("2027-01-23T20:00:00+08:00")],
    }
    rec.update(over)
    rec["archive_hash"] = archive_digest(rec)
    return rec


def reseal(rec):
    rec["declared_total_copies"] = len(rec["copies"])
    rec["declared_total_bytes"] = sum(
        c["bytes"] for c in rec["copies"]
        if isinstance(c.get("bytes"), int))
    rec["archive_hash"] = archive_digest(rec)
    return rec


class SealArchiveCheckTest(unittest.TestCase):
    def test_valid_archive(self):
        r = check_seal_archive(
            make_archive(), as_of="2027-02-01T00:00:00+08:00")
        self.assertEqual(r["verdict"], "archive_valid")
        self.assertEqual(r["total_copies"], 2)
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_no_archive_honest(self):
        r = check_seal_archive(None)
        self.assertEqual(r["verdict"], "no_seal_archive")

    def test_synthetic_never_counts(self):
        r = check_seal_archive(make_archive(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_single_copy_rejected(self):
        rec = make_archive()
        rec["copies"] = rec["copies"][:1]
        reseal(rec)
        self.assertEqual(check_seal_archive(rec)["verdict"],
                         "invalid_archive")

    def test_shared_failure_domain_rejected(self):
        rec = make_archive()
        rec["copies"][1]["failure_domain"] = "domain-a"
        reseal(rec)
        r = check_seal_archive(rec)
        self.assertEqual(r["verdict"], "invalid_archive")
        self.assertTrue(any("share fate" in e
                            for e in r["errors"]))

    def test_copy_drift_rejected(self):
        rec = make_archive()
        rec["copies"][1]["sha256"] = h("drifted")
        reseal(rec)
        self.assertEqual(check_seal_archive(rec)["verdict"],
                         "invalid_archive")

    def test_copy_must_be_worm_encrypted(self):
        for field in ("write_once", "encrypted"):
            rec = make_archive()
            rec["copies"][0][field] = False
            reseal(rec)
            self.assertEqual(check_seal_archive(rec)["verdict"],
                             "invalid_archive", field)

    def test_archiver_cannot_self_verify(self):
        rec = make_archive(verified_by="liudi-seat")
        self.assertEqual(check_seal_archive(rec)["verdict"],
                         "invalid_archive")

    def test_retention_bounds(self):
        short = make_archive(
            retention_until="2027-01-24T20:00:00+08:00")
        self.assertEqual(check_seal_archive(short)["verdict"],
                         "invalid_archive")
        long = make_archive(
            retention_until="2035-01-01T00:00:00+08:00")
        self.assertEqual(check_seal_archive(long)["verdict"],
                         "invalid_archive")

    def test_retention_expired_honest(self):
        r = check_seal_archive(
            make_archive(), as_of="2028-01-01T00:00:00+08:00")
        self.assertEqual(r["verdict"], "retention_expired")

    def test_verify_overdue_honest(self):
        r = check_seal_archive(
            make_archive(), as_of="2027-06-01T00:00:00+08:00")
        self.assertEqual(r["verdict"], "archive_verify_overdue")
        self.assertIsNotNone(r["next_verify_due"])

    def test_integrity_gap_rejected(self):
        rec = make_archive(integrity_checks=[
            make_check("2027-06-01T20:00:00+08:00")])
        r = check_seal_archive(rec)
        self.assertEqual(r["verdict"], "invalid_archive")
        self.assertTrue(any("gap" in e for e in r["errors"]))

    def test_integrity_must_not_open(self):
        for over in ({"opened": True},
                     {"method": "open_and_read"},
                     {"hash_matches": False},
                     {"checked_by": "liudi-seat"}):
            rec = make_archive(integrity_checks=[
                make_check("2027-01-23T20:00:00+08:00", **over)])
            self.assertEqual(check_seal_archive(rec)["verdict"],
                             "invalid_archive", over)

    def test_hashes_distinct(self):
        rec = make_archive(seal_key_hash=PKG)
        self.assertEqual(check_seal_archive(rec)["verdict"],
                         "invalid_archive")

    def test_archive_hash_recomputes(self):
        rec = make_archive()
        rec["retention_until"] = "2027-11-24T20:00:00+08:00"
        r = check_seal_archive(rec)
        self.assertEqual(r["verdict"], "invalid_archive")
        self.assertTrue(any("archive_hash" in e
                            for e in r["errors"]))

    def test_forbidden_field_rejected(self):
        rec = make_archive()
        rec["copies"][0]["seal_key"] = "x"
        reseal(rec)
        r = check_seal_archive(rec)
        self.assertEqual(r["verdict"], "invalid_archive")
        self.assertTrue(any("forbidden" in e
                            for e in r["errors"]))

    def test_manifest_cross_check(self):
        rec = make_archive()
        manifest = {
            "status": "sealed",
            "seal_key_hash": h("seal-key"),
            "files": [{"sha256": h("file-a")},
                      {"sha256": h("file-b")}],
        }
        self.assertEqual(
            check_seal_archive(rec, seal_manifest=manifest)
            ["verdict"], "archive_valid")
        bad = copy.deepcopy(manifest)
        bad["files"][0]["sha256"] = h("other")
        self.assertEqual(
            check_seal_archive(rec, seal_manifest=bad)
            ["verdict"], "invalid_archive")

    def test_price_must_be_null(self):
        rec = make_archive(price=10)
        self.assertEqual(check_seal_archive(rec)["verdict"],
                         "invalid_archive")


if __name__ == "__main__":
    unittest.main()
