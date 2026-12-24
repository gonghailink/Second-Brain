#!/usr/bin/env python3
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import incident_check as ic

NOW = "2026-12-24T20:00:00+08:00"

def entry(n=1, **kw):
    b = {"incident_id": f"junshi-incident-{n}",
         "title": "dispatch letter bounced once",
         "category": "dispatch", "affected_stage": "dispatch",
         "severity": "medium", "status": "reported",
         "occurred_at": "2026-12-24T17:00:00+08:00",
         "reported_at": "2026-12-24T17:05:00+08:00",
         "reported_by": "sentinel", "owner": "deeprhys-chair",
         "escalated_to": None, "contained_at": None,
         "resolved_at": None, "resolved_by": None,
         "root_cause": None, "corrective_action": None,
         "resolution": None, "evidence_hash": None,
         "invalidates_run": False, "linked_blocker_id": None}
    b.update(kw)
    return b

def reg(incidents=None, **kw):
    incidents = [entry()] if incidents is None else incidents
    r = {"set_id": "junshi-blind-v2",
         "registry_id": "junshi-blind-v2-incidents-1",
         "declared_at": NOW, "declared_by": "deeprhys-chair",
         "incidents": incidents,
         "declared_open": sum(b["status"] in ic.OPEN_STATUSES
                              for b in incidents),
         "declared_resolved": sum(
             b["status"] in ("resolved", "closed") for b in incidents),
         "declared_critical_open": sum(
             b["status"] in ic.OPEN_STATUSES
             and b["severity"] == "critical" for b in incidents),
         "declared_invalidating_open": sum(
             b["status"] in ic.OPEN_STATUSES
             and b["invalidates_run"] is True for b in incidents),
         "true_number": "0/31", "price": None}
    r.update(kw)
    r["registry_hash"] = ic.registry_digest(r)
    return r

class T(unittest.TestCase):
    def v(self, r, **kw):
        return ic.validate(r, as_of=NOW, **kw)
    def test_valid_open(self):
        res = self.v(reg())
        self.assertEqual(res["status"], "VALID_INCIDENTS")
        self.assertEqual(res["open"], 1)
        self.assertFalse(res["flips_true_number"])
    def test_none_and_empty_hold(self):
        self.assertEqual(self.v(None)["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(self.v(None)["true_number"], "0/31")
        self.assertEqual(self.v(reg([]))["status"], "HOLD_EMPTY")
    def test_seal_breach_must_escalate_and_invalidate(self):
        b = entry(category="seal_breach", severity="critical",
                  affected_stage="seal")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b.update(escalated_to="user-helmsman", invalidates_run=True)
        res = self.v(reg([b]))
        self.assertEqual(res["status"], "VALID_INCIDENTS")
        self.assertEqual((res["critical_open"],
                          res["invalidating_open"]), (1, 1))
    def test_serious_resolved_needs_cause_action_evidence(self):
        b = entry(severity="high", status="resolved",
                  resolved_at="2026-12-24T18:00:00+08:00",
                  resolved_by="deeprhys-chair",
                  resolution="fixed and read back",
                  evidence_hash="a" * 64)
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b.update(root_cause="stale route table",
                 corrective_action="route pinned and retested")
        self.assertEqual(self.v(reg([b]))["status"], "VALID_INCIDENTS")
    def test_reporter_cannot_close_own_serious(self):
        b = entry(severity="critical", category="dispatch",
                  status="resolved",
                  resolved_at="2026-12-24T18:00:00+08:00",
                  resolved_by="sentinel", resolution="done",
                  evidence_hash="b" * 64, root_cause="x cause",
                  corrective_action="y action")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
    def test_serious_never_dismissed(self):
        b = entry(severity="high", status="dismissed",
                  dismissed_by="deeprhys-chair", resolution="not real")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b["severity"] = "low"
        self.assertEqual(self.v(reg([b]))["status"], "VALID_INCIDENTS")
    def test_timeline_monotonic(self):
        b = entry(reported_at="2026-12-24T16:00:00+08:00")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b = entry(status="contained",
                  contained_at="2026-12-24T17:01:00+08:00")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b["contained_at"] = "2026-12-24T17:30:00+08:00"
        self.assertEqual(self.v(reg([b]))["status"], "VALID_INCIDENTS")
    def test_open_carries_no_resolution(self):
        b = entry(resolution="already fixed")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
    def test_counts_and_hash_drift(self):
        r = reg(); r["declared_open"] = 0
        r["registry_hash"] = ic.registry_digest(r)
        self.assertEqual(self.v(r)["status"], "INVALID")
        r = reg(); r["incidents"][0]["title"] = "changed"
        self.assertEqual(self.v(r)["status"], "INVALID")
    def test_duplicate_id_title(self):
        self.assertEqual(self.v(reg([entry(), entry()]))["status"],
                         "INVALID")
    def test_stale_open_named(self):
        b = entry(occurred_at="2026-12-01T17:00:00+08:00",
                  reported_at="2026-12-01T17:05:00+08:00")
        res = self.v(reg([b]))
        self.assertEqual(res["status"], "VALID_INCIDENTS")
        self.assertEqual(res["stale_open"], ["junshi-incident-1"])
    def test_blocker_cross_check(self):
        b = entry(linked_blocker_id="junshi-blocker-3")
        blk = {"blockers": [{"blocker_id": "junshi-blocker-3"}]}
        self.assertEqual(self.v(reg([b]), blockers=blk)["status"],
                         "VALID_INCIDENTS")
        blk = {"blockers": [{"blocker_id": "junshi-blocker-9"}]}
        self.assertEqual(self.v(reg([b]), blockers=blk)["status"],
                         "INVALID")
    def test_synthetic_price_cred(self):
        self.assertEqual(self.v(reg(synthetic=True))["status"], "INVALID")
        self.assertEqual(self.v(reg(price=1))["status"], "INVALID")
        r = reg(); r["api_key"] = "x"
        r["registry_hash"] = ic.registry_digest(r)
        res = self.v(r)
        self.assertEqual(res["status"], "INVALID")
        self.assertNotIn('"x"', str(res))
    def test_placeholder_stage_seat(self):
        self.assertEqual(self.v(reg([entry(title="todo")]))["status"],
                         "INVALID")
        self.assertEqual(
            self.v(reg([entry(affected_stage="nope")]))["status"],
            "INVALID")
        self.assertEqual(
            self.v(reg([entry(owner="nobody")]))["status"], "INVALID")
    def test_critical_closed_needs_containment(self):
        b = entry(severity="critical", status="closed",
                  resolved_at="2026-12-24T18:00:00+08:00",
                  resolved_by="deeprhys-chair", resolution="done",
                  evidence_hash="c" * 64, root_cause="x cause",
                  corrective_action="y action")
        self.assertEqual(self.v(reg([b]))["status"], "INVALID")
        b["contained_at"] = "2026-12-24T17:30:00+08:00"
        self.assertEqual(self.v(reg([b]))["status"], "VALID_INCIDENTS")

if __name__ == "__main__":
    unittest.main()
