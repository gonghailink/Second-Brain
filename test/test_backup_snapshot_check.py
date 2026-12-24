import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone
import backup_snapshot_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 21, 30, tzinfo=CST)

def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()

def pkg(day, role, size=1000):
    return {"package_name": f"brain-2026-12-{day:02d}.json.gpg",
            "sha256": sha(f"pkg{day}"), "bytes": size,
            "created_at": f"2026-12-{day:02d}T05:30:00+08:00", "role": role}

def doc(pkgs=None):
    pkgs = pkgs if pkgs is not None else [pkg(24, "current"), pkg(23, "previous"), pkg(22, "prune_candidate")]
    d = {"snapshot_version": 1, "kind": m.KIND, "snapshot_id": "snapshot-2026-12-24",
         "taken_at": "2026-12-24T21:00:00+08:00", "compiled_by": "liudi-seat",
         "verified_by": "sentinel", "synthetic": False, "packages": pkgs,
         "declared_counts": {"total": len(pkgs),
                             "kept": sum(1 for p in pkgs if p["role"] in ("current", "previous")),
                             "prune_candidates": sum(1 for p in pkgs if p["role"] == "prune_candidate"),
                             "total_bytes": sum(p["bytes"] for p in pkgs)},
         "price": None}
    d["snapshot_hash"] = m.snapshot_hash(d)
    return d

def rehash(d):
    d["snapshot_hash"] = m.snapshot_hash(d)
    return d

class T(unittest.TestCase):
    def test_ok_keep2(self):
        r = m.validate(doc(), now=NOW)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["restorable"])
        self.assertEqual(r["true_number"], "0/4")
    def test_single_current_ok(self):
        self.assertTrue(m.validate(doc([pkg(24, "current")]), now=NOW)["ok"])
    def test_empty_no_snapshot(self):
        r = m.validate(doc([]), now=NOW)
        self.assertIn("no_snapshot", r["pending"])
    def test_current_must_be_latest(self):
        d = doc([pkg(24, "previous"), pkg(23, "current")])
        self.assertIn("current_must_be_latest_exactly_one", m.validate(d, now=NOW)["errors"])
    def test_two_currents_rejected(self):
        d = doc([pkg(24, "current"), pkg(23, "current")])
        self.assertIn("current_must_be_latest_exactly_one", m.validate(d, now=NOW)["errors"])
    def test_older_must_be_prune_candidate(self):
        d = doc([pkg(24, "current"), pkg(23, "previous"), pkg(22, "previous")])
        errs = m.validate(d, now=NOW)["errors"]
        self.assertTrue(any("prune" in e or "previous" in e for e in errs), errs)
    def test_duplicate_sha_rejected(self):
        p = pkg(23, "previous"); p["sha256"] = sha("pkg24")
        self.assertIn("duplicate_sha256", m.validate(doc([pkg(24, "current"), p]), now=NOW)["errors"])
    def test_date_mismatch(self):
        p = pkg(24, "current"); p["created_at"] = "2026-12-23T05:30:00+08:00"
        self.assertTrue(any("date_mismatch" in e for e in m.validate(doc([p]), now=NOW)["errors"]))
    def test_declared_counts_drift(self):
        d = doc(); d["declared_counts"]["total"] = 99; rehash(d)
        self.assertIn("declared_counts_mismatch", m.validate(d, now=NOW)["errors"])
    def test_hash_tamper(self):
        d = doc(); d["taken_at"] = "2026-12-24T20:00:00+08:00"
        self.assertIn("snapshot_hash_mismatch", m.validate(d, now=NOW)["errors"])
    def test_stale_snapshot(self):
        d = doc(); d["taken_at"] = "2026-12-10T21:00:00+08:00"; rehash(d)
        self.assertIn("stale_snapshot", m.validate(d, now=NOW)["pending"])
    def test_synthetic_never_counts(self):
        d = doc(); d["synthetic"] = True; rehash(d)
        self.assertIn("synthetic_never_counts", m.validate(d, now=NOW)["pending"])
    def test_self_verification(self):
        d = doc(); d["verified_by"] = "liudi-seat"; rehash(d)
        self.assertIn("self_verification", m.validate(d, now=NOW)["errors"])
    def test_credential_field_rejected(self):
        d = doc(); d["packages"][0]["api_key"] = "x"; rehash(d)
        errs = m.validate(d, now=NOW)["errors"]
        self.assertTrue(any(e.startswith("credential_fields") for e in errs), errs)
        self.assertNotIn('"x"', str(errs))
    def test_price_must_be_null(self):
        d = doc(); d["price"] = 5; rehash(d)
        self.assertIn("price_must_be_null", m.validate(d, now=NOW)["errors"])
    def test_bad_bytes(self):
        p = pkg(24, "current", size=0)
        self.assertTrue(any("bad_bytes" in e for e in m.validate(doc([p]), now=NOW)["errors"]))

if __name__ == "__main__":
    unittest.main()
