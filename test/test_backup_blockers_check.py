#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_blockers_check as bb

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 21, 40, tzinfo=CST)
SHA = "a" * 64


def blocker(bid, proof, category, owner, since="2026-12-20T09:00:00+08:00",
            due="2026-12-28T09:00:00+08:00", **over):
    b = {"blocker_id": bid, "proof": proof, "category": category,
         "owner": owner, "since": since, "due": due,
         "severity": "blocker", "status": "open",
         "next_action": "wire the missing piece and read back",
         "evidence_sha256": SHA, "resolved_at": None}
    b.update(over)
    return b


def make_doc(**over):
    doc = {
        "blockers_version": 1, "kind": "backup-blockers",
        "register_id": "blockers-2026-12-24",
        "checked_at": "2026-12-24T21:00:00+08:00",
        "compiled_by": "liudi-seat", "verified_by": "sentinel",
        "synthetic": False,
        "four_proofs": {"sync": "not_pass", "decrypt": "blocked",
                        "keep2": "blocked", "version": "not_pass"},
        "blockers": [
            blocker("blk-sync-handler", "sync", "missing_wiring",
                     "liudi-seat",
                     next_action="wire sync handler into cron entry"),
            blocker("blk-decrypt-pass", "decrypt", "reserved_decision",
                     "helmsman", since="2026-12-18T09:00:00+08:00",
                     next_action="helmsman supplies decrypt passphrase"),
            blocker("blk-keep2-delete", "keep2", "reserved_decision",
                     "helmsman",
                     next_action="helmsman approves keep-2 deletion"),
            blocker("blk-version-deploy", "version", "missing_evidence",
                     "deeprhys-chair",
                     next_action="deploy then read back version string"),
        ],
        "declared_open_count": 4, "declared_reserved_open_count": 2,
        "oldest_open_since": "2026-12-18T09:00:00+08:00",
        "public_claim": False, "price": None,
    }
    doc.update(over)
    doc["blockers_hash"] = bb.blockers_hash(doc)
    return doc


