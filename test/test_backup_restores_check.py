import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_restores_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)
SHA = "a" * 64

def restore(rid="r-1", at="2026-12-23T10:00:00+08:00", result="pass"):
    ok = result == "pass"
    return {"restore_id": rid, "package_name": "brain-2026-12-23.json.gpg",
            "package_sha256": SHA, "restored_at": at,
            "target": "isolated_sandbox", "operator": "liudi-seat",
            "verifier": "sentinel", "decrypt_ok": ok, "integrity_ok": ok,
            "recovered_sha256": SHA if ok else None,
            "recovered_bytes": 12345 if ok else 0,
            "duration_seconds": 42, "result": result,
            "failure_reason": None if ok else "decrypt failed in sandbox",
            "cleanup_done": True}

def doc(restores=None):
    restores = restores if restores is not None else [restore()]
    passes = [r for r in restores if r["result"] == "pass"]
    d = {"restores_version": 1, "kind": m.KIND,
         "register_id": "restores-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "sentinel",
         "synthetic": False, "restores": restores,
         "declared_restore_count": len(restores),
         "declared_pass_count": len(passes),
         "declared_fail_count": len(restores) - len(passes),
         "declared_latest_pass_package":
             passes[-1]["package_name"] if passes else None,
         "public_claim": bool(passes) and restores[-1]["result"] == "pass",
         "price": None}
    d["restores_hash"] = m._canon_hash(
        {k: d[k] for k in ("register_id", "checked_at", "restores")})
    return d

class T(unittest.TestCase):
    def v(self, d): return m.validate(d, now=NOW)
    def test_ok(self): self.assertTrue(self.v(doc())["ok"])
    def test_empty(self):
        self.assertIn("no_restores_register", self.v({})["errors"])
    def test_production_target_rejected(self):
        r = restore(); r["target"] = "production"
        self.assertTrue(any("isolated" in e for e in self.v(doc([r]))["errors"]))
    def test_pass_sha_mismatch(self):
        r = restore(); r["recovered_sha256"] = "b" * 64
        self.assertTrue(any("sha_mismatch" in e for e in self.v(doc([r]))["errors"]))
    def test_pass_without_decrypt(self):
        r = restore(); r["decrypt_ok"] = False
        self.assertTrue(any("decrypt" in e for e in self.v(doc([r]))["errors"]))
    def test_fail_without_reason(self):
        r = restore(result="fail"); r["failure_reason"] = None
        d = doc([restore("r-0", "2026-12-22T10:00:00+08:00"), r])
        self.assertTrue(any("fail_without_reason" in e for e in self.v(d)["errors"]))
    def test_fail_not_hidden_counts(self):
        d = doc([restore("r-0", "2026-12-22T10:00:00+08:00"),
                 restore("r-1", "2026-12-23T10:00:00+08:00", "fail")])
        d["declared_fail_count"] = 0
        self.assertIn("declared_fail_count_mismatch", self.v(d)["errors"])
    def test_no_success(self):
        d = doc([restore(result="fail")])
        self.assertIn("no_successful_restore", self.v(d)["errors"])
    def test_stale(self):
        d = doc([restore(at="2026-11-01T10:00:00+08:00")])
        self.assertIn("stale_restore_drill", self.v(d)["errors"])
    def test_duplicate_id(self):
        d = doc([restore("r-1", "2026-12-22T10:00:00+08:00"), restore()])
        self.assertTrue(any("duplicate" in e for e in self.v(d)["errors"]))
    def test_time_not_increasing(self):
        d = doc([restore(), restore("r-2", "2026-12-23T10:00:00+08:00")])
        self.assertTrue(any("not_increasing" in e for e in self.v(d)["errors"]))
    def test_operator_equals_verifier(self):
        r = restore(); r["verifier"] = "liudi-seat"
        self.assertTrue(any("operator_equals" in e for e in self.v(doc([r]))["errors"]))
    def test_cleanup_required(self):
        r = restore(); r["cleanup_done"] = False
        self.assertTrue(any("cleanup" in e for e in self.v(doc([r]))["errors"]))
    def test_credential_rejected_no_echo(self):
        d = doc(); d["restores"][0]["passphrase"] = "hunter2"
        out = self.v(d)
        self.assertTrue(any("credential" in e for e in out["errors"]))
        self.assertNotIn("hunter2", str(out))
    def test_synthetic_and_price_and_hash(self):
        d = doc(); d["synthetic"] = True; d["price"] = 1
        d["restores_hash"] = "0" * 64
        errs = self.v(d)["errors"]
        self.assertIn("synthetic_not_counted", errs)
        self.assertIn("price_must_be_null", errs)
        self.assertIn("restores_hash_mismatch", errs)
    def test_never_flips(self):
        out = self.v(doc())
        self.assertFalse(out["flips_true_number"]); self.assertFalse(out["restorable"])
        self.assertEqual(out["true_number"], "0/4")

if __name__ == "__main__":
    unittest.main()
