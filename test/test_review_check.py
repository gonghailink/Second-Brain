#!/usr/bin/env python3
import hashlib
import unittest

from review_check import AREAS, check_review, register_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def record(results=None, **over):
    results = results or {}
    rows = []
    for area in AREAS:
        result = results.get(area, "pass")
        rows.append({
            "area": area,
            "result": result,
            "evidence_sha256": h("ev-" + area)
            if result == "pass" else None,
            "finding_sha256": None if result == "pass"
            else h("find-" + area),
            "action_owner": None if result == "pass"
            else "liudi-seat",
            "due_at": None if result == "pass"
            else "2027-01-05T12:00:00+08:00",
        })
    counts = {"pass": 0, "fail": 0, "pending": 0}
    for row in rows:
        counts[row["result"]] += 1
    outcome = ("fail" if counts["fail"] else
               "pending" if counts["pending"] else "pass")
    steps = {"pass": "continue_to_next_gate",
             "fail": "fix_failed_areas",
             "pending": "complete_pending_areas"}
    rec = {
        "review_id": "semantic-review-20261224",
        "item": "semantic_contrast100",
        "subject_sha256": h("subject"),
        "prepared_by": "liudi-seat",
        "reviewer": "sentinel",
        "reviewed_at": "2026-12-24T12:00:00+08:00",
        "next_review_at": "2027-01-20T12:00:00+08:00"
        if outcome == "pass" else "2027-01-10T12:00:00+08:00",
        "rows": rows,
        "declared_outcome": outcome,
        "declared_counts": counts,
        "next_step": steps[outcome],
        "claim_public_pass": outcome == "pass",
        "claim_lit": False,
        "claim_true_number_flipped": False,
        "claim_sellable": False,
        "price": None,
        "synthetic": False,
    }
    rec.update(over)
    rec["register_hash"] = register_digest(rec)
    return rec


class ReviewCheckTest(unittest.TestCase):
    def test_valid_pass(self):
        out = check_review(record())
        self.assertEqual(out["verdict"], "review_valid")
        self.assertEqual(out["outcome"], "pass")
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")

    def test_no_review_is_honest(self):
        self.assertEqual(check_review(None)["verdict"],
                         "no_review")

    def test_pending_area_derives_pending(self):
        out = check_review(record({"corpus": "pending"}))
        self.assertEqual(out["verdict"], "review_valid")
        self.assertEqual(out["outcome"], "pending")
        self.assertTrue(any("review_pending" in g
                            for g in out["gaps"]))

    def test_fail_beats_pending(self):
        out = check_review(record({"corpus": "pending",
                                   "privacy": "fail"}))
        self.assertEqual(out["outcome"], "fail")

    def test_declared_pass_over_pending_rejected(self):
        out = check_review(record({"corpus": "pending"},
                                  declared_outcome="pass",
                                  claim_public_pass=True))
        self.assertEqual(out["verdict"], "review_invalid")

    def test_missing_area_rejected(self):
        rec = record()
        rec["rows"] = rec["rows"][:-1]
        rec["declared_counts"] = {"pass": 5, "fail": 0,
                                  "pending": 0}
        rec["register_hash"] = register_digest(rec)
        out = check_review(rec)
        self.assertTrue(any("areas missing" in e
                            for e in out["errors"]))

    def test_duplicate_area_rejected(self):
        rec = record()
        rec["rows"][1]["area"] = rec["rows"][0]["area"]
        rec["register_hash"] = register_digest(rec)
        out = check_review(rec)
        self.assertTrue(any("twice" in e
                            for e in out["errors"]))

    def test_self_review_rejected(self):
        out = check_review(record(reviewer="liudi-seat"))
        self.assertTrue(any("self-review" in e
                            for e in out["errors"]))

    def test_pass_without_evidence_rejected(self):
        rec = record()
        rec["rows"][0]["evidence_sha256"] = None
        rec["register_hash"] = register_digest(rec)
        self.assertEqual(check_review(rec)["verdict"],
                         "review_invalid")

    def test_pending_without_action_rejected(self):
        rec = record({"corpus": "pending"})
        rec["rows"][1]["action_owner"] = None
        rec["rows"][1]["due_at"] = None
        rec["register_hash"] = register_digest(rec)
        self.assertEqual(check_review(rec)["verdict"],
                         "review_invalid")

    def test_counts_drift_rejected(self):
        out = check_review(record(
            declared_counts={"pass": 6, "fail": 0,
                             "pending": 1}))
        self.assertEqual(out["verdict"], "review_invalid")

    def test_next_step_mismatch_rejected(self):
        out = check_review(record(
            {"privacy": "fail"},
            next_step="continue_to_next_gate"))
        self.assertEqual(out["verdict"], "review_invalid")

    def test_next_review_too_far_for_pending(self):
        out = check_review(record(
            {"corpus": "pending"},
            next_review_at="2027-03-01T12:00:00+08:00"))
        self.assertTrue(any("30 days" in e
                            for e in out["errors"]))

    def test_stale_review_named(self):
        out = check_review(record(),
                           as_of="2027-02-01T12:00:00+08:00")
        self.assertEqual(out["verdict"], "review_stale")

    def test_current_review_not_stale(self):
        out = check_review(record(),
                           as_of="2027-01-01T12:00:00+08:00")
        self.assertEqual(out["verdict"], "review_valid")

    def test_overclaim_rejected(self):
        out = check_review(record(claim_lit=True))
        self.assertTrue(any("overclaim" in e
                            for e in out["errors"]))

    def test_synthetic_and_price_rejected(self):
        self.assertEqual(check_review(
            record(synthetic=True))["verdict"],
            "review_invalid")
        self.assertEqual(check_review(
            record(price=10))["verdict"], "review_invalid")

    def test_credential_field_rejected_not_echoed(self):
        rec = record()
        rec["rows"][0]["api_key"] = "should-not-appear"
        rec["register_hash"] = register_digest(rec)
        out = check_review(rec)
        self.assertEqual(out["verdict"], "review_invalid")
        self.assertNotIn("should-not-appear", str(out))

    def test_edited_register_hash_rejected(self):
        rec = record()
        rec["reviewer"] = "deeprhys-chair"
        out = check_review(rec)
        self.assertTrue(any("register_hash" in e
                            for e in out["errors"]))

    def test_evidence_reuse_rejected(self):
        rec = record()
        rec["rows"][1]["evidence_sha256"] = \
            rec["rows"][0]["evidence_sha256"]
        rec["register_hash"] = register_digest(rec)
        self.assertEqual(check_review(rec)["verdict"],
                         "review_invalid")


if __name__ == "__main__":
    unittest.main()
