import unittest
from datetime import datetime, timedelta, timezone
import backup_incidents_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)
SHA = "a" * 64

def incident(iid="inc-1", at="2026-12-23T10:00:00+08:00",
             status="resolved", severity="P2", category="sync_failed"):
    resolved = status == "resolved"
    return {"incident_id": iid, "category": category, "severity": severity,
            "detected_at": at, "detected_by": "sentinel",
            "owner": "helmsman" if category == "retention_risk"
                     else "liudi-seat",
            "affected_proof": "sync",
            "package_name": "brain-2026-12-23.json.gpg",
            "summary": "sync readback hash differed from package",
            "status": status,
            "resolved_at": "2026-12-23T12:00:00+08:00" if resolved else None,
            "resolution": "resynced and readback hash matched"
                          if status != "open" else None,
            "evidence_hash": SHA if resolved else None}

def doc(incidents=None):
    incidents = incidents if incidents is not None else [incident()]
    unresolved = [r for r in incidents if r["status"] != "resolved"]
    d = {"incidents_version": 1, "kind": m.KIND,
         "register_id": "incidents-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "sentinel",
         "synthetic": False, "incidents": incidents,
         "declared_incident_count": len(incidents),
         "declared_open_count":
             sum(1 for r in incidents if r["status"] == "open"),
         "declared_mitigated_count":
             sum(1 for r in incidents if r["status"] == "mitigated"),
         "declared_resolved_count":
             sum(1 for r in incidents if r["status"] == "resolved"),
         "declared_critical_open_count":
             sum(1 for r in unresolved if r["severity"] in ("P0", "P1")),
         "declared_oldest_unresolved_detected_at":
             unresolved[0]["detected_at"] if unresolved else None,
         "public_claim": not unresolved, "price": None}
    d["incidents_hash"] = m._canon_hash(
        {k: d[k] for k in ("register_id", "checked_at", "incidents")})
    return d

class T(unittest.TestCase):
    def v(self, d): return m.validate(d, now=NOW)
    def test_ok(self): self.assertTrue(self.v(doc())["ok"])
    def test_empty(self):
        self.assertIn("no_incidents_register", self.v({})["errors"])
        self.assertIn("no_incidents_register", self.v(doc([]))["errors"])
    def test_open_critical_overdue_named(self):
        r = incident(status="open", severity="P0",
                     at="2026-12-22T10:00:00+08:00")
        self.assertIn("incident_overdue:inc-1", self.v(doc([r]))["errors"])
    def test_open_recent_ok_but_no_public_claim(self):
        r = incident(status="open", severity="P2",
                     at="2026-12-24T10:00:00+08:00")
        d = doc([r]); self.assertTrue(self.v(d)["ok"])
        d["public_claim"] = True
        self.assertIn("public_claim_not_allowed", self.v(d)["errors"])
    def test_mitigated_needs_note_not_resolved_at(self):
        r = incident(status="mitigated", at="2026-12-24T10:00:00+08:00")
        r["resolution"] = None
        self.assertTrue(any("mitigated_without" in e
                            for e in self.v(doc([r]))["errors"]))
        r = incident(status="mitigated", at="2026-12-24T10:00:00+08:00")
        r["resolved_at"] = "2026-12-24T11:00:00+08:00"
        self.assertTrue(any("unresolved_with" in e
                            for e in self.v(doc([r]))["errors"]))
    def test_resolved_needs_evidence_and_resolution(self):
        r = incident(); r["evidence_hash"] = None; r["resolution"] = "tbd"
        errs = self.v(doc([r]))["errors"]
        self.assertTrue(any("without_evidence" in e for e in errs))
        self.assertTrue(any("without_resolution" in e for e in errs))
    def test_resolved_before_detected(self):
        r = incident(); r["resolved_at"] = "2026-12-23T09:00:00+08:00"
        self.assertTrue(any("before_detected" in e
                            for e in self.v(doc([r]))["errors"]))
    def test_counts_not_hidden(self):
        d = doc([incident(),
                 incident("inc-2", "2026-12-24T10:00:00+08:00",
                          "open", "P1")])
        d["declared_open_count"] = 0
        d["declared_critical_open_count"] = 0
        errs = self.v(d)["errors"]
        self.assertIn("declared_open_count_mismatch", errs)
        self.assertIn("declared_critical_open_count_mismatch", errs)
    def test_reserved_owner(self):
        r = incident(category="retention_risk"); r["owner"] = "liudi-seat"
        self.assertTrue(any("helmsman" in e for e in self.v(doc([r]))["errors"]))
        r = incident(); r["owner"] = "helmsman"
        self.assertTrue(any("pushed_to_helmsman" in e
                            for e in self.v(doc([r]))["errors"]))
    def test_duplicate_and_time_order(self):
        d = doc([incident(), incident()])
        errs = self.v(d)["errors"]
        self.assertTrue(any("duplicate" in e for e in errs))
        self.assertTrue(any("not_increasing" in e for e in errs))
    def test_bad_category_severity_summary(self):
        r = incident(); r["category"] = "oops"; r["severity"] = "P9"
        r["summary"] = "todo"
        errs = self.v(doc([r]))["errors"]
        self.assertTrue(any("category" in e for e in errs))
        self.assertTrue(any("severity" in e for e in errs))
        self.assertTrue(any("summary" in e for e in errs))
    def test_stale_register(self):
        d = doc(); d["checked_at"] = "2026-12-22T21:00:00+08:00"
        d["incidents_hash"] = m._canon_hash(
            {k: d[k] for k in ("register_id", "checked_at", "incidents")})
        self.assertIn("stale_incidents", self.v(d)["errors"])
    def test_credential_rejected_no_echo(self):
        d = doc(); d["incidents"][0]["passphrase"] = "hunter2"
        out = self.v(d)
        self.assertTrue(any("credential" in e for e in out["errors"]))
        self.assertNotIn("hunter2", str(out))
    def test_synthetic_price_hash(self):
        d = doc(); d["synthetic"] = True; d["price"] = 1
        d["incidents_hash"] = "0" * 64
        errs = self.v(d)["errors"]
        self.assertIn("synthetic_not_counted", errs)
        self.assertIn("price_must_be_null", errs)
        self.assertIn("incidents_hash_mismatch", errs)
    def test_never_flips(self):
        out = self.v(doc())
        self.assertFalse(out["flips_true_number"])
        self.assertFalse(out["restorable"])
        self.assertEqual(out["true_number"], "0/4")

if __name__ == "__main__":
    unittest.main()
