import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from verify_check import check_verify

H1 = "a" * 64
H2 = "b" * 64
H3 = "c" * 64
T = "2026-12-24T10:00:00+08:00"


def ev(**kw):
    base = {"verify_id": "semantic-verify-1",
            "kind": "evidence_bundle", "artifact_hash": H1,
            "bytes": 1234, "holder": "liudi-seat",
            "verifier": "deeprhys-chair", "method": "readback_hash",
            "contents_exposed": False, "result": "match",
            "observed_hash": H1, "verified_at": T}
    base.update(kw)
    return base


def rec(events, **kw):
    r = {"item": "semantic_contrast100", "price": None,
         "verifications": events}
    r.update(kw)
    return r


class VerifyCheckTest(unittest.TestCase):
    def test_valid_match(self):
        r = check_verify(rec([ev()], declared_total=1,
                             declared_match=1))
        self.assertEqual(r["verdict"], "verify_valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_and_synthetic(self):
        self.assertEqual(check_verify(None)["verdict"],
                         "no_verify_record")
        self.assertEqual(
            check_verify({"synthetic": True})["verdict"],
            "synthetic_not_counted")

    def test_self_verification_invalid(self):
        r = check_verify(rec([ev(verifier="liudi-seat")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("self-verification" in e
                            for e in r["errors"]))

    def test_match_hash_must_equal(self):
        r = check_verify(rec([ev(observed_hash=H2)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_mismatch_unresolved_not_valid(self):
        r = check_verify(rec([ev(result="mismatch",
                                 observed_hash=H2,
                                 escalate_to="deeprhys-chair",
                                 verifier="sentinel",
                                 reason="bytes differ on readback")]))
        self.assertEqual(r["verdict"], "verify_mismatch")
        self.assertEqual(r["unresolved_mismatch"],
                         ["semantic-verify-1"])

    def test_mismatch_then_later_match_resolves(self):
        r = check_verify(rec([
            ev(result="mismatch", observed_hash=H2,
               escalate_to="deeprhys-chair", verifier="sentinel",
               reason="readback differed"),
            ev(verify_id="semantic-verify-2",
               verified_at="2026-12-24T11:00:00+08:00")]))
        self.assertEqual(r["verdict"], "verify_valid")

    def test_mismatch_needs_escalation_and_reason(self):
        r = check_verify(rec([ev(result="mismatch",
                                 observed_hash=H2)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_inconclusive_never_passes(self):
        r = check_verify(rec([ev(result="inconclusive",
                                 observed_hash=None,
                                 reason="source unreachable")]))
        self.assertEqual(r["verdict"], "verify_inconclusive")
        r2 = check_verify(rec([ev(result="inconclusive",
                                  reason="x y z")]))
        self.assertEqual(r2["verdict"], "invalid")

    def test_sealed_hash_only_and_blind_not_liudi(self):
        r = check_verify(rec([ev(kind="sealed_package",
                                 method="recount",
                                 holder="sentinel",
                                 verifier="deeprhys-chair")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_verify(rec([ev(kind="blind_responses",
                                 holder="sentinel",
                                 verifier="liudi-seat")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_verify(rec([ev(contents_exposed=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_replay_and_bytes_drift_and_counts(self):
        r = check_verify(rec([ev(), ev(
            verify_id="semantic-verify-2")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_verify(rec([ev(), ev(
            verify_id="semantic-verify-2", bytes=999,
            verified_at="2026-12-24T12:00:00+08:00")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_verify(rec([ev()], declared_match=2))
        self.assertEqual(r["verdict"], "invalid")

    def test_stale_and_future(self):
        r = check_verify(rec([ev()]),
                         as_of="2026-12-24T09:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")
        r = check_verify(rec([ev()]),
                         as_of="2027-01-10T10:00:00+08:00")
        self.assertEqual(r["verdict"], "verify_stale")
        self.assertEqual(r["stale_verify"], [H1])

    def test_forbidden_and_price(self):
        bad = rec([ev()])
        bad["verifications"][0]["api_key"] = "x"
        r = check_verify(bad)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', str(r["errors"]))
        self.assertEqual(check_verify(rec([ev()], price=1))["verdict"],
                         "invalid")

    def custody(self):
        return {"item": "semantic_contrast100", "price": None,
                "holdings": [{
                    "custody_id": "semantic-custody-1",
                    "artifact_kind": "evidence_bundle", "artifact_hash": H1,
                    "artifact_bytes": 1234, "holder": "liudi-seat",
                    "status": "held", "storage": "seat_local",
                    "access": ["liudi-seat"],
                    "contents_exposed": False,
                    "held_since": "2026-12-24T09:00:00+08:00",
                    "last_verified_at": T, "verified_hash": H1}]}

    def test_custody_cross_check(self):
        r = check_verify(rec([ev()]), custody_record=self.custody(),
                         as_of="2026-12-24T12:00:00+08:00")
        self.assertEqual(r["verdict"], "verify_valid", r["errors"])
        bad = copy.deepcopy(self.custody())
        bad["holdings"][0]["holder"] = "sentinel"
        bad["holdings"][0]["access"] = ["sentinel"]
        r = check_verify(rec([ev()]), custody_record=bad,
                         as_of="2026-12-24T12:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")
        r = check_verify(rec([ev(artifact_hash=H3,
                                 observed_hash=H3)]),
                         custody_record=self.custody(),
                         as_of="2026-12-24T12:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
