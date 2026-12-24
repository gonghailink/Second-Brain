import copy, hashlib, unittest
from datetime import datetime, timezone
import junshi_versions_check as jvc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def ver(vid="junshi-version-1", version="1.0.0", status="current", **kw):
    r = {"version_id": vid, "artifact_kind": "seal", "version": version,
         "status": status, "changelog": "密封题册首版谱系登记",
         "breaking_change": False, "migration_note": None,
         "supersedes_version": None, "artifact_hash": H(vid + version),
         "introduced_by": "liudi-seat",
         "introduced_at": "2026-12-24T18:00:00+08:00",
         "yanked_reason": None}
    if status == "yanked":
        r["yanked_reason"] = "版本内容有误撤版留痕"
    r.update(kw)
    return r

def derived(vers):
    cur = {}
    for kind in {r["artifact_kind"] for r in vers}:
        rows = [r for r in vers if r["artifact_kind"] == kind
                and r["status"] == "current"]
        if rows:
            cur[kind] = rows[0]["version"]
    return cur

def reg(num=1, declared="2026-12-24T19:30:00+08:00", vers=None):
    vers = [ver()] if vers is None else vers
    d = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-versions-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "versions": vers,
         "declared_versions": len(vers),
         "declared_current": sum(1 for r in vers
                                 if r["status"] == "current"),
         "declared_kinds": len({r["artifact_kind"] for r in vers}),
         "current_versions": derived(vers),
         "true_number": "0/31", "price": None}
    d["registry_hash"] = jvc.canon_hash(d)
    return d

def hist(*regs):
    return {"set_id": "junshi-blind-v2", "registries": list(regs),
            "true_number": "0/31", "price": None}

def two():
    v1_old = ver(status="draft")
    v1 = ver(status="superseded")
    v2 = ver("junshi-version-2", "1.1.0", "current",
             supersedes_version="1.0.0",
             introduced_at="2026-12-24T19:10:00+08:00")
    return hist(reg(1, vers=[v1_old]),
                reg(2, "2026-12-24T19:45:00+08:00", vers=[v1, v2]))

class T(unittest.TestCase):
    def chk(self, p): return jvc.validate(p, as_of=NOW)
    def bad(self, p, needle):
        r = self.chk(p)
        self.assertEqual(r["status"], "INVALID", r)
        self.assertTrue(any(needle in e for e in r["errors"]), r["errors"])
    def test_valid_history_draft_to_superseded_current(self):
        r = self.chk(two())
        self.assertEqual(r["status"], "VALID_VERSIONS_HISTORY", r)
        self.assertEqual(r["current_versions"], {"seal": "1.1.0"})
        self.assertEqual((r["registries"], r["superseded"],
                          r["old_pending_registries"]), (2, 1, 1))
        self.assertFalse(r["flips_true_number"]); self.assertIsNone(r["price"])
    def test_none_hold(self):
        r = self.chk(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
    def test_latest_draft_pending(self):
        r = self.chk(hist(reg(1, vers=[ver(status="draft")])))
        self.assertEqual(r["status"], "PENDING_VERSIONS_HISTORY")
    def test_strict_semver_rejects_v_and_leading_zero(self):
        self.bad(hist(reg(1, vers=[ver(version="v1.0.0")])), "strict semver")
        self.bad(hist(reg(1, vers=[ver(version="01.0.0")])), "strict semver")
    def test_downgrade_listing_rejected(self):
        v2 = ver("junshi-version-2", "1.1.0", "superseded",
                 supersedes_version="1.0.0")
        self.bad(hist(reg(1, vers=[v2, ver()])), "strictly")
    def test_current_must_be_highest_non_yanked(self):
        v2 = ver("junshi-version-2", "1.1.0", "superseded",
                 supersedes_version="1.0.0")
        self.bad(hist(reg(1, vers=[ver(), v2])), "highest")
    def test_yanked_top_falls_back_current(self):
        v1 = ver()
        v2 = ver("junshi-version-2", "1.1.0", "yanked",
                 supersedes_version="1.0.0")
        r = self.chk(hist(reg(1, vers=[v1, v2])))
        self.assertEqual(r["status"], "VALID_VERSIONS_HISTORY", r)
        self.assertEqual(r["yanked"], 1)
    def test_major_bump_needs_breaking_and_note(self):
        v1 = ver(status="superseded")
        v2 = ver("junshi-version-2", "2.0.0", "current",
                 supersedes_version="1.0.0")
        self.bad(hist(reg(1, vers=[v1, v2])), "major bump")
        v2["breaking_change"] = True
        self.bad(hist(reg(1, vers=[v1, v2])), "migration_note")
        v2["migration_note"] = "旧版登记须按新字段迁移"
        r = self.chk(hist(reg(1, vers=[v1, v2])))
        self.assertEqual(r["status"], "VALID_VERSIONS_HISTORY", r)
    def test_supersedes_chain_must扣(self):
        v1 = ver(status="superseded")
        v2 = ver("junshi-version-2", "1.1.0", "current",
                 supersedes_version=None)
        self.bad(hist(reg(1, vers=[v1, v2])), "supersedes_version")
    def test_draft_below_current_rejected(self):
        # 草稿 0.9.0 排在 1.0.0 前且 supersedes 链自洽, 仍须拒: 草稿只能更高
        v0 = ver("junshi-version-0", "0.9.0", "draft")
        v1 = ver(supersedes_version="0.9.0")
        self.bad(hist(reg(1, vers=[v0, v1])), "draft must be higher")
    def test_version_disappeared(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00", vers=[]))
        self.bad(p, "disappeared")
    def test_immutable_changelog_changed(self):
        p = two()
        p["registries"][1]["versions"][0]["changelog"] = "事后改口的说明"
        p["registries"][1]["registry_hash"] = jvc.canon_hash(
            p["registries"][1])
        self.bad(p, "changelog changed")
    def test_superseded_terminal_no_reopen(self):
        p = two()
        p["registries"].append(reg(3, "2026-12-24T19:50:00+08:00", vers=[
            ver(status="current"),
            ver("junshi-version-2", "1.1.0", "superseded",
                supersedes_version="1.0.0",
                introduced_at="2026-12-24T19:10:00+08:00")]))
        self.bad(p, "not allowed")
    def test_kind_version_reused_by_new_id(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00", vers=[
            ver(status="superseded"),
            ver("junshi-version-9", "1.0.0", "current",
                supersedes_version="1.0.0")]))
        self.bad(p, "already registered")
    def test_current_versions_declared_mismatch(self):
        d = reg(1); d["current_versions"] = {"seal": "9.9.9"}
        d["registry_hash"] = jvc.canon_hash(d)
        self.bad(hist(d), "current_versions declared")
    def test_credential_and_synthetic_and_price_rejected(self):
        p = hist(reg(1)); p["token"] = "x"
        self.bad(p, "credential")
        p = hist(reg(1)); p["synthetic"] = True
        self.bad(p, "synthetic")
        p = hist(reg(1)); p["price"] = 1
        self.bad(p, "price must be null")

if __name__ == "__main__":
    unittest.main()
