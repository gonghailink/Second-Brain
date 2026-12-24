import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_releases_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)

def release(rid="rel-1", version="4.2.0", schema=2,
            at="2026-12-18T10:00:00+08:00", status="superseded",
            supersedes=None, sha="a" * 40, min_ver=None):
    return {"release_id": rid, "version": version, "export_schema": schema,
            "released_at": at, "git_sha": sha,
            "package_format": "brain-json-gpg", "encryption": "gpg",
            "status": status, "supersedes": supersedes,
            "rollback_to": None, "rollback_reason": None,
            "approved_by": "helmsman", "approval_ref": "approval/2026-12-18",
            "min_restore_version": min_ver or version,
            "restore_compatible_from_schema": 1,
            "summary": "backup format release summary"}

def base_releases():
    return [release(),
            release("rel-2", "4.2.3", 2, "2026-12-20T10:00:00+08:00",
                    "active", "4.2.0", "b" * 40, "4.2.0")]

def doc(releases=None):
    releases = releases if releases is not None else base_releases()
    actives = [r["version"] for r in releases if r["status"] == "active"]
    d = {"releases_version": 1, "kind": m.KIND,
         "register_id": "releases-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "sentinel",
         "synthetic": False, "releases": releases,
         "declared_release_count": len(releases),
         "declared_active_version": actives[0] if len(actives) == 1 else None,
         "declared_rolled_back_count":
             sum(1 for r in releases if r["status"] == "rolled_back"),
         "public_claim": bool(releases) and releases[-1]["status"] == "active",
         "price": None}
    d["releases_hash"] = m._canon_hash(
        {k: d[k] for k in ("register_id", "checked_at", "releases")})
    return d

class T(unittest.TestCase):
    def v(self, d): return m.validate(d, now=NOW)
    def test_ok(self):
        out = self.v(doc()); self.assertTrue(out["ok"], out)
        self.assertEqual(out["active_version"], "4.2.3")
        self.assertFalse(out["flips_true_number"])
        self.assertFalse(out["restorable"]); self.assertIsNone(out["price"])
    def test_empty(self):
        self.assertIn("no_releases_register", self.v({})["errors"])
    def test_version_not_increasing(self):
        rs = base_releases(); rs[1]["version"] = "4.2.0"
        rs[1]["min_restore_version"] = "4.2.0"
        self.assertTrue(any("version_not_increasing" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_schema_regressed(self):
        rs = base_releases(); rs[0]["export_schema"] = 3
        self.assertTrue(any("schema_regressed" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_supersedes_chain(self):
        rs = base_releases(); rs[1]["supersedes"] = "4.1.0"
        self.assertTrue(any("supersedes_mismatch" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_two_active(self):
        rs = base_releases(); rs[0]["status"] = "active"
        self.assertIn("exactly_one_active_required", self.v(doc(rs))["errors"])
    def test_active_not_latest_live(self):
        rs = base_releases()
        rs[0]["status"] = "active"; rs[1]["status"] = "superseded"
        self.assertTrue(any("active_must_be_latest" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_rolled_back_ok_and_public_claim_off(self):
        rs = base_releases()
        bad = release("rel-3", "4.3.0", 3, "2026-12-22T10:00:00+08:00",
                      "rolled_back", "4.2.3", "c" * 40, "4.2.0")
        bad["rollback_to"] = "4.2.3"
        bad["rollback_reason"] = "export schema broke restore"
        bad["restore_compatible_from_schema"] = 2
        out = self.v(doc(rs + [bad]))
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["rolled_back_count"], 1)
    def test_rollback_without_reason_or_target(self):
        rs = base_releases()
        bad = release("rel-3", "4.3.0", 3, "2026-12-22T10:00:00+08:00",
                      "rolled_back", "4.2.3", "c" * 40, "4.2.0")
        errs = self.v(doc(rs + [bad]))["errors"]
        self.assertTrue(any("rollback_to_invalid" in e for e in errs))
        self.assertTrue(any("rollback_without_reason" in e for e in errs))
    def test_rollback_count_not_hidden(self):
        rs = base_releases()
        bad = release("rel-3", "4.3.0", 3, "2026-12-22T10:00:00+08:00",
                      "rolled_back", "4.2.3", "c" * 40, "4.2.0")
        bad["rollback_to"] = "4.2.3"; bad["rollback_reason"] = "broke restore"
        d = doc(rs + [bad]); d["declared_rolled_back_count"] = 0
        self.assertIn("declared_rolled_back_count_mismatch",
                      self.v(d)["errors"])
    def test_seat_cannot_approve_release(self):
        rs = base_releases(); rs[1]["approved_by"] = "liudi-seat"
        self.assertTrue(any("helmsman" in e for e in self.v(doc(rs))["errors"]))
    def test_min_restore_must_be_released(self):
        rs = base_releases(); rs[1]["min_restore_version"] = "4.2.1"
        self.assertTrue(any("min_restore" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_compat_schema_bounds(self):
        rs = base_releases(); rs[1]["restore_compatible_from_schema"] = 9
        self.assertTrue(any("compatible_from_schema" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_duplicate_git_sha(self):
        rs = base_releases(); rs[1]["git_sha"] = "a" * 40
        self.assertTrue(any("git_sha_duplicate" in e
                            for e in self.v(doc(rs))["errors"]))
    def test_stale_register_and_public_claim(self):
        d = doc(); d["checked_at"] = "2026-12-20T21:00:00+08:00"
        d["releases_hash"] = m._canon_hash(
            {k: d[k] for k in ("register_id", "checked_at", "releases")})
        errs = self.v(d)["errors"]
        self.assertIn("stale_releases_register", errs)
        self.assertIn("public_claim_not_allowed", errs)
    def test_synthetic_and_credential_and_hash(self):
        d = doc(); d["synthetic"] = True
        self.assertIn("synthetic_not_counted", self.v(d)["errors"])
        d = doc(); d["releases"][0]["api_key"] = "x"
        self.assertTrue(any("credential_fields_rejected" in e
                            for e in self.v(d)["errors"]))
        d = doc(); d["releases"][0]["summary"] = "tampered summary text"
        self.assertIn("releases_hash_mismatch", self.v(d)["errors"])

if __name__ == "__main__":
    unittest.main()
