#!/usr/bin/env python3
import hashlib, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import review_check as rc
import backup_check as bk

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
TS = lambda d: (NOW - timedelta(days=d)).isoformat()
SCOPE = ["counts_derivation", "role_isolation", "hash_chain",
         "wording_level", "evidence_hashes"]
CLAIMS = lambda passed=False: {"blind_test_passed": passed, "lit": False,
                               "true_number_flipped": False,
                               "sellable": False}
F = lambda sev="minor", st="resolved", name="f1", cat="hash_chain": {
    "severity": sev, "category": cat, "finding_hash": H(name),
    "status": st,
    "resolution_hash": None if st == "open" else H(name + "-fix")}


def counts(findings):
    c = {"total": len(findings), "open_blocker": 0, "open_major": 0,
         "open_minor": 0, "open_note": 0, "resolved": 0,
         "accepted_risk": 0}
    for f in findings:
        if f["status"] == "open":
            c["open_" + f["severity"]] += 1
        else:
            c[f["status"]] += 1
    return c


def make(findings=None, **over):
    findings = [F()] if findings is None else findings
    d = {"set_id": "junshi-blind-v2",
         "review_id": "junshi-blind-v2-review-1",
         "subject_type": "verdict",
         "subject_id": "junshi-blind-v2-verdict-1",
         "subject_hash": H("verdict"), "subject_verdict": "过",
         "adjudicated_by": "deeprhys-chair", "reviewer": "sentinel",
         "requested_at": TS(2), "reviewed_at": TS(1),
         "scope": list(SCOPE), "findings": findings,
         "finding_counts": counts(findings), "status": "completed",
         "outcome": "approved", "next_action": "open_appeal_window",
         "wording_level": "team_report", "claims": CLAIMS(True),
         "true_number": "0/31", "price": None, "synthetic": False,
         "flips_true_number": False}
    d.update(over)
    if "findings" in over and "finding_counts" not in over:
        d["finding_counts"] = counts(d["findings"])
    d["review_hash"] = bk.canon_hash(d, "review_hash")
    return d


def check(d, **kw):
    return rc.check_review(d, as_of=NOW, **kw)


