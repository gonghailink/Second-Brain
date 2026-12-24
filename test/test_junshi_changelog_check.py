import copy, hashlib, unittest
from datetime import datetime, timezone
import junshi_changelog_check as jcc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def entry(cid="junshi-change-1", status="released", **kw):
    r = {"change_id": cid, "artifact_kind": "seal", "category": "added",
         "summary": "密封题册新增哈希封存登记",
         "status": status, "version": "1.0.0", "breaking_change": False,
         "migration_note": None, "corrects_change_id": None,
         "evidence_hash": H(cid), "recorded_by": "liudi-seat",
         "recorded_at": "2026-12-24T18:00:00+08:00",
         "released_at": "2026-12-24T18:30:00+08:00",
         "retract_reason": None}
    if status == "unreleased":
        r.update(version=None, released_at=None, evidence_hash=None)
    if status == "retracted":
        r["retract_reason"] = "条目内容有误撤回留痕"
    r.update(kw)
    return r

def reg(num=1, declared="2026-12-24T19:30:00+08:00", entries=None):
    entries = [entry()] if entries is None else entries
    by_cat, latest = {}, {}
    for r in entries:
        by_cat[r["category"]] = by_cat.get(r["category"], 0) + 1
        if r["status"] == "released":
            k = r["artifact_kind"]
            if k not in latest or r["version"] > latest[k]:
                latest[k] = r["version"]
    d = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-changelog-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "entries": entries,
         "declared_entries": len(entries),
         "declared_released": sum(1 for r in entries
                                  if r["status"] == "released"),
         "declared_unreleased": sum(1 for r in entries
                                    if r["status"] == "unreleased"),
         "declared_retracted": sum(1 for r in entries
                                   if r["status"] == "retracted"),
         "declared_kinds": len({r["artifact_kind"] for r in entries}),
         "declared_by_category": by_cat, "latest_versions": latest,
         "true_number": "0/31", "price": None}
    d["registry_hash"] = jcc.canon_hash(d)
    return d

def hist(*regs):
    return {"set_id": "junshi-blind-v2", "registries": list(regs),
            "true_number": "0/31", "price": None}

def two():
    e1_old = entry(status="unreleased")
    e1 = entry()
    e2 = entry("junshi-change-2", category="fixed", version="1.0.1",
               summary="修复密封回执时刻时区标注",
               recorded_at="2026-12-24T19:10:00+08:00",
               released_at="2026-12-24T19:20:00+08:00")
    return hist(reg(1, entries=[e1_old]),
                reg(2, "2026-12-24T19:45:00+08:00", entries=[e1, e2]))

