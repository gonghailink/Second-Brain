import copy, hashlib, unittest
from datetime import datetime, timezone
import junshi_releases_check as jrc

NOW = datetime(2026, 12, 24, 20, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()

def rel(status="released", **kw):
    r = {"release_id": "junshi-release-1", "title": "密封题册发布",
         "artifact_kind": "seal", "version": "1.0.0",
         "artifact_hash": H("sealed"), "artifact_bytes": 1234,
         "status": status, "prepared_by": "liudi-seat",
         "prepared_at": "2026-12-24T18:00:00+08:00",
         "approved_by": None, "approved_at": None, "released_at": None,
         "superseded_by": None, "withdrawn_reason": None,
         "evidence_hash": None}
    if status in ("approved", "released", "superseded"):
        r["approved_by"] = "deeprhys-chair"
        r["approved_at"] = "2026-12-24T18:30:00+08:00"
    if status in ("released", "superseded"):
        r["released_at"] = "2026-12-24T19:00:00+08:00"
        r["evidence_hash"] = H("evidence")
    if status == "withdrawn":
        r["withdrawn_reason"] = "版本有误撤回"
    r.update(kw)
    return r

def reg(num=1, declared="2026-12-24T19:30:00+08:00", rels=None):
    rels = [rel()] if rels is None else rels
    d = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-releases-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "releases": rels,
         "declared_releases": len(rels),
         "declared_released": sum(1 for r in rels
                                  if r["status"] == "released"),
         "declared_open": sum(1 for r in rels
                              if r["status"] in ("draft", "approved")),
         "true_number": "0/31", "price": None}
    d["registry_hash"] = jrc.canon_hash(d)
    return d

def fix(d):
    d["registry_hash"] = jrc.canon_hash(d); return d

def hist(*regs):
    return {"set_id": "junshi-blind-v2", "registries": list(regs),
            "true_number": "0/31", "price": None}

def two():
    return hist(reg(1, rels=[rel("approved")]),
                reg(2, "2026-12-24T19:45:00+08:00"))

class T(unittest.TestCase):
    def chk(self, p): return jrc.validate(p, as_of=NOW)
    def bad(self, p, needle):
        r = self.chk(p)
        self.assertEqual(r["status"], "INVALID", r)
        self.assertTrue(any(needle in e for e in r["errors"]), r["errors"])
    def test_valid_history_approved_to_released(self):
        r = self.chk(two())
        self.assertEqual(r["status"], "VALID_RELEASES_HISTORY")
        self.assertEqual((r["registries"], r["released"],
                          r["old_pending_registries"]), (2, 1, 1))
        self.assertFalse(r["flips_true_number"]); self.assertIsNone(r["price"])
    def test_none_hold(self):
        r = self.chk(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
    def test_latest_draft_pending(self):
        r = self.chk(hist(reg(1, rels=[rel("draft")])))
        self.assertEqual(r["status"], "PENDING_RELEASES_HISTORY")
    def test_number_not_increasing(self):
        p = two(); p["registries"][1] = reg(1, "2026-12-24T19:45:00+08:00")
        self.bad(p, "number not increasing")
    def test_declared_not_increasing(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:30:00+08:00"))
        self.bad(p, "declared_at not increasing")
    def test_release_disappeared(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00", rels=[]))
        self.bad(p, "disappeared")
    def test_immutable_hash_changed(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                             rels=[rel(artifact_hash=H("other"))]))
        self.bad(p, "artifact_hash changed")
    def test_status_regression(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                             rels=[rel("approved")]))
        self.bad(p, "not allowed")
    def test_receipt_revoked(self):
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                             rels=[rel(evidence_hash=H("x"))]))
        self.bad(p, "receipt evidence_hash")
    def test_same_kind_version_new_id(self):
        r2 = rel(release_id="junshi-release-2")
        p = hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                             rels=[rel(), r2]))
        self.bad(p, "already released as")
    def test_self_approve_rejected(self):
        p = hist(reg(1, rels=[rel(approved_by="liudi-seat")]))
        self.bad(p, "approver must differ")
    def test_released_without_evidence(self):
        p = hist(reg(1, rels=[rel(evidence_hash=None)]))
        self.bad(p, "evidence_hash")
    def test_declared_count_drift(self):
        d = reg(1); d["declared_released"] = 0; fix(d)
        self.bad(hist(d), "declared_released")
    def test_registry_hash_drift(self):
        d = reg(1); d["releases"][0]["title"] = "改口标题"
        self.bad(hist(d), "registry_hash mismatch")
    def test_synthetic_and_credential_and_price(self):
        p = two(); p["synthetic"] = True; self.bad(p, "synthetic")
        p = two(); p["api_key"] = "x"; self.bad(p, "credential")
        p = two(); p["price"] = 1; self.bad(p, "price must be null")
        p = two(); p["true_number"] = "1/31"; self.bad(p, "0/31")
    def test_superseded_flow(self):
        r1 = rel("superseded", superseded_by="junshi-release-2")
        r2 = rel(release_id="junshi-release-2", version="1.0.1",
                 artifact_hash=H("sealed2"))
        r = self.chk(hist(reg(1), reg(2, "2026-12-24T19:45:00+08:00",
                                      rels=[r1, r2])))
        self.assertEqual(r["status"], "VALID_RELEASES_HISTORY", r)
        self.assertEqual((r["released"], r["superseded"]), (1, 1))

if __name__ == "__main__":
    unittest.main()
