#!/usr/bin/env python3
import hashlib
import unittest

from appeal_check import check_appeal, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def record(status="pending", **over):
    steps = {"pending": "await_review",
             "upheld": "verdict_stands",
             "overturned": "rederive_verdict",
             "partially_upheld": "rescore_affected_cases",
             "remanded": "rerun_judgement",
             "withdrawn": "closed_withdrawn"}
    decided = status in ("upheld", "overturned",
                         "partially_upheld", "remanded")
    rec = {
        "appeal_id": "semantic-appeal-1",
        "item": "semantic_contrast100",
        "run_ref": "run-20261224-a",
        "verdict_sha256": h("verdict"),
        "appealed_verdict": "fail",
        "original_declared_by": "liudi-seat",
        "verdict_declared_at": "2026-12-24T12:00:00+08:00",
        "appellant": "sentinel",
        "filed_at": "2026-12-26T12:00:00+08:00",
        "appeal_round": 1,
        "grounds": "scoring_error",
        "grounds_sha256": h("grounds"),
        "evidence_sha256s": [h("ev1"), h("ev2")],
        "evidence_new_since_verdict": False,
        "reviewer": "deeprhys-chair" if decided else None,
        "reviewed_at": "2026-12-28T12:00:00+08:00"
        if decided else None,
        "status": status,
        "decision_sha256": h("decision") if decided else None,
        "withdrawn_reason_sha256": h("withdrawn")
        if status == "withdrawn" else None,
        "declared_window_days": 14,
        "next_step": steps[status],
        "claim_verdict_changed": False,
        "claim_pass_declared": False,
        "claim_lit": False,
        "claim_true_number_flipped": False,
        "claim_sellable": False,
        "price": None,
    }
    rec.update(over)
    rec["register_hash"] = register_digest(rec)
    return rec


class AppealCheckTest(unittest.TestCase):
    def test_valid_pending(self):
        out = check_appeal(record())
        self.assertEqual(out["verdict"], "appeal_valid")
        self.assertEqual(out["status"], "pending")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")
        self.assertEqual(out["contrast"], "0/100")
        self.assertTrue(any("appeal_pending" in g
                            for g in out["gaps"]))

    def test_no_appeal_is_honest(self):
        self.assertEqual(check_appeal(None)["verdict"],
                         "no_appeal")

    def test_pending_verdict_not_appealable(self):
        out = check_appeal(record(appealed_verdict="pending"))
        self.assertEqual(out["verdict"], "appeal_invalid")
        self.assertTrue(any("not appealable" in e
                            for e in out["errors"]))

    def test_late_appeal_rejected(self):
        out = check_appeal(record(
            filed_at="2027-01-20T12:00:00+08:00"))
        self.assertEqual(out["verdict"], "appeal_invalid")
        self.assertTrue(any("window" in e for e in out["errors"]))

    def test_window_cannot_be_stretched(self):
        out = check_appeal(record(declared_window_days=60))
        self.assertEqual(out["verdict"], "appeal_invalid")
        self.assertTrue(any("pinned" in e for e in out["errors"]))

    def test_filed_before_verdict_rejected(self):
        out = check_appeal(record(
            filed_at="2026-12-23T12:00:00+08:00"))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_reviewer_independence(self):
        out = check_appeal(record("upheld", reviewer="sentinel"))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record("upheld",
                                  reviewer="liudi-seat"))
        self.assertEqual(out["verdict"], "appeal_invalid")
        self.assertTrue(any("must not review" in e
                            for e in out["errors"]))

    def test_overturned_only_rederives(self):
        out = check_appeal(record("overturned"))
        self.assertEqual(out["verdict"], "appeal_valid")
        bad = record("overturned", next_step="accept_review")
        self.assertEqual(check_appeal(bad)["verdict"],
                         "appeal_invalid")

    def test_overclaim_rejected(self):
        for field in ("claim_verdict_changed",
                      "claim_pass_declared", "claim_lit",
                      "claim_true_number_flipped",
                      "claim_sellable"):
            out = check_appeal(record("overturned",
                                      **{field: True}))
            self.assertEqual(out["verdict"], "appeal_invalid",
                             field)

    def test_decided_needs_decision_and_reviewer(self):
        out = check_appeal(record("upheld",
                                  decision_sha256=None))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record("upheld", reviewer=None))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record("upheld", reviewed_at=None))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_pending_carries_no_decision(self):
        out = check_appeal(record(decision_sha256=h("decision")))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record(
            reviewed_at="2026-12-27T12:00:00+08:00"))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_withdrawn_needs_reason(self):
        self.assertEqual(check_appeal(record("withdrawn"))
                         ["verdict"], "appeal_valid")
        out = check_appeal(record("withdrawn",
                                  withdrawn_reason_sha256=None))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record(
            withdrawn_reason_sha256=h("withdrawn")))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_second_round_only_new_evidence(self):
        out = check_appeal(record(appeal_round=2))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record(
            appeal_round=2, grounds="new_evidence",
            evidence_new_since_verdict=True))
        self.assertEqual(out["verdict"], "appeal_valid")
        out = check_appeal(record(appeal_round=3,
                                  grounds="new_evidence",
                                  evidence_new_since_verdict=True))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_new_evidence_grounds_need_new_evidence(self):
        out = check_appeal(record(grounds="new_evidence"))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_evidence_hashes_distinct_and_not_grounds(self):
        out = check_appeal(record(
            evidence_sha256s=[h("ev1"), h("ev1")]))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record(
            evidence_sha256s=[h("grounds")]))
        self.assertEqual(out["verdict"], "appeal_invalid")
        out = check_appeal(record(evidence_sha256s=[]))
        self.assertEqual(out["verdict"], "appeal_invalid")

    def test_stale_pending(self):
        out = check_appeal(record(),
                           as_of="2027-02-15T12:00:00+08:00")
        self.assertEqual(out["verdict"], "appeal_stale")

    def test_synthetic_never_counts(self):
        out = check_appeal(record(synthetic=True))
        self.assertEqual(out["verdict"], "synthetic_not_counted")

    def test_forbidden_and_price(self):
        rec = record()
        rec["api_key"] = "x"
        rec["register_hash"] = register_digest(rec)
        self.assertEqual(check_appeal(rec)["verdict"],
                         "appeal_invalid")
        self.assertEqual(check_appeal(record(price=10))["verdict"],
                         "appeal_invalid")

    def test_register_hash_tamper(self):
        rec = record()
        rec["status"] = "overturned"
        self.assertEqual(check_appeal(rec)["verdict"],
                         "appeal_invalid")

    def test_verdict_cross_check(self):
        verdict = {"register_hash": h("verdict"),
                   "verdict": "fail",
                   "declared_by": "liudi-seat",
                   "declared_at": "2026-12-24T12:00:00+08:00",
                   "run_ref": "run-20261224-a"}
        out = check_appeal(record(), verdict=verdict)
        self.assertEqual(out["verdict"], "appeal_valid")
        drift = dict(verdict, verdict="pass")
        self.assertEqual(check_appeal(record(), verdict=drift)
                         ["verdict"], "appeal_invalid")
        wrong = dict(verdict, register_hash=h("other"))
        self.assertEqual(check_appeal(record(), verdict=wrong)
                         ["verdict"], "appeal_invalid")

    def test_all_statuses_valid(self):
        for status in ("pending", "upheld", "overturned",
                       "partially_upheld", "remanded",
                       "withdrawn"):
            self.assertEqual(check_appeal(record(status))
                             ["verdict"], "appeal_valid", status)


if __name__ == "__main__":
    unittest.main()
