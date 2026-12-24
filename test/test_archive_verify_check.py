import copy
import hashlib
import unittest

from archive_verify_check import check_archive_verify, verify_digest


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


LOCATIONS = ["vault-a", "vault-b"]


def make_round(when, by, **over):
    rnd = {"verified_at": when, "verified_by": by,
           "locations_checked": list(LOCATIONS),
           "bundle_hash_matches": True, "merkle_matches": True,
           "members_checked": 5, "contents_opened": False,
           "result": "pass", "incident_ref": None}
    rnd.update(over)
    return rnd


def make_record(**over):
    rounds = [make_round("2027-01-23T20:00:00+08:00", "sentinel"),
              make_round("2027-02-22T20:00:00+08:00",
                         "deeprhys-chair")]
    rec = {
        "verify_id": "semantic-archive-verify-1",
        "item": "semantic_contrast100",
        "bundle_hash": h("bundle"),
        "merkle_root": h("merkle"),
        "member_count": 5,
        "archived_at": "2026-12-24T20:00:00+08:00",
        "archived_by": "liudi-seat",
        "interval_days": 30,
        "copy_locations": list(LOCATIONS),
        "declared_total_verifications": len(rounds),
        "declared_last_verified_at": rounds[-1]["verified_at"],
        "price": None,
        "verifications": rounds,
    }
    rec.update(over)
    if "declared_total_verifications" not in over:
        rec["declared_total_verifications"] = len(rec["verifications"])
    if "declared_last_verified_at" not in over:
        rec["declared_last_verified_at"] = (
            rec["verifications"][-1]["verified_at"]
            if rec["verifications"] else None)
    rec["verify_hash"] = verify_digest(rec)
    return rec


AS_OF = "2027-03-01T20:00:00+08:00"


class ArchiveVerifyCheckTest(unittest.TestCase):
    def test_valid_in_date(self):
        r = check_archive_verify(make_record(), as_of=AS_OF)
        self.assertEqual(r["verdict"], "archive_verify_valid")
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")
        self.assertEqual(r["total_verifications"], 2)
        self.assertTrue(r["next_due"].startswith("2027-03-24"))

    def test_absent_and_synthetic(self):
        self.assertEqual(check_archive_verify(None)["verdict"],
                         "no_archive_verify")
        rec = make_record(synthetic=True)
        self.assertEqual(check_archive_verify(rec)["verdict"],
                         "synthetic_not_counted")

    def test_overdue_past_grace(self):
        r = check_archive_verify(
            make_record(), as_of="2027-04-15T20:00:00+08:00")
        self.assertEqual(r["verdict"], "archive_verify_overdue")

    def test_within_grace_still_valid(self):
        r = check_archive_verify(
            make_record(), as_of="2027-03-28T20:00:00+08:00")
        self.assertEqual(r["verdict"], "archive_verify_valid")

    def test_failed_round_with_incident(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel", merkle_matches=False,
                             result="fail",
                             incident_ref="INC-2027-001")]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "archive_verify_failed")
        self.assertEqual(r["failed_rounds"], 1)

    def test_failed_round_without_incident_invalid(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel", merkle_matches=False,
                             result="fail", incident_ref=None)]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_pass_with_mismatch_invalid(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel", bundle_hash_matches=False)]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_partial_location_coverage_invalid(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel",
                             locations_checked=["vault-a"])]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_archiver_cannot_verify_and_rotation(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "liudi-seat")]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel"),
                  make_round("2027-02-22T20:00:00+08:00",
                             "sentinel")]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_missed_round_gap_invalid(self):
        rounds = [make_round("2027-03-24T20:00:00+08:00",
                             "sentinel")]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of="2027-03-25T20:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_opened_contents_invalid(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel", contents_opened=True)]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_partial_members_invalid(self):
        rounds = [make_round("2027-01-23T20:00:00+08:00",
                             "sentinel", members_checked=4)]
        r = check_archive_verify(make_record(verifications=rounds),
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_declared_totals_drift_invalid(self):
        rec = make_record(declared_total_verifications=9)
        r = check_archive_verify(rec, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")
        rec = make_record(
            declared_last_verified_at="2027-01-01T00:00:00+08:00")
        r = check_archive_verify(rec, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_interval_bounds_and_price(self):
        for over in ({"interval_days": 3}, {"interval_days": 120},
                     {"price": 10}):
            r = check_archive_verify(make_record(**over), as_of=AS_OF)
            self.assertEqual(r["verdict"],
                             "invalid_archive_verify", over)

    def test_forbidden_and_tamper(self):
        rec = make_record()
        rec["seal_key"] = "x"
        rec["verify_hash"] = verify_digest(rec)
        r = check_archive_verify(rec, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")
        rec = make_record()
        rec["member_count"] = 6
        r = check_archive_verify(rec, as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_bundle_cross_check(self):
        bundle = {"bundle_hash": h("bundle"),
                  "merkle_root": h("merkle"),
                  "declared_total_members": 5}
        r = check_archive_verify(make_record(), bundle=bundle,
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "archive_verify_valid")
        stale = copy.deepcopy(bundle)
        stale["merkle_root"] = h("other")
        r = check_archive_verify(make_record(), bundle=stale,
                                 as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid_archive_verify")

    def test_future_round_invalid(self):
        r = check_archive_verify(
            make_record(), as_of="2027-01-01T20:00:00+08:00")
        self.assertEqual(r["verdict"], "invalid_archive_verify")


if __name__ == "__main__":
    unittest.main()