class ReviewCheckTest(unittest.TestCase):
    def test_valid_approved(self):
        r = check(make())
        self.assertEqual(r["status"], "valid_review", r)
        self.assertEqual((r["true_number"], r["lit_cells"]), ("0/31", 0))

    def test_reviewer_independent(self):
        for bad in ("junshi-pipeline", "deeprhys-chair"):
            self.assertIn("reviewer_not_independent",
                          check(make(reviewer=bad))["errors"])
        d = make(adjudicated_by="sentinel")
        self.assertIn("self_review", check(d)["errors"])

    def test_scope_full_coverage(self):
        d = make(scope=SCOPE[:4])
        self.assertTrue(any(e.startswith("scope_incomplete")
                            for e in check(d)["errors"]))
        d = make(scope=SCOPE + ["hash_chain"])
        self.assertIn("scope_repeated", check(d)["errors"])

    def test_open_severe_blocks_approval(self):
        for sev in ("blocker", "major"):
            d = make(findings=[F(sev, "open")])
            self.assertIn("approved_with_open_severe_findings",
                          check(d)["errors"])
        d = make(findings=[F("blocker", "open")],
                 outcome="changes_requested",
                 next_action="revise_and_rereview", claims=CLAIMS())
        self.assertEqual(check(d)["status"], "valid_review")

    def test_approved_no_open_findings(self):
        d = make(findings=[F("note", "open")])
        self.assertIn("approved_with_open_findings", check(d)["errors"])
        d = make(findings=[F("note", "open")],
                 outcome="approved_with_notes")
        self.assertEqual(check(d)["status"], "valid_review")

    def test_approved_with_notes_needs_notes(self):
        d = make(outcome="approved_with_notes")
        self.assertIn("approved_with_notes_without_notes",
                      check(d)["errors"])

    def test_changes_requested_needs_open_severe(self):
        d = make(outcome="changes_requested",
                 next_action="revise_and_rereview", claims=CLAIMS())
        self.assertIn("changes_requested_without_open_severe",
                      check(d)["errors"])

    def test_finding_discipline(self):
        d = make(findings=[F("major", "accepted_risk")])
        self.assertIn("finding_0_accepted_risk_too_severe",
                      check(d)["errors"])
        f = F(); f["resolution_hash"] = f["finding_hash"]
        self.assertIn("finding_0_resolution_same_as_finding",
                      check(make(findings=[f]))["errors"])
        d = make(findings=[F(name="x"), F(name="x", cat="wording_level")])
        self.assertIn("finding_hash_reused", check(d)["errors"])
        f = F(); f["finding_hash"] = H("verdict")
        self.assertIn("finding_hash_same_as_subject",
                      check(make(findings=[f]))["errors"])

    def test_counts_drift_rejected(self):
        d = make(); d["finding_counts"]["resolved"] = 9
        d["review_hash"] = bk.canon_hash(d, "review_hash")
        self.assertIn("finding_counts_drift", check(d)["errors"])

    def test_next_action_coupling(self):
        d = make(next_action="revise_and_rereview")
        self.assertIn("next_action_mismatch", check(d)["errors"])
        d = make(outcome="rejected", next_action="void_review",
                 claims=CLAIMS())
        self.assertEqual(check(d)["status"], "valid_review")

    def test_in_progress_pending_and_stale(self):
        d = make(status="in_progress", outcome=None, reviewed_at=None,
                 next_action="complete_review", claims=CLAIMS())
        r = check(d)
        self.assertEqual(r["status"], "pending", r)
        self.assertIn("review_in_progress", r["pending"])
        d = make(status="in_progress", outcome=None, reviewed_at=None,
                 next_action="complete_review", claims=CLAIMS(),
                 requested_at=TS(20))
        self.assertIn("review_stale_in_progress", check(d)["pending"])

    def test_stale_completed_review_pending(self):
        d = make(requested_at=TS(40), reviewed_at=TS(39))
        self.assertIn("review_stale", check(d)["pending"])

    def test_timing_order(self):
        d = make(requested_at=TS(0), reviewed_at=TS(1))
        self.assertIn("reviewed_before_requested", check(d)["errors"])

    def test_public_claim_and_overclaims(self):
        d = make(outcome="rejected", next_action="void_review",
                 wording_level="public_claim", claims=CLAIMS())
        self.assertIn("public_claim_without_approval",
                      check(d)["errors"])
        for k in ("lit", "true_number_flipped", "sellable"):
            claims = CLAIMS(); claims[k] = True
            self.assertIn(f"overclaim:{k}",
                          check(make(claims=claims))["errors"])
        d = make(subject_verdict="待补")
        self.assertIn("blind_test_passed_claim_without_approved_pass",
                      check(d)["errors"])

    def test_synthetic_price_flips_hash_cred(self):
        self.assertIn("synthetic_not_counted",
                      check(make(synthetic=True))["errors"])
        self.assertIn("price_not_null", check(make(price=10))["errors"])
        self.assertIn("flips_claimed",
                      check(make(flips_true_number=True))["errors"])
        d = make(); d["outcome"] = "rejected"
        self.assertIn("review_hash_mismatch", check(d)["errors"])
        d = make(); d["api_key"] = "x"
        d["review_hash"] = bk.canon_hash(d, "review_hash")
        self.assertTrue(any(e.startswith("credential_or_content_fields")
                            for e in check(d)["errors"]))

    def test_verdict_cross_check_drift(self):
        verdict = {"verdict_id": "junshi-blind-v2-verdict-9",
                   "verdict_hash": H("other"), "verdict": "不过",
                   "reviewed_by": "liudi-seat", "reviewed_at": TS(3),
                   "adjudicated_by": "deeprhys-chair"}
        errs = check(make(), verdict=verdict)["errors"]
        for e in ("subject_id_drift", "subject_hash_drift",
                  "subject_verdict_drift", "reviewer_drift",
                  "reviewed_at_drift"):
            self.assertIn(e, errs)


if __name__ == "__main__":
    unittest.main()
