#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone

import backup_versions_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 21, 0, tzinfo=CST)


def entry(ver, schema, first, last, count, supported=True,
          tool="4.0.0", dropped=None, reason=None):
    return {"brain_version": ver, "export_schema": schema,
            "first_seen_at": first, "last_seen_at": last,
            "package_count": count, "restore_supported": supported,
            "min_restore_tool_version": tool,
            "dropped_at": dropped, "drop_reason": reason}


def good():
    versions = [
        entry("4.1.0", 1, "2026-12-01T05:30:00+08:00",
              "2026-12-10T05:30:00+08:00", 9, supported=False,
              tool="4.2.0", dropped="2026-12-15T10:00:00+08:00",
              reason="旧 schema 无条目校验和，恢复工具已弃"),
        entry("4.2.0", 2, "2026-12-11T05:30:00+08:00",
              "2026-12-20T05:30:00+08:00", 10),
        entry("4.2.3", 2, "2026-12-21T05:30:00+08:00",
              "2026-12-24T05:30:00+08:00", 4),
    ]
    return {"versions_version": 1, "kind": "backup-versions-register",
            "register_id": "versions-2026-12-24",
            "checked_at": "2026-12-24T20:00:00+08:00",
            "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
            "synthetic": False, "versions": versions,
            "declared_version_count": 3, "declared_package_count": 23,
            "declared_current_version": "4.2.3",
            "declared_unsupported_count": 1, "public_claim": True,
            "versions_hash": m.versions_hash(versions), "price": None}


def rehash(reg):
    reg["versions_hash"] = m.versions_hash(reg["versions"])
    return reg


class BackupVersionsCheckTest(unittest.TestCase):
    def check(self, reg):
        return m.check_register(reg, now=NOW)

    def test_good_register_passes(self):
        errors, warnings, derived = self.check(good())
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])
        self.assertEqual(derived["current_version"], "4.2.3")
        self.assertEqual(derived["package_count"], 23)

    def test_empty_register_reported(self):
        reg = good(); reg["versions"] = []
        errors, _, _ = self.check(reg)
        self.assertIn("no_versions_register", errors)

    def test_synthetic_never_counts(self):
        reg = good(); reg["synthetic"] = True
        errors, _, _ = self.check(reg)
        self.assertIn("synthetic_never_counts", errors)

    def test_price_must_be_null(self):
        reg = good(); reg["price"] = 5
        errors, _, _ = self.check(reg)
        self.assertIn("price_must_be_null", errors)

    def test_version_not_increasing_rejected(self):
        reg = good()
        reg["versions"][2]["brain_version"] = "4.2.0"
        errors, _, _ = self.check(rehash(reg))
        self.assertTrue(any("not_increasing" in e for e in errors))

    def test_schema_regression_rejected(self):
        reg = good(); reg["versions"][2]["export_schema"] = 1
        errors, _, _ = self.check(rehash(reg))
        self.assertTrue(any("schema_regressed" in e for e in errors))

    def test_hidden_packages_break_declared_count(self):
        reg = good(); reg["versions"][1]["package_count"] = 11
        errors, _, _ = self.check(rehash(reg))
        self.assertIn("declared_package_count_mismatch", errors)

    def test_unsupported_without_drop_record_rejected(self):
        reg = good()
        reg["versions"][0]["dropped_at"] = None
        reg["versions"][0]["drop_reason"] = None
        errors, _, _ = self.check(rehash(reg))
        self.assertTrue(any("without_drop_record" in e for e in errors))

    def test_supported_with_drop_fields_rejected(self):
        reg = good()
        reg["versions"][2]["drop_reason"] = "不该有的弃版原因"
        errors, _, _ = self.check(rehash(reg))
        self.assertTrue(any("supported_with_drop_fields" in e
                            for e in errors))

    def test_dropped_before_last_seen_rejected(self):
        reg = good()
        reg["versions"][0]["dropped_at"] = "2026-12-09T10:00:00+08:00"
        errors, _, _ = self.check(rehash(reg))
        self.assertTrue(any("dropped_before_last_seen" in e
                            for e in errors))

    def test_current_version_mismatch_rejected(self):
        reg = good(); reg["declared_current_version"] = "4.2.0"
        errors, _, _ = self.check(reg)
        self.assertIn("declared_current_version_mismatch", errors)

    def test_all_unsupported_current_none(self):
        reg = good()
        for e in reg["versions"][1:]:
            e["restore_supported"] = False
            e["dropped_at"] = "2026-12-24T12:00:00+08:00"
            e["drop_reason"] = "恢复工具整体停用待新版"
        reg["declared_current_version"] = None
        reg["declared_unsupported_count"] = 3
        reg["public_claim"] = False
        errors, warnings, derived = self.check(rehash(reg))
        self.assertEqual(errors, [])
        self.assertIsNone(derived["current_version"])

    def test_public_claim_blocked_when_highest_unsupported(self):
        reg = good()
        e = reg["versions"][2]
        e["restore_supported"] = False
        e["dropped_at"] = "2026-12-24T12:00:00+08:00"
        e["drop_reason"] = "最高版发现恢复缺陷先弃"
        reg["declared_current_version"] = "4.2.0"
        reg["declared_unsupported_count"] = 2
        errors, _, _ = self.check(rehash(reg))
        self.assertIn("public_claim_not_allowed", errors)

    def test_stale_register_warned_and_claim_blocked(self):
        reg = good()
        reg["checked_at"] = "2026-12-22T20:00:00+08:00"
        for e in reg["versions"]:
            e["last_seen_at"] = "2026-12-22T05:30:00+08:00"
        reg["versions"][0]["dropped_at"] = "2026-12-22T12:00:00+08:00"
        errors, warnings, _ = self.check(rehash(reg))
        self.assertIn("stale_versions_register", warnings)
        self.assertIn("public_claim_not_allowed", errors)

    def test_hash_tamper_rejected(self):
        reg = good(); reg["versions"][1]["package_count"] = 10
        reg["versions_hash"] = "0" * 64
        errors, _, _ = self.check(reg)
        self.assertIn("versions_hash_mismatch", errors)

    def test_credential_field_rejected_not_echoed(self):
        reg = good(); reg["versions"][0]["api_key"] = "sk-should-not-echo"
        errors, _, _ = self.check(reg)
        joined = " ".join(errors)
        self.assertIn("credential_fields_rejected", joined)
        self.assertNotIn("sk-should-not-echo", joined)

    def test_compiler_equals_verifier_rejected(self):
        reg = good(); reg["verified_by"] = reg["compiled_by"]
        errors, _, _ = self.check(reg)
        self.assertIn("compiler_equals_verifier", errors)

    def test_first_seen_not_increasing_rejected(self):
        reg = good()
        reg["versions"][1]["first_seen_at"] = "2026-12-01T05:30:00+08:00"
        errors, _, _ = self.check(rehash(reg))
        self.assertTrue(any("first_seen_not_increasing" in e
                            for e in errors))

    def test_main_no_args_reports_empty(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
