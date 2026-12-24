import copy, hashlib, unittest
from datetime import datetime, timedelta, timezone

import audit_check as ac

CST = timezone(timedelta(hours=8))
AS_OF = datetime(2026, 12, 24, 20, 0, tzinfo=CST)


def sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_events(specs):
    events, prev = [], ac.GENESIS
    for i, (minute, actor, action, outcome) in enumerate(specs):
        ev = {"seq": i + 1,
              "at": f"2026-12-24T05:{30 + minute:02d}:00+08:00",
              "actor": actor, "action": action, "outcome": outcome,
              "subject": "brain-2026-12-24.json.gpg",
              "evidence_sha256": sha(f"evidence-{i}"),
              "approval_ref": None, "prev_event_hash": prev}
        ev["event_hash"] = ac.event_digest(ev)
        prev = ev["event_hash"]
        events.append(ev)
    return events


CLEAN_SPECS = [(0, "system-scheduler", "schedule_fired", "ok"),
               (1, "backup-handler", "package_created", "ok"),
               (2, "backup-handler", "manifest_written", "ok"),
               (3, "gateway", "sync_started", "ok"),
               (4, "gateway", "sync_readback", "ok")]


def make_receipt(specs=CLEAN_SPECS, **over):
    events = make_events(specs)
    failures = sum(1 for s in specs if s[3] == "failed")
    milestones = {s[2] for s in specs}
    clean = failures == 0 and all(m in milestones for m in ac.MILESTONES)
    r = {"audit_version": 1, "kind": "backup-audit-trail",
         "audit_id": "backup-audit-2026-12-24-ab12",
         "status": "clean" if clean else "findings",
         "period_start": "2026-12-24T00:00:00+08:00",
         "period_end": "2026-12-24T12:00:00+08:00",
         "auditor": "sentinel", "synthetic": False, "events": events,
         "declared_event_count": len(events),
         "declared_failure_count": failures,
         "declared_head_hash": events[-1]["event_hash"] if events else None,
         "plaintext_present": False, "source_retained": True}
    r.update(over)
    return r


class AuditCheckTest(unittest.TestCase):
    def test_clean_audit_passes(self):
        r = ac.check(make_receipt(), as_of=AS_OF)
        self.assertTrue(r["ok"], r["issues"])
        self.assertEqual(r["verdict"], "audit_clean")
        self.assertEqual(r["true"], "0/4")
        self.assertIsNone(r["price"])
        self.assertFalse(r["flips_true_number"])

    def test_empty_no_evidence(self):
        r = ac.check(None, as_of=AS_OF)
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "incomplete")

    def test_tampered_event_breaks_hash(self):
        r = make_receipt()
        r["events"][1]["outcome"] = "skipped"
        out = ac.check(r, as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertTrue(any("复算不一致" in i for i in out["issues"]))

    def test_deleted_event_breaks_chain_and_seq(self):
        r = make_receipt()
        del r["events"][2]
        r["declared_event_count"] = len(r["events"])
        out = ac.check(r, as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertTrue(any("seq" in i or "断链" in i
                            for i in out["issues"]))

    def test_failure_means_findings_not_clean(self):
        specs = CLEAN_SPECS[:-1] + [(4, "gateway", "sync_readback",
                                     "failed")]
        out = ac.check(make_receipt(specs), as_of=AS_OF)
        self.assertFalse(out["ok"])
        self.assertEqual(out["verdict"], "audit_findings")
        self.assertEqual(out["failure_count"], 1)

    def test_claiming_clean_with_failure_invalid(self):
        specs = CLEAN_SPECS[:-1] + [(4, "gateway", "sync_readback",
                                     "failed")]
        out = ac.check(make_receipt(specs, status="clean"), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")

    def test_missing_milestone_findings(self):
        out = ac.check(make_receipt(CLEAN_SPECS[:3]), as_of=AS_OF)
        self.assertEqual(out["verdict"], "audit_findings")
        self.assertIn("sync_readback", out["missing_milestones"])
        out2 = ac.check(make_receipt(CLEAN_SPECS[:3]), as_of=AS_OF,
                        require_milestones=False)
        # status 派生随 require 变化：声明 findings 对不上 clean
        self.assertEqual(out2["verdict"], "invalid")

    def test_unauthorized_delete_rejected(self):
        specs = CLEAN_SPECS + [(5, "backup-handler", "delete_executed",
                                "ok")]
        out = ac.check(make_receipt(specs), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        self.assertTrue(any("未授权" in i for i in out["issues"]))

    def test_approved_chair_delete_allowed(self):
        specs = CLEAN_SPECS + [(5, "deeprhys-chair", "delete_executed",
                                "ok")]
        r = make_receipt(specs)
        ev = r["events"][-1]
        ev["approval_ref"] = "approval-keep2-20261224"
        ev["event_hash"] = ac.event_digest(ev)
        r["declared_head_hash"] = ev["event_hash"]
        out = ac.check(r, as_of=AS_OF)
        self.assertTrue(out["ok"], out["issues"])

    def test_self_audit_rejected(self):
        out = ac.check(make_receipt(auditor="gateway"), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        self.assertTrue(any("自审" in i for i in out["issues"]))

    def test_declared_counts_and_head_reconcile(self):
        out = ac.check(make_receipt(declared_event_count=99), as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        out = ac.check(make_receipt(declared_head_hash=sha("x")),
                       as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        self.assertTrue(any("链头" in i for i in out["issues"]))

    def test_synthetic_never_counted(self):
        out = ac.check(make_receipt(synthetic=True), as_of=AS_OF)
        self.assertEqual(out["verdict"], "synthetic_not_counted")
        self.assertFalse(out["ok"])

    def test_credential_field_rejected_without_echo(self):
        r = make_receipt()
        r["events"][0]["api_key"] = "should-not-echo"
        out = ac.check(r, as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-echo", str(out["issues"]))

    def test_event_outside_period_and_time_regression(self):
        r = make_receipt(period_end="2026-12-24T05:32:00+08:00",
                         audit_id="backup-audit-2026-12-24-ab12")
        out = ac.check(r, as_of=AS_OF)
        self.assertEqual(out["verdict"], "invalid")
        self.assertTrue(any("周期外" in i for i in out["issues"]))

    def test_plaintext_or_source_not_retained_invalid(self):
        self.assertEqual(ac.check(make_receipt(plaintext_present=True),
                                  as_of=AS_OF)["verdict"], "invalid")
        self.assertEqual(ac.check(make_receipt(source_retained=False),
                                  as_of=AS_OF)["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
