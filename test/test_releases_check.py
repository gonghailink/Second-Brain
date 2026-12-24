import copy
import unittest

from releases_check import check_releases, releases_hash

H1, H2, H3 = "a" * 64, "b" * 64, "c" * 64
AS_OF = "2026-12-24T22:00:00+08:00"


def rel(n, version, status="published", **kw):
    r = {"release_id": f"semantic-release-{n}",
         "version": version, "status": status,
         "notes": f"release {version} notes",
         "released_by": "liudi-seat",
         "verified_by": "sentinel"}
    if status in ("published", "yanked"):
        r["published_at"] = f"2026-12-{10 + n:02d}T10:00:00+08:00"
        r["artifact_hash"] = [H1, H2, H3][n - 1]
    if status == "yanked":
        r["yanked_at"] = "2026-12-20T10:00:00+08:00"
        r["yank_reason"] = "bad corpus slice, superseded"
    r.update(kw)
    return r


def record(releases, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "releases": releases}
    rec.update(kw)
    return rec


class ReleasesCheckTest(unittest.TestCase):
    def test_valid_published_current_derived(self):
        out = check_releases(record([rel(1, "0.1.0"),
                                     rel(2, "0.2.0")],
                                    current_version="0.2.0"),
                             as_of=AS_OF)
        self.assertEqual(out["verdict"], "releases_valid")
        self.assertEqual(out["current_version"], "0.2.0")
        self.assertFalse(out["flips_true_number"])

    def test_empty_and_none_honest(self):
        for rec in (None, record([]), {"releases": []}):
            out = check_releases(rec)
            self.assertEqual(out["verdict"], "no_releases_record")
            self.assertIsNone(out["current_version"])

    def test_synthetic_not_counted(self):
        out = check_releases({"synthetic": True,
                              "releases": [rel(1, "0.1.0")]})
        self.assertEqual(out["verdict"], "synthetic_not_counted")

    def test_version_must_increase(self):
        out = check_releases(record([rel(1, "0.2.0"),
                                     rel(2, "0.2.0")]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_releases(record([rel(1, "1.0.0"),
                                     rel(2, "0.9.9")]))
        self.assertEqual(out["verdict"], "invalid")

    def test_bad_semver_rejected(self):
        for v in ("v1.0.0", "01.0.0", "1.0", "1.0.0-rc1"):
            out = check_releases(record([rel(1, v)]))
            self.assertEqual(out["verdict"], "invalid", v)

    def test_draft_carrying_published_fields_rejected(self):
        out = check_releases(record([
            rel(1, "0.1.0", status="draft",
                published_at="2026-12-11T10:00:00+08:00")]))
        self.assertEqual(out["verdict"], "invalid")

    def test_draft_never_current(self):
        out = check_releases(record([
            rel(1, "0.1.0"),
            rel(2, "0.2.0", status="draft")],
            current_version="0.2.0"))
        self.assertEqual(out["verdict"], "invalid")
        self.assertEqual(out["current_version"], "0.1.0")

    def test_yanked_needs_reason_and_not_current(self):
        out = check_releases(record([
            rel(1, "0.1.0"),
            rel(2, "0.2.0", status="yanked")],
            current_version="0.1.0"), as_of=AS_OF)
        self.assertEqual(out["verdict"], "releases_valid")
        bad = rel(2, "0.2.0", status="yanked", yank_reason="todo")
        out = check_releases(record([rel(1, "0.1.0"), bad]))
        self.assertEqual(out["verdict"], "invalid")

    def test_all_yanked_claiming_current_rejected(self):
        out = check_releases(record([
            rel(1, "0.1.0", status="yanked")],
            current_version="0.1.0"))
        self.assertEqual(out["verdict"], "invalid")
        self.assertIsNone(out["current_version"])

    def test_duplicate_artifact_hash_rejected(self):
        out = check_releases(record([
            rel(1, "0.1.0"),
            rel(2, "0.2.0", artifact_hash=H1)]))
        self.assertEqual(out["verdict"], "invalid")

    def test_self_verify_rejected(self):
        out = check_releases(record([
            rel(1, "0.1.0", verified_by="liudi-seat")]))
        self.assertEqual(out["verdict"], "invalid")

    def test_published_at_must_increase_and_not_future(self):
        out = check_releases(record([
            rel(1, "0.1.0",
                published_at="2026-12-12T10:00:00+08:00"),
            rel(2, "0.2.0",
                published_at="2026-12-12T10:00:00+08:00")]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_releases(record([
            rel(1, "0.1.0",
                published_at="2027-01-01T10:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")

    def test_declared_counts_and_hash_must_match(self):
        rels = [rel(1, "0.1.0"), rel(2, "0.2.0")]
        ok = record(rels, declared_total=2, declared_published=2,
                    declared_yanked=0, declared_draft=0,
                    releases_hash=releases_hash(rels))
        self.assertEqual(check_releases(ok)["verdict"],
                         "releases_valid")
        bad = copy.deepcopy(ok)
        bad["declared_published"] = 1
        self.assertEqual(check_releases(bad)["verdict"],
                         "invalid")
        bad2 = copy.deepcopy(ok)
        bad2["releases"][0]["notes"] = "silently edited"
        self.assertEqual(check_releases(bad2)["verdict"],
                         "invalid")

    def test_credential_field_and_price_rejected(self):
        r = rel(1, "0.1.0")
        r["api_key"] = "should-not-be-here"
        out = check_releases(record([r]))
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-be-here",
                         " ".join(out["errors"]))
        out = check_releases(record([rel(1, "0.1.0")], price=9))
        self.assertEqual(out["verdict"], "invalid")

    def test_duplicate_id_and_placeholder_notes(self):
        out = check_releases(record([
            rel(1, "0.1.0"),
            rel(1, "0.2.0", notes="待补")]))
        self.assertEqual(out["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
