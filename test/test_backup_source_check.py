#!/usr/bin/env python3
import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import backup_source_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def sha(seed):
    return hashlib.sha256(seed.encode()).hexdigest()


def src(sid, cat, loc, order, deps=(), **kw):
    s = {"source_id": sid, "category": cat, "location_ref": loc,
         "inclusion": "included", "exclusion_reason": None,
         "exclusion_approver": None, "criticality": "critical",
         "snapshot_method": "db_export",
         "last_captured_at": "2026-12-24T19:00:00+08:00",
         "content_sha256": sha(sid), "bytes": 1024,
         "restore_order": order, "depends_on": list(deps)}
    s.update(kw)
    return s


def valid():
    sources = [
        src("backup-source-brain-db", "brain_db", "db:second-brain-db", 1),
        src("backup-source-gw-db", "gateway_db", "db:gonghai-gw", 2),
        src("backup-source-code", "code_repo",
            "repo:example/second-brain", 3, snapshot_method="git_mirror"),
        src("backup-source-skill", "skill_repo",
            "repo:example/nexus-skills", 4, snapshot_method="git_mirror"),
        src("backup-source-config", "config_registry",
            "https://example.invalid/config", 5,
            snapshot_method="api_export",
            depends_on=["backup-source-gw-db"]),
        src("backup-source-ledger", "ledger",
            "repo:example/ledger", 6, snapshot_method="git_mirror",
            depends_on=["backup-source-code"]),
    ]
    rec = {"source_version": 1, "kind": "backup-source-registry",
           "registry_id": "backup-sources-2026-12-24-abcd",
           "compiled_at": "2026-12-24T19:30:00+08:00",
           "compiler": "deeprhys-chair", "sources": sources,
           "declared_source_count": 6, "declared_included_count": 6,
           "declared_categories_covered": sorted(m.CATEGORIES),
           "synthetic": False, "registry_hash": ""}
    rec["registry_hash"] = m.registry_hash(rec)
    return rec


def rehash(rec):
    rec["registry_hash"] = m.registry_hash(rec)
    return rec


class SourceCheckTest(unittest.TestCase):
    def test_valid(self):
        r = m.check(valid(), as_of=NOW)
        self.assertTrue(r["ok"], r["issues"])
        self.assertEqual(r["verdict"], "valid")
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["true_number"], "0/4")

    def test_empty_no_sources(self):
        r = m.check(None, as_of=NOW)
        self.assertEqual(r["verdict"], "no_sources")
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        rec = valid(); rec["synthetic"] = True; rehash(rec)
        r = m.check(rec, as_of=NOW)
        self.assertFalse(r["ok"]); self.assertEqual(r["verdict"], "synthetic")

    def test_missing_category_incomplete(self):
        rec = valid(); rec["sources"] = rec["sources"][:-1]
        rec["declared_source_count"] = 5; rec["declared_included_count"] = 5
        rec["declared_categories_covered"] = sorted(
            set(m.CATEGORIES) - {"ledger"}); rehash(rec)
        r = m.check(rec, as_of=NOW)
        self.assertFalse(r["ok"])
        self.assertEqual(r["missing_categories"], ["ledger"])

    def test_critical_cannot_be_excluded(self):
        rec = valid()
        s = rec["sources"][0]
        s.update(inclusion="excluded", exclusion_reason="暂时不用",
                 exclusion_approver="deeprhys-chair",
                 content_sha256=None, bytes=None, last_captured_at=None)
        rec["declared_included_count"] = 5
        rec["declared_categories_covered"] = sorted(
            set(m.CATEGORIES) - {"brain_db"}); rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_excluded_optional_with_reason_ok(self):
        rec = valid()
        rec["sources"].append(src(
            "backup-source-extra", "code_repo", "repo:example/extra", 7,
            inclusion="excluded", criticality="optional",
            exclusion_reason="参考仓不纳入备份",
            exclusion_approver="sentinel", content_sha256=None,
            bytes=None, last_captured_at=None))
        rec["declared_source_count"] = 7; rehash(rec)
        self.assertTrue(m.check(rec, as_of=NOW)["ok"])

    def test_excluded_with_hash_rejected(self):
        rec = valid()
        rec["sources"].append(src(
            "backup-source-extra", "code_repo", "repo:example/extra", 7,
            inclusion="excluded", criticality="optional",
            exclusion_reason="参考仓", exclusion_approver="sentinel"))
        rec["declared_source_count"] = 7; rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_duplicate_id_and_location(self):
        rec = valid()
        dup = copy.deepcopy(rec["sources"][0]); dup["restore_order"] = 9
        rec["sources"].append(dup); rec["declared_source_count"] = 7
        rec["declared_included_count"] = 7; rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_dependency_order_and_unknown(self):
        rec = valid()
        rec["sources"][4]["depends_on"] = ["backup-source-ledger"]
        rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])
        rec = valid()
        rec["sources"][4]["depends_on"] = ["backup-source-ghost"]
        rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_included_depends_on_excluded(self):
        rec = valid()
        rec["sources"].append(src(
            "backup-source-extra", "code_repo", "repo:example/extra", 7,
            inclusion="excluded", criticality="optional",
            exclusion_reason="参考仓", exclusion_approver="sentinel",
            content_sha256=None, bytes=None, last_captured_at=None))
        rec["sources"][5]["depends_on"] = ["backup-source-extra"]
        rec["sources"][5]["restore_order"] = 8
        rec["declared_source_count"] = 7; rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_declared_counts_drift(self):
        rec = valid(); rec["declared_included_count"] = 99; rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_hash_tamper(self):
        rec = valid(); rec["sources"][0]["bytes"] = 2048
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_stale_capture(self):
        rec = valid()
        for s in rec["sources"]:
            s["last_captured_at"] = "2026-12-01T19:00:00+08:00"
        rec["compiled_at"] = "2026-12-01T19:30:00+08:00"
        rec["registry_id"] = "backup-sources-2026-12-01-abcd"; rehash(rec)
        r = m.check(rec, as_of=NOW)
        self.assertFalse(r["ok"]); self.assertEqual(r["verdict"], "stale_source")

    def test_capture_after_compile(self):
        rec = valid()
        rec["sources"][0]["last_captured_at"] = "2026-12-24T19:45:00+08:00"
        rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_credential_field_rejected_no_echo(self):
        rec = valid(); rec["sources"][0]["api_key"] = "secret-value"
        rehash(rec)
        r = m.check(rec, as_of=NOW)
        self.assertFalse(r["ok"])
        self.assertNotIn("secret-value", str(r["issues"]))

    def test_location_with_credential_rejected(self):
        rec = valid()
        rec["sources"][4]["location_ref"] = "https://user:pw@example.invalid/c"
        rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_bad_sha_and_bytes(self):
        rec = valid(); rec["sources"][0]["content_sha256"] = "xyz"
        rec["sources"][1]["bytes"] = 0; rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])

    def test_restore_order_duplicate(self):
        rec = valid(); rec["sources"][1]["restore_order"] = 1; rehash(rec)
        self.assertFalse(m.check(rec, as_of=NOW)["ok"])


if __name__ == "__main__":
    unittest.main()