class T(unittest.TestCase):
    def chk(self, p): return jcc.validate(p, as_of=NOW)
    def bad(self, p, needle):
        r = self.chk(p)
        self.assertEqual(r["status"], "INVALID", r)
        self.assertTrue(any(needle in e for e in r["errors"]), r["errors"])
    def test_valid_history_unreleased_to_released(self):
        r = self.chk(two())
        self.assertEqual(r["status"], "VALID_CHANGELOG_HISTORY", r)
        self.assertEqual(r["latest_versions"], {"seal": "1.0.1"})
        self.assertEqual((r["registries"], r["released"],
                          r["old_pending_registries"]), (2, 2, 1))
        self.assertFalse(r["flips_true_number"]); self.assertIsNone(r["price"])
    def test_none_hold(self):
        r = self.chk(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
    def test_latest_unreleased_pending(self):
        r = self.chk(hist(reg(1, entries=[entry(status="unreleased")])))
        self.assertEqual(r["status"], "PENDING_CHANGELOG_HISTORY")
        self.assertIn("junshi-change-1:unreleased", r["pending"])
    def test_unreleased_must_not_carry_version(self):
        e = entry(status="unreleased", version="1.0.0")
        self.bad(hist(reg(1, entries=[e])), "must not carry")
    def test_released_needs_version_and_evidence(self):
        self.bad(hist(reg(1, entries=[entry(version="v1.0.0")])),
                 "strict semver")
        self.bad(hist(reg(1, entries=[entry(evidence_hash=None)])),
                 "evidence_hash")
    def test_removed_must_be_breaking_with_migration(self):
        e = entry(category="removed", summary="移除旧版密封登记入口")
        self.bad(hist(reg(1, entries=[e])), "removed must set breaking")
        e2 = entry(category="deprecated", summary="弃用旧版密封登记入口")
        self.bad(hist(reg(1, entries=[e2])), "needs migration_note")
        ok = entry(category="removed", summary="移除旧版密封登记入口",
                   breaking_change=True,
                   migration_note="改用新版密封登记入口迁移")
        self.assertEqual(self.chk(hist(reg(1, entries=[ok])))["status"],
                         "VALID_CHANGELOG_HISTORY")
    def test_bad_category_and_placeholder_summary(self):
        self.bad(hist(reg(1, entries=[entry(category="misc")])),
                 "category must be")
        self.bad(hist(reg(1, entries=[entry(summary="待补")])),
                 "summary missing")
    def test_duplicate_change_rejected(self):
        e2 = entry("junshi-change-2",
                   recorded_at="2026-12-24T18:10:00+08:00")
        self.bad(hist(reg(1, entries=[entry(), e2])), "duplicate change")
    def test_backfill_older_version_rejected(self):
        e2 = entry("junshi-change-2", category="fixed", version="0.9.0",
                   summary="补记旧版密封修复条目说明",
                   recorded_at="2026-12-24T18:10:00+08:00",
                   released_at="2026-12-24T18:40:00+08:00")
        self.bad(hist(reg(1, entries=[entry(), e2])), "backfilled")
    def test_correction_entry_rules(self):
        corr = entry("junshi-change-2", category="changed",
                     summary="订正密封登记条目的适用范围",
                     corrects_change_id="junshi-change-1",
                     recorded_at="2026-12-24T18:10:00+08:00",
                     released_at="2026-12-24T18:40:00+08:00")
        r = self.chk(hist(reg(1, entries=[entry(), corr])))
        self.assertEqual(r["status"], "VALID_CHANGELOG_HISTORY", r)
        self.assertEqual(r["corrections"], 1)
        bad = entry("junshi-change-2", category="changed",
                    summary="订正一条不存在的变更条目",
                    corrects_change_id="junshi-change-9",
                    recorded_at="2026-12-24T18:10:00+08:00",
                    released_at="2026-12-24T18:40:00+08:00")
        self.bad(hist(reg(1, entries=[entry(), bad])), "earlier entry")
    def test_entry_disappears_rejected(self):
        e2 = entry("junshi-change-2", category="fixed", version="1.0.1",
                   summary="修复密封回执时刻时区标注",
                   recorded_at="2026-12-24T19:10:00+08:00",
                   released_at="2026-12-24T19:20:00+08:00")
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                             entries=[e2]))
        self.bad(p, "disappeared")
    def test_summary_changed_across_registries_rejected(self):
        p = two()
        p["registries"][1]["entries"][0]["summary"] = "悄悄改掉的变更说明文字"
        p["registries"][1]["registry_hash"] = jcc.canon_hash(
            p["registries"][1])
        self.bad(p, "summary changed")
    def test_released_cannot_go_back_unreleased(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                             entries=[entry(status="unreleased")]))
        self.bad(p, "not allowed")
    def test_retracted_kept_with_reason(self):
        r = self.chk(hist(reg(1, entries=[entry(status="retracted")])))
        self.assertEqual(r["status"], "VALID_CHANGELOG_HISTORY", r)
        self.assertEqual(r["retracted"], 1)
        e = entry(status="retracted", retract_reason=None)
        self.bad(hist(reg(1, entries=[e])), "retracted needs")
    def test_declared_counts_and_hash_mismatch(self):
        p = hist(reg(1)); p["registries"][0]["declared_released"] = 9
        p["registries"][0]["registry_hash"] = jcc.canon_hash(
            p["registries"][0])
        self.bad(p, "declared_released")
        p2 = hist(reg(1)); p2["registries"][0]["declared_entries"] = 9
        self.bad(p2, "registry_hash mismatch")
    def test_synthetic_credential_price_flip_rejected(self):
        p = hist(reg(1)); p["synthetic"] = True
        self.bad(p, "synthetic")
        p = hist(reg(1)); p["registries"][0]["entries"][0]["token"] = "x"
        self.bad(p, "credential")
        p = hist(reg(1)); p["price"] = 10
        self.bad(p, "price must be null")
        p = hist(reg(1)); p["flips_true_number"] = True
        self.bad(p, "flips_true_number")

if __name__ == "__main__":
    unittest.main()
