#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_current_check as bc

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 21, 30, tzinfo=CST)
SHA = "a" * 64


def make_doc(**over):
    doc = {
        "current_version": 1, "kind": "backup-current-claim",
        "claim_id": "current-2026-12-24",
        "checked_at": "2026-12-24T21:00:00+08:00",
        "compiled_by": "liudi-seat", "verified_by": "sentinel",
        "synthetic": False,
        "current_package": {
            "package_name": "brain-2026-12-24.json.gpg", "sha256": SHA,
            "bytes": 123456, "created_at": "2026-12-24T05:30:00+08:00"},
        "declared_package_age_hours": 15.5,
        "four_proofs": {"sync": "not_pass", "decrypt": "blocked",
                        "keep2": "blocked", "version": "not_pass"},
        "next_backup_due": "2026-12-25T05:30:00+08:00",
        "public_claim": False, "price": None,
    }
    doc.update(over)
    doc["current_hash"] = bc.current_hash(doc)
    return doc


def snap(name="brain-2026-12-24.json.gpg", sha=SHA):
    return {"packages": [{"package_name": name, "sha256": sha,
                          "role": "current"}]}


class CurrentCheckTest(unittest.TestCase):
    def test_valid_fresh_claim_ok_but_never_flips(self):
        r = bc.validate(make_doc(), now=NOW)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertIsNone(r["price"])

    def test_empty_is_no_current(self):
        r = bc.validate({}, now=NOW)
        self.assertIn("no_current", r["pending"])
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        r = bc.validate(make_doc(synthetic=True), now=NOW)
        self.assertIn("synthetic_never_counts", r["pending"])

    def test_stale_claim_not_current(self):
        pkg = {"package_name": "brain-2026-12-20.json.gpg", "sha256": SHA,
               "bytes": 123456, "created_at": "2026-12-20T05:30:00+08:00"}
        doc = make_doc(checked_at="2026-12-22T21:00:00+08:00",
                       current_package=pkg,
                       declared_package_age_hours=63.5,
                       next_backup_due="2026-12-23T05:30:00+08:00")
        r = bc.validate(doc, now=NOW)
        self.assertIn("stale_current", r["pending"])
        self.assertIn("current_package_old", r["pending"])

    def test_checked_in_future_rejected(self):
        r = bc.validate(make_doc(checked_at="2026-12-25T21:00:00+08:00"),
                        now=NOW)
        self.assertIn("checked_in_future", r["errors"])

    def test_package_date_mismatch(self):
        pkg = {"package_name": "brain-2026-12-23.json.gpg", "sha256": SHA,
               "bytes": 1, "created_at": "2026-12-24T05:30:00+08:00"}
        r = bc.validate(make_doc(current_package=pkg), now=NOW)
        self.assertIn("package_date_mismatch", r["errors"])

    def test_declared_age_must_match_derived(self):
        r = bc.validate(make_doc(declared_package_age_hours=1.0), now=NOW)
        self.assertIn("declared_package_age_mismatch", r["errors"])
        self.assertEqual(r["derived_package_age_hours"], 15.5)

    def test_public_claim_not_earned_when_proofs_open(self):
        r = bc.validate(make_doc(public_claim=True), now=NOW)
        self.assertIn("public_claim_not_earned", r["errors"])

    def test_public_claim_earned_only_all_pass_fresh(self):
        proofs = {p: "pass" for p in bc.PROOFS}
        r = bc.validate(make_doc(four_proofs=proofs, public_claim=True),
                        now=NOW)
        self.assertTrue(r["ok"], r)
        self.assertTrue(r["all_proofs_pass"])

    def test_four_proofs_exact_keys_and_states(self):
        r = bc.validate(make_doc(four_proofs={"sync": "pass"}), now=NOW)
        self.assertIn("four_proofs_keys_mismatch", r["errors"])
        bad = {p: "pass" for p in bc.PROOFS}
        bad["sync"] = "done"
        r = bc.validate(make_doc(four_proofs=bad), now=NOW)
        self.assertIn("bad_proof_state", r["errors"])

    def test_next_backup_overdue_and_too_far(self):
        r = bc.validate(make_doc(next_backup_due="2026-12-24T05:30:00+08:00"),
                        now=NOW)
        self.assertIn("next_backup_overdue", r["pending"])
        r = bc.validate(make_doc(next_backup_due="2026-12-30T05:30:00+08:00"),
                        now=NOW)
        self.assertIn("next_backup_due_too_far", r["errors"])

    def test_self_verification_rejected(self):
        r = bc.validate(make_doc(verified_by="liudi-seat"), now=NOW)
        self.assertIn("self_verification", r["errors"])

    def test_hash_tamper_rejected(self):
        doc = make_doc()
        doc["declared_package_age_hours"] = 0.5
        r = bc.validate(doc, now=NOW)
        self.assertIn("current_hash_mismatch", r["errors"])

    def test_credential_fields_rejected_not_echoed(self):
        doc = make_doc()
        doc["passphrase_hint"] = "should-not-echo"
        r = bc.validate(doc, now=NOW)
        self.assertTrue(any(e.startswith("credential_fields")
                            for e in r["errors"]))
        self.assertNotIn("should-not-echo", str(r))

    def test_price_must_be_null(self):
        r = bc.validate(make_doc(price=9), now=NOW)
        self.assertIn("price_must_be_null", r["errors"])

    def test_snapshot_cross_check_match_and_drift(self):
        doc = make_doc()
        self.assertTrue(bc.validate(doc, now=NOW, snapshot=snap())["ok"])
        r = bc.validate(doc, now=NOW, snapshot=snap(sha="b" * 64))
        self.assertIn("snapshot_current_drift", r["errors"])
        r = bc.validate(doc, now=NOW, snapshot={"packages": []})
        self.assertIn("snapshot_current_not_exactly_one", r["errors"])

    def test_bad_sha_and_bytes(self):
        pkg = {"package_name": "brain-2026-12-24.json.gpg", "sha256": "x",
               "bytes": 0, "created_at": "2026-12-24T05:30:00+08:00"}
        r = bc.validate(make_doc(current_package=pkg), now=NOW)
        self.assertIn("bad_sha256", r["errors"])
        self.assertIn("bad_bytes", r["errors"])


if __name__ == "__main__":
    unittest.main()
