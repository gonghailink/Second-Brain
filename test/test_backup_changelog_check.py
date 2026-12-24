import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_changelog_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)


def entry(version="1.0.0", day=20, **kw):
    e = {"version": version,
         "released_at": f"2026-12-{day:02d}T10:00:00+08:00",
         "breaking": False, "migration_note": None,
         "security_scope": None,
         "changes": [{"category": "added", "text": "新增逐表导出清单"}]}
    e.update(kw)
    return e


def reg(entries=None, **kw):
    entries = entries if entries is not None else [entry()]
    r = {"changelog_version": 1, "kind": m.KIND,
         "register_id": "changelog-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "synthetic": False, "entries": entries,
         "declared_version_count": len(entries),
         "declared_change_count": sum(len(e["changes"]) for e in entries),
         "declared_breaking_count": sum(
             1 for e in entries if e["breaking"] or any(
                 c["category"] == "removed" for c in e["changes"])),
         "declared_security_count": sum(
             1 for e in entries if any(
                 c["category"] == "security" for c in e["changes"])),
         "declared_latest_version": entries[-1]["version"] if entries else None,
         "public_claim": False, "price": None}
    r.update(kw)
    r["changelog_hash"] = m.changelog_hash(r["entries"])
    return r


class ChangelogCheck(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok(self):
        errors, warnings, derived = self.check(reg())
        self.assertEqual((errors, warnings), ([], []))
        self.assertEqual(derived["latest_version"], "1.0.0")

    def test_empty(self):
        errors, _, _ = self.check(reg([]))
        self.assertIn("no_changelog_register", errors)

    def test_synthetic(self):
        errors, _, _ = self.check(reg(synthetic=True))
        self.assertIn("synthetic_never_counts", errors)

    def test_price(self):
        errors, _, _ = self.check(reg(price=5))
        self.assertIn("price_must_be_null", errors)

    def test_version_not_increasing(self):
        errors, _, _ = self.check(reg([entry("1.1.0", 20), entry("1.0.0", 21)]))
        self.assertTrue(any("version_not_increasing" in e for e in errors))

    def test_released_not_increasing(self):
        errors, _, _ = self.check(reg([entry("1.0.0", 21), entry("1.1.0", 20)]))
        self.assertTrue(any("released_not_increasing" in e for e in errors))

    def test_breaking_without_migration(self):
        errors, _, _ = self.check(reg([entry(breaking=True)]))
        self.assertTrue(any("breaking_without_migration" in e for e in errors))

    def test_removed_needs_migration(self):
        e = entry(changes=[{"category": "removed", "text": "移除旧导出格式"}])
        errors, _, _ = self.check(reg([e]))
        self.assertTrue(any("breaking_without_migration" in x for x in errors))

    def test_breaking_with_migration_ok(self):
        e = entry(breaking=True, migration_note="旧包先用 1.x 工具转一遍")
        errors, warnings, derived = self.check(reg([e]))
        self.assertEqual((errors, warnings), ([], []))
        self.assertEqual(derived["breaking_count"], 1)

    def test_nonbreaking_with_migration_rejected(self):
        errors, _, _ = self.check(reg([entry(migration_note="其实没破坏什么")]))
        self.assertTrue(any("nonbreaking_with_migration" in e for e in errors))

    def test_security_without_scope(self):
        e = entry(changes=[{"category": "security", "text": "修复路径穿越"}])
        errors, _, _ = self.check(reg([e]))
        self.assertTrue(any("security_without_scope" in x for x in errors))

    def test_security_with_scope_ok(self):
        e = entry(changes=[{"category": "security", "text": "修复路径穿越"}],
                  security_scope="仅影响解包路径校验")
        errors, warnings, derived = self.check(reg([e]))
        self.assertEqual((errors, warnings), ([], []))
        self.assertEqual(derived["security_count"], 1)

    def test_duplicate_change(self):
        c = {"category": "fixed", "text": "修复空包误报成功"}
        errors, _, _ = self.check(reg([entry(changes=[c, dict(c)])]))
        self.assertTrue(any("duplicate_change" in e for e in errors))

    def test_placeholder_text(self):
        e = entry(changes=[{"category": "changed", "text": "todo"}])
        errors, _, _ = self.check(reg([e]))
        self.assertTrue(any("text_not_real" in x for x in errors))

    def test_declared_mismatch(self):
        errors, _, _ = self.check(reg(declared_change_count=99))
        self.assertIn("declared_change_count_mismatch", errors)

    def test_hash_mismatch(self):
        r = reg()
        r["changelog_hash"] = "0" * 64
        errors, _, _ = self.check(r)
        self.assertIn("changelog_hash_mismatch", errors)

    def test_credential_rejected_no_echo(self):
        r = reg()
        r["entries"][0]["changes"][0]["text"] = "正常条目文本"
        r2 = copy.deepcopy(r)
        r2["api_key"] = "should-not-echo"
        errors, _, _ = self.check(r2)
        self.assertTrue(any("credential_fields_rejected" in e for e in errors))
        self.assertNotIn("should-not-echo", str(errors))

    def test_stale_and_public_claim(self):
        r = reg(checked_at="2026-12-20T10:00:00+08:00", public_claim=True)
        errors, warnings, _ = self.check(r)
        self.assertIn("stale_changelog_register", warnings)
        self.assertIn("public_claim_not_allowed", errors)

    def test_compiler_equals_verifier(self):
        errors, _, _ = self.check(reg(verified_by="liudi-seat"))
        self.assertIn("compiler_equals_verifier", errors)


if __name__ == "__main__":
    unittest.main()
