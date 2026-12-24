#!/usr/bin/env python3
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import incident_check as ic
import junshi_incidents_check as jic
from test_incident_check import entry

NOW = "2026-12-24T21:00:00+08:00"

def reg(n, declared, incidents):
    r = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-incidents-{n}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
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
    r["registry_hash"] = ic.registry_digest(r)
    return r

def resolved(**kw):
    b = entry(status="contained",
              contained_at="2026-12-24T17:30:00+08:00")
    b.update(status="resolved",
             resolved_at="2026-12-24T18:00:00+08:00",
             resolved_by="deeprhys-chair",
             resolution="fixed and read back", evidence_hash="a" * 64)
    b.update(kw)
    return b

def hist(regs, **kw):
    p = {"set_id": "junshi-blind-v2", "registries": regs,
         "true_number": "0/31", "price": None}
    p.update(kw)
    return p

class T(unittest.TestCase):
    def v(self, p):
        return jic.validate(p, as_of=NOW)
    def test_none_hold(self):
        res = self.v(None)
        self.assertEqual(res["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(res["true_number"], "0/31")
        self.assertFalse(res["flips_true_number"])
    def test_forward_history_valid(self):
        regs = [reg(1, "2026-12-24T17:10:00+08:00", [entry()]),
                reg(2, "2026-12-24T17:40:00+08:00",
                    [entry(status="contained",
                           contained_at="2026-12-24T17:30:00+08:00")]),
                reg(3, "2026-12-24T18:10:00+08:00", [resolved()]),
                reg(4, "2026-12-24T18:20:00+08:00",
                    [resolved(status="closed")])]
        res = self.v(hist(regs))
        self.assertEqual(res["status"], "VALID_INCIDENTS_HISTORY")
        self.assertEqual((res["registries"], res["incidents_seen"],
                          res["open"]), (4, 1, 0))
    def test_latest_open_pending_old_open_ok(self):
        regs = [reg(1, "2026-12-24T17:10:00+08:00", [entry()]),
                reg(2, "2026-12-24T17:40:00+08:00",
                    [entry(status="triaged")])]
        res = self.v(hist(regs))
        self.assertEqual(res["status"], "PENDING_INCIDENTS_HISTORY")
        self.assertEqual(res["pending"], ["junshi-incident-1"])
    def test_disappeared_rejected(self):
        regs = [reg(1, "2026-12-24T17:10:00+08:00", [entry()]),
                reg(2, "2026-12-24T17:40:00+08:00", [])]
        res = self.v(hist(regs))
        self.assertEqual(res["status"], "INVALID")
        self.assertTrue(any("disappeared" in e for e in res["errors"]))
    def test_identity_immutable(self):
        for kw in ({"title": "another real title"},
                   {"severity": "low"}, {"owner": "sentinel"},
                   {"invalidates_run": True},
                   {"occurred_at": "2026-12-24T16:00:00+08:00"}):
            regs = [reg(1, "2026-12-24T17:10:00+08:00", [entry()]),
                    reg(2, "2026-12-24T17:40:00+08:00", [entry(**kw)])]
            self.assertEqual(self.v(hist(regs))["status"], "INVALID", kw)
    def test_escalation_never_downgraded(self):
        up = [reg(1, "2026-12-24T17:10:00+08:00", [entry()]),
              reg(2, "2026-12-24T17:40:00+08:00",
                  [entry(escalated_to="user-helmsman")])]
        self.assertEqual(self.v(hist(up))["status"],
                         "PENDING_INCIDENTS_HISTORY")
        down = [reg(1, "2026-12-24T17:10:00+08:00",
                    [entry(escalated_to="user-helmsman")]),
                reg(2, "2026-12-24T17:40:00+08:00", [entry()])]
        self.assertEqual(self.v(hist(down))["status"], "INVALID")
    def test_no_reopen_or_terminal_switch(self):
        regs = [reg(1, "2026-12-24T18:10:00+08:00", [resolved()]),
                reg(2, "2026-12-24T18:20:00+08:00", [entry()])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")
        low = entry(severity="low", status="dismissed",
                    dismissed_by="deeprhys-chair",
                    resolution="not a real incident")
        regs = [reg(1, "2026-12-24T17:10:00+08:00", [low]),
                reg(2, "2026-12-24T17:40:00+08:00",
                    [entry(severity="low")])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")
    def test_receipts_not_rewritten(self):
        regs = [reg(1, "2026-12-24T18:10:00+08:00", [resolved()]),
                reg(2, "2026-12-24T18:20:00+08:00",
                    [resolved(evidence_hash="b" * 64)])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")
        regs = [reg(1, "2026-12-24T17:40:00+08:00",
                    [entry(status="contained",
                           contained_at="2026-12-24T17:30:00+08:00")]),
                reg(2, "2026-12-24T18:10:00+08:00",
                    [resolved(contained_at="2026-12-24T17:35:00+08:00")])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")
    def test_registry_number_and_time_increase(self):
        regs = [reg(2, "2026-12-24T17:10:00+08:00", [entry()]),
                reg(2, "2026-12-24T17:40:00+08:00", [entry()])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")
        regs = [reg(1, "2026-12-24T17:40:00+08:00", [entry()]),
                reg(2, "2026-12-24T17:40:00+08:00", [entry()])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")
    def test_new_incident_may_join(self):
        regs = [reg(1, "2026-12-24T17:10:00+08:00", [entry()]),
                reg(2, "2026-12-24T18:10:00+08:00",
                    [resolved(),
                     entry(2, title="second dispatch bounced",
                           occurred_at="2026-12-24T17:50:00+08:00",
                           reported_at="2026-12-24T17:55:00+08:00")])]
        res = self.v(hist(regs))
        self.assertEqual(res["status"], "PENDING_INCIDENTS_HISTORY")
        self.assertEqual(res["incidents_seen"], 2)
    def test_invalid_single_registry_rejected(self):
        bad = reg(1, "2026-12-24T17:10:00+08:00",
                  [entry(category="seal_breach", severity="critical",
                         affected_stage="seal")])
        self.assertEqual(self.v(hist([bad]))["status"], "INVALID")
    def test_synthetic_price_cred_flip(self):
        regs = [reg(1, "2026-12-24T17:10:00+08:00", [entry()])]
        self.assertEqual(self.v(hist(regs, synthetic=True))["status"],
                         "INVALID")
        self.assertEqual(self.v(hist(regs, price=1))["status"], "INVALID")
        self.assertEqual(
            self.v(hist(regs, flips_true_number=True))["status"], "INVALID")
        p = hist(regs); p["api_key"] = "secret-value"
        res = self.v(p)
        self.assertEqual(res["status"], "INVALID")
        self.assertNotIn("secret-value", str(res))
    def test_empty_registries_rejected(self):
        self.assertEqual(self.v(hist([]))["status"], "INVALID")
    def test_future_declared_rejected(self):
        regs = [reg(1, "2026-12-24T22:10:00+08:00", [entry()])]
        self.assertEqual(self.v(hist(regs))["status"], "INVALID")

if __name__ == "__main__":
    unittest.main()
