import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mismatch_check import check_mismatch

H1 = "a" * 64
H2 = "b" * 64
H3 = "c" * 64
T = "2026-12-24T10:00:00+08:00"
T2 = "2026-12-24T12:00:00+08:00"


def case(**kw):
    base = {"mismatch_id": "semantic-mismatch-1",
            "category": "hash", "subject": "evidence bundle readback",
            "expected": H1, "observed": H2,
            "expected_hash": H1, "observed_hash": H2,
            "severity": "major", "status": "resolved",
            "reporter": "deeprhys-chair", "owner": "liudi-seat",
            "source_ref": "semantic-verify-1", "opened_at": T,
            "disposition": "corrected",
            "resolution": "re-exported bundle, hash matches manifest",
            "evidence_hash": H3, "resolved_by": "sentinel",
            "resolved_at": T2}
    base.update(kw)
    return base


def rec(cases, **kw):
    r = {"item": "semantic_contrast100", "price": None,
         "cases": cases}
    r.update(kw)
    return r


def verify_rec(result="mismatch"):
    return {"item": "semantic_contrast100", "price": None,
            "verifications": [{
                "verify_id": "semantic-verify-1",
                "kind": "evidence_bundle", "artifact_hash": H1,
                "bytes": 1234, "holder": "liudi-seat",
                "verifier": "deeprhys-chair",
                "method": "readback_hash",
                "contents_exposed": False, "result": result,
                "observed_hash": H2 if result == "mismatch" else H1,
                "escalate_to": "sentinel",
                "reason": "readback hash differs from manifest",
                "verified_at": T}]}


class MismatchCheckTest(unittest.TestCase):
    def test_valid_resolved(self):
        r = check_mismatch(rec([case()], declared_total=1,
                               declared_resolved=1,
                               declared_open=0))
        self.assertEqual(r["verdict"], "mismatch_valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_and_synthetic(self):
        self.assertEqual(check_mismatch(None)["verdict"],
                         "no_mismatch_record")
        self.assertEqual(
            check_mismatch({"synthetic": True})["verdict"],
            "synthetic_not_counted")

    def test_open_case_not_valid(self):
        c = case(status="open")
        for f in ("disposition", "resolution", "evidence_hash",
                  "resolved_by", "resolved_at"):
            c[f] = None
        r = check_mismatch(rec([c]))
        self.assertEqual(r["verdict"], "mismatch_open")
        self.assertEqual(r["open_cases"], ["semantic-mismatch-1"])

    def test_expected_equals_observed_invalid(self):
        r = check_mismatch(rec([case(observed=H1,
                                     observed_hash=H1)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_resolved_by_owner_not_independent(self):
        r = check_mismatch(rec([case(resolved_by="liudi-seat")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("not independent" in e
                            for e in r["errors"]))

    def test_critical_never_waived_or_benign(self):
        c = case(severity="critical", status="waived",
                 waived_by="deeprhys-chair",
                 waive_reason="looks harmless enough",
                 waived_at=T2)
        self.assertEqual(check_mismatch(rec([c]))["verdict"],
                         "invalid")
        c2 = case(severity="critical",
                  disposition="explained_benign")
        self.assertEqual(check_mismatch(rec([c2]))["verdict"],
                         "invalid")

    def test_waive_chair_only(self):
        c = case(status="waived", waived_by="liudi-seat",
                 waive_reason="minor formatting drift only",
                 waived_at=T2)
        self.assertEqual(check_mismatch(rec([c]))["verdict"],
                         "invalid")
        c["waived_by"] = "deeprhys-chair"
        self.assertEqual(check_mismatch(rec([c]))["verdict"],
                         "mismatch_valid")

    def test_declared_counts_must_match(self):
        r = check_mismatch(rec([case()], declared_open=1))
        self.assertEqual(r["verdict"], "invalid")

    def test_replay_and_duplicate_id_invalid(self):
        r = check_mismatch(rec([case(), case()]))
        self.assertEqual(r["verdict"], "invalid")

    def test_stale_open(self):
        c = case(status="triaged", triage_note="owner recounting",
                 triaged_at=T2)
        for f in ("disposition", "resolution", "evidence_hash",
                  "resolved_by", "resolved_at"):
            c[f] = None
        r = check_mismatch(rec([c]),
                           as_of="2027-02-01T10:00:00+08:00")
        self.assertEqual(r["verdict"], "mismatch_stale")
        self.assertEqual(r["stale_open"], ["semantic-mismatch-1"])

    def test_verify_mismatch_needs_case(self):
        c = case(source_ref=None)
        r = check_mismatch(rec([c]), verify_record=verify_rec())
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("no mismatch case" in e
                            for e in r["errors"]))

    def test_resolved_but_verify_still_mismatch_invalid(self):
        r = check_mismatch(rec([case()]),
                           verify_record=verify_rec())
        self.assertEqual(r["verdict"], "invalid")

    def test_open_case_linked_to_verify_mismatch_ok(self):
        c = case(status="open")
        for f in ("disposition", "resolution", "evidence_hash",
                  "resolved_by", "resolved_at"):
            c[f] = None
        r = check_mismatch(rec([c]), verify_record=verify_rec())
        self.assertEqual(r["verdict"], "mismatch_open")

    def test_forbidden_and_price(self):
        c = case()
        c["token"] = "x"
        self.assertEqual(check_mismatch(rec([c]))["verdict"],
                         "invalid")
        self.assertEqual(
            check_mismatch(rec([case()], price=9))["verdict"],
            "invalid")

    def test_resolved_before_opened_invalid(self):
        r = check_mismatch(rec([case(resolved_at=T)]))
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
