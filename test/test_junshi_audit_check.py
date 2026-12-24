#!/usr/bin/env python3
import hashlib, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import audit_check as ac
import backup_check as bk

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
TS = lambda d: (NOW - timedelta(days=d)).isoformat()
DOMAINS = ["roles", "seal", "questions", "scores", "judgement",
           "verdict", "review", "ledger"]
CLAIMS = lambda passed=False: {"blind_test_passed": passed, "lit": False,
                               "true_number_flipped": False,
                               "sellable": False}


def rows(**over):
    out = []
    for d in DOMAINS:
        r = {"domain": d, "presence": "present", "status": "pass",
             "evidence_hash": H(d), "checked_at": TS(2)}
        r.update(over.get(d, {}))
        out.append(r)
    return out


def counts(rs):
    c = {"total": len(rs), "present": 0, "missing": 0, "pass": 0,
         "fail": 0, "pending": 0}
    for r in rs:
        c[r["presence"]] += 1
        c[r["status"]] += 1
    return c


def make(rs=None, **over):
    rs = rows() if rs is None else rs
    d = {"set_id": "junshi-blind-v2",
         "audit_id": "junshi-blind-v2-audit-1",
         "period_start": TS(30), "period_end": TS(3),
         "auditor": "sentinel", "prepared_by": "liudi-seat",
         "audited_at": TS(1), "domains": rs,
         "domain_counts": counts(rs), "opinion": "unqualified",
         "material_weakness": False,
         "next_action": "schedule_next_audit",
         "next_audit_due": (NOW + timedelta(days=60)).isoformat(),
         "wording_level": "team_report", "claims": CLAIMS(True),
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False}
    d.update(over)
    if "domains" in over and "domain_counts" not in over:
        d["domain_counts"] = counts(d["domains"])
    d["audit_hash"] = bk.canon_hash(d, "audit_hash")
    return d


def check(d, **kw):
    return ac.check_audit(d, as_of=NOW, **kw)


class AuditCheckTest(unittest.TestCase):
    def test_clean_unqualified(self):
        r = check(make())
        self.assertEqual(r["status"], "valid_audit", r)
        self.assertEqual(r["derived_opinion"], "unqualified")

    def test_missing_domain_qualified_not_clean(self):
        rs = rows(review={"presence": "missing", "status": "pending",
                          "evidence_hash": None})
        r = check(make(rs, opinion="qualified",
                       next_action="collect_missing_evidence",
                       claims=CLAIMS()))
        self.assertEqual(r["status"], "valid_audit", r)
        r2 = check(make(rs))  # still claims unqualified
        self.assertEqual(r2["status"], "invalid")
        self.assertTrue(any("opinion_drift" in e for e in r2["errors"]))

    def test_missing_cannot_pass(self):
        rs = rows(seal={"presence": "missing", "evidence_hash": None})
        r = check(make(rs, opinion="qualified",
                       next_action="collect_missing_evidence",
                       claims=CLAIMS()))
        self.assertEqual(r["status"], "invalid")

    def test_fail_adverse_material(self):
        rs = rows(ledger={"status": "fail"})
        r = check(make(rs, opinion="adverse", material_weakness=True,
                       next_action="remediate_and_reaudit",
                       claims=CLAIMS()))
        self.assertEqual(r["status"], "valid_audit", r)
        self.assertTrue(r["material_weakness"])

    def test_nonmaterial_fail_not_material(self):
        rs = rows(scores={"status": "fail"})
        r = check(make(rs, opinion="adverse",
                       next_action="remediate_and_reaudit",
                       claims=CLAIMS()))
        self.assertEqual(r["status"], "valid_audit", r)
        self.assertFalse(r["material_weakness"])

    def test_material_weakness_drift_rejected(self):
        rs = rows(roles={"status": "fail"})
        r = check(make(rs, opinion="adverse",
                       next_action="remediate_and_reaudit",
                       claims=CLAIMS()))
        self.assertEqual(r["status"], "invalid")

    def test_domain_incomplete_rejected(self):
        rs = rows()[:-1]
        r = check(make(rs))
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("domains_incomplete" in e
                            for e in r["errors"]))

    def test_evidence_hash_reused_rejected(self):
        rs = rows(seal={"evidence_hash": H("roles")})
        self.assertEqual(check(make(rs))["status"], "invalid")

    def test_self_audit_and_pipeline_rejected(self):
        self.assertEqual(check(make(auditor="liudi-seat"))["status"],
                         "invalid")
        self.assertEqual(check(make(prepared_by="sentinel"))["status"],
                         "invalid")

    def test_counts_drift_rejected(self):
        d = make()
        d["domain_counts"] = dict(d["domain_counts"], **{"pass": 7})
        d["audit_hash"] = bk.canon_hash(d, "audit_hash")
        self.assertEqual(check(d)["status"], "invalid")

    def test_public_claim_needs_unqualified(self):
        rs = rows(review={"status": "pending"})
        r = check(make(rs, opinion="qualified",
                       next_action="collect_missing_evidence",
                       wording_level="public_claim", claims=CLAIMS()))
        self.assertEqual(r["status"], "invalid")

    def test_overclaim_rejected(self):
        c = CLAIMS(True)
        c["lit"] = True
        self.assertEqual(check(make(claims=c))["status"], "invalid")

    def test_stale_and_overdue_pending(self):
        d = make(audited_at=TS(100), period_end=TS(101),
                 period_start=TS(130),
                 domains=rows(**{x: {"checked_at": TS(102)}
                                 for x in DOMAINS}),
                 next_audit_due=TS(10))
        r = check(d)
        self.assertEqual(r["status"], "pending", r)
        self.assertIn("audit_stale", r["pending"])
        self.assertIn("audit_overdue", r["pending"])

    def test_checked_outside_period_rejected(self):
        rs = rows(verdict={"checked_at": TS(40)})
        self.assertEqual(check(make(rs))["status"], "invalid")

    def test_credential_and_synthetic_rejected(self):
        d = make()
        d["api_key"] = "x"
        self.assertEqual(check(d)["status"], "invalid")
        self.assertEqual(check(make(synthetic=True))["status"],
                         "invalid")
        self.assertEqual(check(make(price=1))["status"], "invalid")

    def test_hash_tamper_rejected(self):
        d = make()
        d["opinion"] = "qualified"
        self.assertEqual(check(d)["status"], "invalid")

    def test_review_cross_check_drift(self):
        fake = {"review_hash": H("other")}
        r = check(make(), review=fake)
        self.assertEqual(r["status"], "invalid")
        self.assertTrue(any("review_evidence_drift" in e
                            for e in r["errors"]))

    def test_main_hold_not_recorded(self):
        self.assertEqual(ac.main(["/nonexistent/AUDIT.json"]), 1)


if __name__ == "__main__":
    unittest.main()
