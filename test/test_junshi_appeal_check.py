#!/usr/bin/env python3
import hashlib, sys, unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import appeal_check as ac
import backup_check as bk

NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)
H = lambda s: hashlib.sha256(s.encode()).hexdigest()
TS = lambda d: (NOW - timedelta(days=d)).isoformat()
CLAIMS = lambda passed=False: {"blind_test_passed": passed, "lit": False,
                               "true_number_flipped": False,
                               "sellable": False}


def make(**over):
    d = {"set_id": "junshi-blind-v2",
         "appeal_id": "junshi-blind-v2-appeal-1",
         "verdict_id": "junshi-blind-v2-verdict-1",
         "verdict_hash": H("verdict"), "filed_by": "liudi-seat",
         "filed_at": TS(2), "appeal_until": TS(1),
         "grounds": ["scoring_error"], "grounds_hash": H("grounds"),
         "new_evidence_hashes": [], "requested_outcome": "rerun",
         "status": "dismissed", "decided_by": "deeprhys-chair",
         "decided_at": TS(0), "decision_reason_hash": H("decision"),
         "resulting_verdict_id": None, "wording_level": "team_report",
         "claims": CLAIMS(), "true_number": "0/31", "price": None,
         "synthetic": False, "flips_true_number": False}
    d.update(over)
    d["appeal_hash"] = bk.canon_hash(d, "appeal_hash")
    return d


def check(d, **kw):
    return ac.check_appeal(d, as_of=NOW, **kw)


class AppealCheckTest(unittest.TestCase):
    def test_valid_dismissed(self):
        r = check(make())
        self.assertEqual(r["status"], "valid_appeal", r)
        self.assertEqual((r["true_number"], r["lit_cells"]), ("0/31", 0))

    def test_filed_after_window_rejected(self):
        d = make(filed_at=TS(0), appeal_until=TS(1))
        self.assertIn("filed_after_appeal_window_closes", check(d)["errors"])

    def test_pipeline_and_chair_cannot_file(self):
        for bad in ("junshi-pipeline", "deeprhys-chair"):
            self.assertIn("filed_by_not_appellant",
                          check(make(filed_by=bad))["errors"])

    def test_grounds_required_known(self):
        self.assertIn("grounds_bad_or_empty",
                      check(make(grounds=[]))["errors"])
        self.assertIn("grounds_bad_or_empty",
                      check(make(grounds=["unhappy"]))["errors"])
        self.assertIn("grounds_repeated",
                      check(make(grounds=["scoring_error",
                                         "scoring_error"]))["errors"])

    def test_new_evidence_ground_needs_evidence(self):
        d = make(grounds=["new_evidence"])
        self.assertIn("new_evidence_ground_without_evidence",
                      check(d)["errors"])
        d = make(grounds=["new_evidence"],
                 new_evidence_hashes=[H("fresh")])
        self.assertEqual(check(d)["status"], "valid_appeal")

    def test_evidence_hash_reuse_rejected(self):
        d = make(grounds=["new_evidence"],
                 new_evidence_hashes=[H("grounds")])
        self.assertIn("grounds_hash_reused_as_evidence", check(d)["errors"])
        d = make(new_evidence_hashes=[H("x"), H("x")])
        self.assertIn("new_evidence_hash_reused", check(d)["errors"])

    def test_overturn_needs_new_verdict(self):
        d = make(status="overturned")
        self.assertIn("overturned_without_resulting_verdict",
                      check(d)["errors"])
        d = make(status="overturned",
                 resulting_verdict_id="junshi-blind-v2-verdict-1")
        self.assertIn("overturned_same_verdict_id", check(d)["errors"])
        d = make(status="overturned",
                 resulting_verdict_id="junshi-blind-v2-verdict-2")
        self.assertEqual(check(d)["status"], "valid_appeal")

    def test_upheld_cannot_swap_verdict(self):
        d = make(status="upheld",
                 resulting_verdict_id="junshi-blind-v2-verdict-2")
        self.assertIn("resulting_verdict_without_overturn",
                      check(d)["errors"])

    def test_decision_fields_required(self):
        d = make(decided_by="liudi-seat")
        self.assertIn("decided_by_not_chair", check(d)["errors"])
        d = make(decided_at=TS(3))
        self.assertIn("decided_before_filed", check(d)["errors"])
        d = make(decision_reason_hash=H("grounds"))
        self.assertIn("decision_reason_same_as_grounds", check(d)["errors"])

    def test_undecided_pending_and_stale(self):
        d = make(status="under_review", decided_by=None, decided_at=None,
                 decision_reason_hash=None)
        r = check(d)
        self.assertEqual(r["status"], "pending", r)
        self.assertIn("appeal_undecided", r["pending"])
        d = make(status="filed", decided_by=None, decided_at=None,
                 decision_reason_hash=None, filed_at=TS(20),
                 appeal_until=TS(19))
        self.assertIn("appeal_stale_undecided", check(d)["pending"])

    def test_public_claim_before_decision(self):
        d = make(status="filed", decided_by=None, decided_at=None,
                 decision_reason_hash=None, wording_level="public_claim")
        self.assertIn("public_claim_before_decision", check(d)["errors"])

    def test_overclaims_rejected(self):
        for k in ("lit", "true_number_flipped", "sellable"):
            claims = CLAIMS(); claims[k] = True
            self.assertIn(f"overclaim:{k}",
                          check(make(claims=claims))["errors"])
        d = make(claims=CLAIMS(True))
        self.assertIn("blind_test_passed_claim_without_overturn",
                      check(d)["errors"])

    def test_synthetic_price_flips_rejected(self):
        self.assertIn("synthetic_not_counted",
                      check(make(synthetic=True))["errors"])
        self.assertIn("price_not_null", check(make(price=10))["errors"])
        self.assertIn("flips_claimed",
                      check(make(flips_true_number=True))["errors"])

    def test_hash_tamper_rejected(self):
        d = make(); d["status"] = "upheld"
        self.assertIn("appeal_hash_mismatch", check(d)["errors"])

    def test_credential_fields_rejected(self):
        d = make(); d["api_key"] = "x"
        d["appeal_hash"] = bk.canon_hash(d, "appeal_hash")
        self.assertTrue(any(e.startswith("credential_or_content_fields")
                            for e in check(d)["errors"]))

    def test_verdict_cross_check_drift(self):
        verdict = {"verdict_id": "junshi-blind-v2-verdict-9",
                   "verdict_hash": H("other"), "appeal_until": TS(5),
                   "reviewed_at": TS(3), "adjudicated_by": "deeprhys-chair"}
        errs = check(make(), verdict=verdict)["errors"]
        self.assertIn("verdict_id_drift", errs)
        self.assertIn("verdict_hash_drift", errs)
        self.assertIn("appeal_window_drift", errs)


if __name__ == "__main__":
    unittest.main()
