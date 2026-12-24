import unittest

from changelog_check import check_changelog, changelog_hash

AS_OF = "2026-12-24"


def entry(category="added", text="added corpus slice", **kw):
    e = {"category": category, "text": text}
    e.update(kw)
    return e


def section(version, date="2026-12-20", entries=None, **kw):
    s = {"version": version,
         "entries": [entry()] if entries is None else entries}
    if version != "unreleased":
        s["date"] = date
        s["edited_by"] = "liudi-seat"
        s["reviewed_by"] = "sentinel"
    s.update(kw)
    return s


def record(sections, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "sections": sections}
    rec.update(kw)
    return rec


class ChangelogCheckTest(unittest.TestCase):
    def test_valid_newest_first_latest_derived(self):
        out = check_changelog(record([
            section("unreleased",
                    entries=[entry("fixed", "fix rerank tie")]),
            section("0.2.0", "2026-12-20"),
            section("0.1.0", "2026-12-10",
                    entries=[entry("added", "first corpus")]),
        ], latest_version="0.2.0"), as_of=AS_OF)
        # 0.2.0 over 0.1.0 is a 0.x minor bump: needs breaking
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([
            section("unreleased",
                    entries=[entry("fixed", "fix rerank tie")]),
            section("0.1.1", "2026-12-20"),
            section("0.1.0", "2026-12-10",
                    entries=[entry("added", "first corpus")]),
        ], latest_version="0.1.1"), as_of=AS_OF)
        self.assertEqual(out["verdict"], "changelog_valid")
        self.assertEqual(out["latest_version"], "0.1.1")
        self.assertFalse(out["flips_true_number"])

    def test_empty_and_none_honest(self):
        for rec in (None, record([]), {"sections": []}):
            out = check_changelog(rec)
            self.assertEqual(out["verdict"],
                             "no_changelog_record")
            self.assertIsNone(out["latest_version"])

    def test_synthetic_not_counted(self):
        out = check_changelog({"synthetic": True,
                               "sections": [section("0.1.0")]})
        self.assertEqual(out["verdict"], "synthetic_not_counted")

    def test_unreleased_must_be_first_dateless_nonempty(self):
        out = check_changelog(record([
            section("0.1.0", "2026-12-10"),
            section("unreleased")]))
        self.assertEqual(out["verdict"], "invalid")
        dated = section("unreleased")
        dated["date"] = "2026-12-21"
        out = check_changelog(record([
            dated, section("0.1.0", "2026-12-10")]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([
            section("unreleased", entries=[])]))
        self.assertEqual(out["verdict"], "invalid")

    def test_versions_strictly_decrease_and_semver(self):
        out = check_changelog(record([
            section("0.1.0", "2026-12-20"),
            section("0.1.0", "2026-12-10")]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([section("v0.1.0")]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([
            section("0.1.0", "2026-12-20"),
            section("0.1.1", "2026-12-10")]))
        self.assertEqual(out["verdict"], "invalid")

    def test_dates_real_not_future_not_increasing_down(self):
        out = check_changelog(record([
            section("0.1.1", "2026-12-25"),
            section("0.1.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([
            section("0.1.1", "2026-12-05"),
            section("0.1.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([section("0.1.0",
                                              "2026-02-30")]))
        self.assertEqual(out["verdict"], "invalid")

    def test_entry_category_text_and_duplicates(self):
        out = check_changelog(record([section(
            "0.1.0", entries=[entry("misc", "stuff")])]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([section(
            "0.1.0", entries=[entry("added", "todo")])]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([section("0.1.0", entries=[
            entry("added", "New slice"),
            entry("fixed", "new  slice")])]))
        self.assertEqual(out["verdict"], "invalid")

    def test_breaking_needs_category_migration_and_bump(self):
        breaking = entry("removed", "dropped legacy field",
                         breaking=True,
                         migration="reindex with schema 2")
        out = check_changelog(record([
            section("1.0.0", "2026-12-20", entries=[breaking]),
            section("0.9.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "changelog_valid")
        self.assertEqual(out["breaking"], 1)
        # breaking on a patch bump
        out = check_changelog(record([
            section("1.0.1", "2026-12-20", entries=[breaking]),
            section("1.0.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        # breaking without migration
        out = check_changelog(record([
            section("1.0.0", "2026-12-20", entries=[
                entry("removed", "dropped legacy field",
                      breaking=True)]),
            section("0.9.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        # breaking under added
        out = check_changelog(record([
            section("1.0.0", "2026-12-20", entries=[
                entry("added", "new thing", breaking=True,
                      migration="do x")]),
            section("0.9.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")

    def test_major_bump_without_breaking_invalid(self):
        out = check_changelog(record([
            section("2.0.0", "2026-12-20"),
            section("1.0.0", "2026-12-10")]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")

    def test_security_needs_reference(self):
        out = check_changelog(record([section("0.1.0", entries=[
            entry("security", "fixed leak")])]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([section("0.1.0", entries=[
            entry("security", "fixed leak",
                  reference="semantic-incident-3")])]),
            as_of=AS_OF)
        self.assertEqual(out["verdict"], "changelog_valid")

    def test_no_self_review(self):
        out = check_changelog(record([section(
            "0.1.0", reviewed_by="liudi-seat")]))
        self.assertEqual(out["verdict"], "invalid")

    def test_latest_claim_and_counts_and_hash(self):
        secs = [section("0.1.1", "2026-12-20"),
                section("0.1.0", "2026-12-10",
                        entries=[entry("added", "first")])]
        out = check_changelog(record(secs,
                                     latest_version="unreleased"))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record(secs, declared_entries=5))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record(
            secs, declared_sections=2, declared_entries=2,
            declared_breaking=0,
            changelog_hash=changelog_hash(secs)), as_of=AS_OF)
        self.assertEqual(out["verdict"], "changelog_valid")
        out = check_changelog(record(secs,
                                     changelog_hash="0" * 64))
        self.assertEqual(out["verdict"], "invalid")

    def test_forbidden_price_and_flip_claim(self):
        out = check_changelog(record([section("0.1.0")],
                                     api_key="x"))
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("x", str(out["errors"]))
        out = check_changelog(record([section("0.1.0")],
                                     price=10))
        self.assertEqual(out["verdict"], "invalid")
        out = check_changelog(record([section("0.1.0")],
                                     flips_true_number=True))
        self.assertEqual(out["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
