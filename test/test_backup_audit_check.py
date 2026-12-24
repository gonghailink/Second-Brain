import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import audit_check as ac
import backup_audit_check as bac

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def finding(**over):
    f = {"finding_id": "finding-001", "category": "failure_unhandled",
         "severity": "major", "status": "closed",
         "evidence_sha256": sha("evidence-1"), "owner": "backup-handler",
         "due_at": "2026-12-26T12:00:00+08:00",
         "resolution_sha256": sha("resolution-1")}
    f.update(over)
    return f


def make(findings=(), **over):
    findings = list(findings)
    open_f = [f for f in findings if f["status"] == "open"]
    derived = ("clean" if not findings else
               "findings_open" if open_f else "findings_closed")
    r = {"report_version": 1, "kind": "backup-audit-report",
         "report_id": "backup-audit-report-2026-12-24-ab12",
         "trail_id": "backup-audit-2026-12-24-ab12",
         "trail_head_hash": sha("head"), "auditor": "sentinel",
         "audited_at": "2026-12-24T13:00:00+08:00",
         "period_start": "2026-12-24T00:00:00+08:00",
         "period_end": "2026-12-24T12:00:00+08:00",
         "conclusion": derived, "findings": findings,
         "declared_finding_count": len(findings),
         "declared_open_count": len(open_f),
         "declared_open_blocker_count":
             sum(1 for f in open_f if f["severity"] == "blocker"),
         "claim_clean": derived == "clean", "synthetic": False,
         "price": None}
    r.update(over)
    r["report_hash"] = bac.report_digest(r)
    return r


def make_trail(clean=True):
    specs = [(0, "system-scheduler", "schedule_fired", "ok"),
             (1, "backup-handler", "package_created", "ok"),
             (2, "backup-handler", "manifest_written", "ok"),
             (3, "gateway", "sync_started", "ok"),
             (4, "gateway", "sync_readback", "ok" if clean else "failed")]
    events, prev = [], ac.GENESIS
    for i, (minute, actor, action, outcome) in enumerate(specs):
        ev = {"seq": i + 1, "at": f"2026-12-24T05:{30+minute:02d}:00+08:00",
              "actor": actor, "action": action, "outcome": outcome,
              "subject": "brain-2026-12-24.json.gpg",
              "evidence_sha256": sha(f"ev-{i}"), "approval_ref": None,
              "prev_event_hash": prev}
        ev["event_hash"] = ac.event_digest(ev)
        prev = ev["event_hash"]
        events.append(ev)
    return {"audit_version": 1, "kind": "backup-audit-trail",
            "audit_id": "backup-audit-2026-12-24-ab12",
            "status": "clean" if clean else "findings",
            "period_start": "2026-12-24T00:00:00+08:00",
            "period_end": "2026-12-24T12:00:00+08:00",
            "auditor": "sentinel", "synthetic": False, "events": events,
            "declared_event_count": len(events),
            "declared_failure_count": 0 if clean else 1,
            "declared_head_hash": events[-1]["event_hash"],
            "plaintext_present": False, "source_retained": True}


class BackupAuditCheckTest(unittest.TestCase):
    def test_clean_passes(self):
        out = bac.check(make(), as_of=AS_OF)
        self.assertTrue(out["ok"], out["issues"])
        self.assertEqual(out["verdict"], "audit_clean")
        self.assertEqual(out["true"], "0/4")
        self.assertFalse(out["restorable"])

    def test_empty_no_audit(self):
        out = bac.check(None, as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "no_audit")

    def test_closed_findings_pass_not_clean(self):
        out = bac.check(make([finding()]), as_of=AS_OF)
        self.assertTrue(out["ok"], out["issues"])
        self.assertEqual(out["verdict"], "audit_findings_closed")

    def test_open_finding_not_ok(self):
        f = finding(status="open", resolution_sha256=None)
        out = bac.check(make([f]), as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "audit_findings_open")

    def test_findings_claim_clean_rejected(self):
        out = bac.check(make([finding()], claim_clean=True), as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertTrue(any("claim_clean" in i for i in out["issues"]))

    def test_conclusion_mismatch_rejected(self):
        out = bac.check(make([finding()], conclusion="clean"), as_of=AS_OF)
        self.assertFalse(out["ok"])

    def test_blocker_accepted_risk_rejected(self):
        f = finding(severity="blocker", status="accepted_risk")
        self.assertFalse(bac.check(make([f]), as_of=AS_OF)["ok"])

    def test_minor_accepted_risk_ok(self):
        f = finding(severity="minor", status="accepted_risk")
        self.assertTrue(bac.check(make([f]), as_of=AS_OF)["ok"])

    def test_open_with_resolution_rejected(self):
        f = finding(status="open")
        self.assertFalse(bac.check(make([f]), as_of=AS_OF)["ok"])

    def test_closed_without_resolution_rejected(self):
        f = finding(resolution_sha256=None)
        self.assertFalse(bac.check(make([f]), as_of=AS_OF)["ok"])

    def test_auditor_self_close_rejected(self):
        f = finding(owner="sentinel")
        self.assertFalse(bac.check(make([f]), as_of=AS_OF)["ok"])

    def test_duplicate_evidence_rejected(self):
        f2 = finding(finding_id="finding-002",
                     resolution_sha256=sha("resolution-2"))
        self.assertFalse(bac.check(make([finding(), f2]), as_of=AS_OF)["ok"])

    def test_declared_counts_drift_rejected(self):
        out = bac.check(make([finding()], declared_open_count=1), as_of=AS_OF)
        self.assertFalse(out["ok"])

    def test_tampered_report_hash_rejected(self):
        r = make()
        r["auditor"] = "liudi-seat"
        self.assertFalse(bac.check(r, as_of=AS_OF)["ok"])

    def test_synthetic_and_price_rejected(self):
        self.assertFalse(bac.check(make(synthetic=True), as_of=AS_OF)["ok"])
        self.assertFalse(bac.check(make(price=10), as_of=AS_OF)["ok"])

    def test_credential_field_rejected_no_echo(self):
        r = make()
        r["api_key"] = "should-not-echo"
        out = bac.check(r, as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertNotIn("should-not-echo", " ".join(out["issues"]))

    def test_stale_audit(self):
        later = AS_OF + timedelta(days=31)
        out = bac.check(make(), as_of=later)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "stale_audit")

    def test_trail_cross_clean(self):
        trail = make_trail(clean=True)
        r = make(trail_head_hash=trail["declared_head_hash"])
        out = bac.check(r, trail=trail, as_of=AS_OF)
        self.assertTrue(out["ok"], out["issues"])

    def test_trail_findings_report_clean_rejected(self):
        trail = make_trail(clean=False)
        r = make(trail_head_hash=trail["declared_head_hash"])
        out = bac.check(r, trail=trail, as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertTrue(any("不得 clean" in i for i in out["issues"]))

    def test_trail_head_drift_rejected(self):
        trail = make_trail(clean=True)
        out = bac.check(make(), trail=trail, as_of=AS_OF)
        self.assertFalse(out["ok"])


if __name__ == "__main__":
    unittest.main()