class BlockersCheckTest(unittest.TestCase):
    def test_valid_register_ok_but_never_flips(self):
        r = bb.validate(make_doc(), now=NOW)
        self.assertTrue(r["ok"], r)
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertEqual(r["true_number"], "0/4")
        self.assertEqual(r["derived_open_count"], 4)
        self.assertEqual(r["derived_reserved_open_count"], 2)

    def test_empty_is_no_register(self):
        r = bb.validate({}, now=NOW)
        self.assertIn("no_blockers_register", r["pending"])
        self.assertFalse(r["ok"])

    def test_synthetic_never_counts(self):
        r = bb.validate(make_doc(synthetic=True), now=NOW)
        self.assertIn("synthetic_never_counts", r["pending"])

    def test_unpassed_proof_must_name_blocker(self):
        doc = make_doc()
        doc["blockers"] = doc["blockers"][:3]
        doc["declared_open_count"] = 3
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertIn("unpassed_proof_without_blocker:version",
                      r["errors"])

    def test_passed_proof_must_not_keep_open_blocker(self):
        proofs = {"sync": "pass", "decrypt": "blocked",
                  "keep2": "blocked", "version": "not_pass"}
        r = bb.validate(make_doc(four_proofs=proofs), now=NOW)
        self.assertIn("passed_proof_with_open_blocker:sync", r["errors"])

    def test_reserved_owner_must_be_helmsman(self):
        doc = make_doc()
        doc["blockers"][1]["owner"] = "liudi-seat"
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any("reserved_owner_must_be_helmsman" in e
                            for e in r["errors"]))

    def test_seat_work_not_pushed_to_helmsman(self):
        doc = make_doc()
        doc["blockers"][0]["owner"] = "helmsman"
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any("owner_must_be_seat" in e
                            for e in r["errors"]))

    def test_overdue_blocker_pending_named(self):
        doc = make_doc()
        doc["blockers"][0]["due"] = "2026-12-23T09:00:00+08:00"
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertIn("blocker_overdue:blk-sync-handler", r["pending"])
        self.assertFalse(r["ok"])

    def test_declared_counts_must_match_derived(self):
        r = bb.validate(make_doc(declared_open_count=1), now=NOW)
        self.assertIn("declared_open_count_mismatch", r["errors"])
        r = bb.validate(make_doc(declared_reserved_open_count=0), now=NOW)
        self.assertIn("declared_reserved_open_count_mismatch",
                      r["errors"])

    def test_oldest_open_since_must_match(self):
        r = bb.validate(
            make_doc(oldest_open_since="2026-12-20T09:00:00+08:00"),
            now=NOW)
        self.assertIn("oldest_open_since_mismatch", r["errors"])

    def test_placeholder_next_action_rejected(self):
        doc = make_doc()
        doc["blockers"][0]["next_action"] = "待定"
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any("next_action_placeholder" in e
                            for e in r["errors"]))

    def test_duplicate_blocker_rejected(self):
        doc = make_doc()
        doc["blockers"].append(copy.deepcopy(doc["blockers"][0]))
        doc["declared_open_count"] = 5
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any("duplicate_blocker" in e
                            for e in r["errors"]))

    def test_resolved_needs_time_and_evidence(self):
        doc = make_doc()
        b = doc["blockers"][0]
        b["status"] = "resolved"
        doc["declared_open_count"] = 3
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any("resolved_without_resolved_at" in e
                            for e in r["errors"]))
        b["resolved_at"] = "2026-12-24T10:00:00+08:00"
        b["evidence_sha256"] = None
        doc["blockers_hash"] = bb.blockers_hash(doc)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any("resolved_without_evidence" in e
                            for e in r["errors"]))

    def test_stale_register_and_future_checked(self):
        r = bb.validate(
            make_doc(checked_at="2026-12-20T21:00:00+08:00"), now=NOW)
        self.assertIn("stale_blockers", r["pending"])
        r = bb.validate(
            make_doc(checked_at="2026-12-26T21:00:00+08:00"), now=NOW)
        self.assertIn("checked_in_future", r["errors"])

    def test_public_claim_only_all_pass_no_open(self):
        r = bb.validate(make_doc(public_claim=True), now=NOW)
        self.assertIn("public_claim_not_earned", r["errors"])
        proofs = {p: "pass" for p in bb.PROOFS}
        doc = make_doc(four_proofs=proofs, blockers=[],
                       declared_open_count=0,
                       declared_reserved_open_count=0,
                       oldest_open_since=None, public_claim=True)
        r = bb.validate(doc, now=NOW)
        self.assertTrue(r["ok"], r)

    def test_hash_tamper_and_credential_not_echoed(self):
        doc = make_doc()
        doc["declared_open_count"] = 0
        r = bb.validate(doc, now=NOW)
        self.assertIn("blockers_hash_mismatch", r["errors"])
        doc = make_doc()
        doc["api_key_hint"] = "should-not-echo"
        r = bb.validate(doc, now=NOW)
        self.assertTrue(any(e.startswith("credential_fields")
                            for e in r["errors"]))
        self.assertNotIn("should-not-echo", str(r))

    def test_price_and_self_verification(self):
        r = bb.validate(make_doc(price=9), now=NOW)
        self.assertIn("price_must_be_null", r["errors"])
        r = bb.validate(make_doc(verified_by="liudi-seat"), now=NOW)
        self.assertIn("self_verification", r["errors"])

    def test_current_cross_check_drift(self):
        doc = make_doc()
        cur = {"four_proofs": dict(doc["four_proofs"])}
        self.assertTrue(bb.validate(doc, now=NOW, current=cur)["ok"])
        cur["four_proofs"]["sync"] = "pass"
        r = bb.validate(doc, now=NOW, current=cur)
        self.assertIn("current_proofs_drift", r["errors"])


if __name__ == "__main__":
    unittest.main()
