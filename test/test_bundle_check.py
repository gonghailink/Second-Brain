import copy
import hashlib
import unittest

from bundle_check import bundle_digest, check_bundle, merkle_root


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_member(path, kind="evidence", **over):
    member = {
        "path": path,
        "kind": kind,
        "sha256": h(f"bundle-{path}"),
        "bytes": 2000 + len(path),
        "compressed_bytes": 900 + len(path),
        "encrypted": kind == "sealed",
        "contents_exposed": False,
        "symlink": False,
    }
    member.update(over)
    return member


def make_bundle(**over):
    members = [
        make_member("MANIFEST.json", "manifest"),
        make_member("evidence/scores.json"),
        make_member("sealed/blind.json", "sealed"),
    ]
    bundle = {
        "bundle_id": "semantic-evidence-bundle-1",
        "item": "semantic_contrast100",
        "format": "tar.zst",
        "created_by": "liudi-seat",
        "created_at": "2026-12-24T20:00:00+08:00",
        "verified_by": "sentinel",
        "verified_at": "2026-12-24T20:05:00+08:00",
        "recipient": "deeprhys-chair",
        "expires_at": "2027-01-23T20:00:00+08:00",
        "declared_total_members": len(members),
        "declared_total_bytes": sum(m["bytes"] for m in members),
        "declared_total_compressed_bytes": sum(
            m["compressed_bytes"] for m in members),
        "merkle_root": merkle_root(members),
        "price": None,
        "members": members,
    }
    bundle.update(over)
    bundle["bundle_hash"] = bundle_digest(bundle)
    return bundle


def reseal(bundle):
    bundle["declared_total_members"] = len(bundle["members"])
    bundle["declared_total_bytes"] = sum(
        m["bytes"] for m in bundle["members"]
        if isinstance(m.get("bytes"), int))
    bundle["declared_total_compressed_bytes"] = sum(
        m["compressed_bytes"] for m in bundle["members"]
        if isinstance(m.get("compressed_bytes"), int))
    bundle["merkle_root"] = merkle_root(bundle["members"])
    bundle["bundle_hash"] = bundle_digest(bundle)
    return bundle


class BundleCheckTest(unittest.TestCase):
    def test_valid_bundle(self):
        r = check_bundle(make_bundle())
        self.assertEqual(r["verdict"], "bundle_valid")
        self.assertEqual(r["total_members"], 3)
        self.assertFalse(r["flips_true_number"])

    def test_no_bundle_honest(self):
        r = check_bundle(None)
        self.assertEqual(r["verdict"], "no_bundle")
        self.assertEqual(r["true_number"], "0/68")

    def test_synthetic_never_counts(self):
        r = check_bundle(make_bundle(synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_traversal_path_rejected(self):
        b = make_bundle()
        b["members"][1]["path"] = "../escape.json"
        reseal(b)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_unsorted_members_rejected(self):
        b = make_bundle()
        b["members"] = list(reversed(b["members"]))
        reseal(b)
        r = check_bundle(b)
        self.assertEqual(r["verdict"], "invalid_bundle")
        self.assertTrue(any("sorted" in e for e in r["errors"]))

    def test_duplicate_hash_rejected(self):
        b = make_bundle()
        b["members"][1]["sha256"] = b["members"][2]["sha256"]
        reseal(b)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_missing_manifest_rejected(self):
        b = make_bundle()
        b["members"] = [m for m in b["members"]
                        if m["kind"] != "manifest"]
        reseal(b)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_sealed_member_must_be_encrypted(self):
        b = make_bundle()
        b["members"][2]["encrypted"] = False
        reseal(b)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_symlink_rejected(self):
        b = make_bundle()
        b["members"][1]["symlink"] = True
        reseal(b)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_creator_cannot_self_verify(self):
        b = make_bundle(verified_by="liudi-seat")
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_recipient_must_be_chair(self):
        b = make_bundle(recipient="sentinel")
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_member_swap_breaks_merkle(self):
        b = make_bundle()
        b["members"][1]["sha256"] = h("swapped")
        b["bundle_hash"] = bundle_digest(b)
        r = check_bundle(b)
        self.assertEqual(r["verdict"], "invalid_bundle")
        self.assertTrue(any("merkle" in e for e in r["errors"]))

    def test_declared_totals_must_match(self):
        b = make_bundle()
        b["declared_total_bytes"] += 1
        b["bundle_hash"] = bundle_digest(b)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_expired_bundle_honest(self):
        r = check_bundle(make_bundle(),
                         as_of="2027-02-01T00:00:00+08:00")
        self.assertEqual(r["verdict"], "bundle_expired")

    def test_lifetime_bounded(self):
        b = make_bundle(expires_at="2027-12-24T20:00:00+08:00")
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")

    def test_forbidden_field_rejected(self):
        b = make_bundle()
        b["members"][1]["gold_answer"] = "x"
        reseal(b)
        r = check_bundle(b)
        self.assertEqual(r["verdict"], "invalid_bundle")
        self.assertTrue(any("forbidden" in e for e in r["errors"]))

    def test_pack_cross_check(self):
        b = make_bundle()
        pack = {"items": [{"kind": "evidence_bundle",
                           "sha256": b["bundle_hash"]}]}
        self.assertEqual(check_bundle(b, pack=pack)["verdict"],
                         "bundle_valid")
        pack["items"][0]["sha256"] = h("other-bundle")
        self.assertEqual(check_bundle(b, pack=pack)["verdict"],
                         "invalid_bundle")

    def test_price_must_be_null(self):
        b = make_bundle(price=10)
        self.assertEqual(check_bundle(b)["verdict"], "invalid_bundle")


if __name__ == "__main__":
    unittest.main()
