#!/usr/bin/env python3
import copy, sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc

NOW = "2026-12-24T20:00:00+08:00"

def entry(n=1, **kw):
    b = {"blocker_id": f"junshi-blocker-{n}", "title": "pipeline signature missing",
         "category": "signature", "owner": "junshi-pipeline",
         "blocks_stage": "roles", "severity": "critical", "status": "open",
         "opened_at": "2026-12-24T17:00:00+08:00", "resolved_at": None,
         "resolution": None, "evidence_hash": None, "depends_on": []}
    b.update(kw)
    return b

def reg(blockers=None, **kw):
    blockers = [entry()] if blockers is None else blockers
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-blockers-1",
         "declared_at": NOW, "declared_by": "deeprhys-chair",
         "blockers": blockers,
         "declared_open": sum(b["status"] == "open" for b in blockers),
         "declared_resolved": sum(b["status"] == "resolved" for b in blockers),
         "declared_critical_open": sum(
             b["status"] == "open" and b["severity"] == "critical"
             for b in blockers),
         "true_number": "0/31", "price": None}
    r.update(kw)
    r["registry_hash"] = bc.registry_digest(r)
    return r

class T(unittest.TestCase):
    def v(self, r, **kw):
        return bc.validate(r, as_of=NOW, **kw)
    def test_valid_open(self):
        res = self.v(reg())
        self.assertEqual(res["status"], "VALID_BLOCKERS")
        self.assertEqual((res["open"], res["critical_open"]), (1, 1))
        self.assertFalse(res["flips_true_number"])
    def test_none_hold(self):
        res = self.v(None)
        self.assertEqual(res["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(res["true_number"], "0/31")
    def test_empty_hold(self):
        self.assertEqual(self.v(reg([]))["status"], "HOLD_EMPTY")
    def test_reserved_owner_must_helmsman(self):
        r = reg([entry(category="credential", owner="deeprhys-chair")])
        self.assertEqual(self.v(r)["status"], "INVALID")
        r = reg([entry(category="credential", owner="user-helmsman")])
        self.assertEqual(self.v(r)["status"], "VALID_BLOCKERS")
    def test_resolved_needs_evidence(self):
        b = entry(status="resolved",
                  resolved_at="2026-12-24T18:00:00+08:00",
                  resolution="signed and read back")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b["evidence_hash"] = "a" * 64
        self.assertEqual(self.v(reg([b]))["status"], "VALID_BLOCKERS")
    def test_critical_never_waived(self):
        b = entry(status="waived", waived_by="deeprhys-chair",
                  resolution="chair waives")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b["severity"] = "low"
        self.assertEqual(self.v(reg([b]))["status"], "VALID_BLOCKERS")
    def test_counts_drift(self):
        r = reg(); r["declared_open"] = 0
        r["registry_hash"] = bc.registry_digest(r)
        self.assertEqual(self.v(r)["status"], "INVALID")
    def test_hash_tamper(self):
        r = reg(); r["blockers"][0]["title"] = "changed"
        self.assertEqual(self.v(r)["status"], "INVALID")
    def test_duplicate_id_title(self):
        self.assertEqual(self.v(reg([entry(), entry()]))["status"], "INVALID")
    def test_dependency_cycle_and_unknown(self):
        a = entry(1, title="a", depends_on=["junshi-blocker-2"])
        b = entry(2, title="b", depends_on=["junshi-blocker-1"])
        self.assertEqual(self.v(reg([a, b]))["status"], "INVALID")
        c = entry(1, depends_on=["junshi-blocker-9"])
        self.assertEqual(self.v(reg([c]))["status"], "INVALID")
    def test_resolved_depends_open(self):
        a = entry(1, title="a", status="resolved",
                  resolved_at="2026-12-24T18:00:00+08:00",
                  resolution="done", evidence_hash="b" * 64,
                  depends_on=["junshi-blocker-2"])
        b = entry(2, title="b")
        self.assertEqual(self.v(reg([a, b]))["status"], "INVALID")
    def test_stale_open_named(self):
        b = entry(opened_at="2026-11-01T17:00:00+08:00")
        res = self.v(reg([b]))
        self.assertEqual(res["status"], "VALID_BLOCKERS")
        self.assertEqual(res["stale_open"], ["junshi-blocker-1"])
    def test_current_cross_check(self):
        cur = {"blockers": ["pipeline signature missing"]}
        self.assertEqual(self.v(reg(), current=cur)["status"], "VALID_BLOCKERS")
        cur = {"blockers": ["other"]}
        self.assertEqual(self.v(reg(), current=cur)["status"], "INVALID")
    def test_synthetic_price_cred(self):
        self.assertEqual(self.v(reg(synthetic=True))["status"], "INVALID")
        self.assertEqual(self.v(reg(price=1))["status"], "INVALID")
        r = reg(); r["api_key"] = "x"
        r["registry_hash"] = bc.registry_digest(r)
        res = self.v(r)
        self.assertEqual(res["status"], "INVALID")
        self.assertNotIn('"x"', str(res))
    def test_placeholder_and_stage(self):
        self.assertEqual(self.v(reg([entry(title="todo")]))["status"], "INVALID")
        self.assertEqual(self.v(reg([entry(blocks_stage="nope")]))["status"],
                         "INVALID")

if __name__ == "__main__":
    unittest.main()
