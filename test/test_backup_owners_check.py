#!/usr/bin/env python3
import copy, unittest
from datetime import datetime, timezone, timedelta
import backup_owners_check as bo

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 21, 40, tzinfo=CST)


def assignment(proof, owner, deputy, verifier, scope, **over):
    a = {"proof": proof, "owner": owner, "deputy": deputy,
         "verifier": verifier,
         "reserved_decider": "helmsman" if proof in ("decrypt", "keep2")
         else "deeprhys-chair",
         "since": "2026-12-20T09:00:00+08:00",
         "review_due": "2026-12-31T09:00:00+08:00",
         "scope": scope}
    a.update(over)
    return a


def make_doc(**over):
    doc = {
        "owners_version": 1, "kind": "backup-owners",
        "register_id": "owners-2026-12-24",
        "checked_at": "2026-12-24T21:00:00+08:00",
        "compiled_by": "liudi-seat", "verified_by": "sentinel",
        "synthetic": False,
        "assignments": [
            assignment("sync", "liudi-seat", "sentinel",
                       "deeprhys-chair",
                       "wire sync handler and read back receipts"),
            assignment("decrypt", "deeprhys-chair", "liudi-seat",
                       "sentinel",
                       "prepare decrypt verify run for helmsman"),
            assignment("keep2", "deeprhys-chair", "sentinel",
                       "liudi-seat",
                       "prepare keep-2 prune list for helmsman"),
            assignment("version", "sentinel", "deeprhys-chair",
                       "liudi-seat",
                       "report deployed version after each release"),
        ],
        "declared_owner_counts": {"deeprhys-chair": 2, "liudi-seat": 1,
                                  "sentinel": 1},
        "declared_reserved_count": 2,
        "public_claim": False, "price": None,
    }
    doc.update(over)
    doc["owners_hash"] = bo.owners_hash(doc)
    return doc


def rehash(doc):
    doc["owners_hash"] = bo.owners_hash(doc)
    return doc


class OwnersTest(unittest.TestCase):
    def ok(self, doc, **kw):
        r = bo.validate(doc, now=NOW, **kw)
        self.assertTrue(r["ok"], r)
        return r

    def bad(self, doc, needle, **kw):
        r = bo.validate(doc, now=NOW, **kw)
        self.assertFalse(r["ok"], r)
        self.assertTrue(any(needle in e for e in r["errors"] + r["pending"]),
                        (needle, r))

    def test_valid_register(self):
        r = self.ok(make_doc())
        self.assertEqual(r["true_number"], "0/4")
        self.assertFalse(r["flips_true_number"])
        self.assertFalse(r["restorable"])
        self.assertIsNone(r["price"])

    def test_empty_is_no_register(self):
        r = bo.validate({}, now=NOW)
        self.assertIn("no_owners_register", r["pending"])

    def test_missing_proof(self):
        doc = make_doc()
        doc["assignments"] = doc["assignments"][:3]
        self.bad(rehash(doc), "missing_proofs:version")

    def test_duplicate_proof(self):
        doc = make_doc()
        doc["assignments"][3] = copy.deepcopy(doc["assignments"][0])
        self.bad(rehash(doc), "duplicate_proof")

    def test_roles_must_be_distinct(self):
        doc = make_doc()
        doc["assignments"][0]["verifier"] = "liudi-seat"
        self.bad(rehash(doc), "roles_not_distinct")

    def test_reserved_decider_must_be_helmsman(self):
        doc = make_doc()
        doc["assignments"][1]["reserved_decider"] = "deeprhys-chair"
        self.bad(rehash(doc), "reserved_decider_mismatch")

    def test_nonreserved_not_pushed_to_helmsman(self):
        doc = make_doc()
        doc["assignments"][0]["reserved_decider"] = "helmsman"
        self.bad(rehash(doc), "reserved_decider_mismatch")

    def test_owner_overload_and_idle_seat(self):
        doc = make_doc()
        a = doc["assignments"][0]
        a["owner"], a["deputy"], a["verifier"] = (
            "deeprhys-chair", "liudi-seat", "sentinel")
        doc["declared_owner_counts"] = {"deeprhys-chair": 3,
                                        "liudi-seat": 0, "sentinel": 1}
        self.bad(rehash(doc), "owner_overloaded:deeprhys-chair")
        self.bad(doc, "seat_owns_nothing:liudi-seat")

    def test_declared_counts_must_match(self):
        doc = make_doc(declared_reserved_count=1)
        self.bad(doc, "declared_reserved_count_mismatch")

    def test_public_claim_never_earned_by_ownership(self):
        self.bad(make_doc(public_claim=True), "public_claim_not_earned")

    def test_review_overdue_pending(self):
        doc = make_doc()
        doc["assignments"][0]["review_due"] = "2026-12-23T09:00:00+08:00"
        self.bad(rehash(doc), "owner_review_overdue:sync")

    def test_review_too_far(self):
        doc = make_doc()
        doc["assignments"][0]["review_due"] = "2027-03-01T09:00:00+08:00"
        self.bad(rehash(doc), "review_too_far")

    def test_stale_register(self):
        doc = make_doc(checked_at="2026-12-20T09:00:00+08:00")
        self.bad(doc, "stale_owners")

    def test_synthetic_never_counts(self):
        self.bad(make_doc(synthetic=True), "synthetic_never_counts")

    def test_credential_field_rejected_not_echoed(self):
        doc = make_doc()
        doc["assignments"][0]["scope"] = "hold the passphrase safely here"
        doc["assignments"][0]["api_key"] = "x"
        r = bo.validate(rehash(doc), now=NOW)
        self.assertTrue(any("credential_fields" in e for e in r["errors"]))
        self.assertNotIn("hold the passphrase", str(r))

    def test_hash_tamper(self):
        doc = make_doc()
        doc["assignments"][0]["owner"] = "sentinel"
        self.bad(doc, "owners_hash_mismatch")

    def test_blockers_cross_check_ok(self):
        blockers = {"blockers": [
            {"blocker_id": "blk-sync-handler", "proof": "sync",
             "category": "missing_wiring", "owner": "liudi-seat",
             "status": "open"},
            {"blocker_id": "blk-decrypt-pass", "proof": "decrypt",
             "category": "reserved_decision", "owner": "helmsman",
             "status": "open"},
            {"blocker_id": "blk-old", "proof": "version",
             "category": "missing_evidence", "owner": "liudi-seat",
             "status": "resolved"},
        ]}
        self.ok(make_doc(), blockers=blockers)

    def test_blocker_owner_drift(self):
        blockers = {"blockers": [
            {"blocker_id": "blk-sync-handler", "proof": "sync",
             "category": "missing_wiring", "owner": "sentinel",
             "status": "open"}]}
        self.bad(make_doc(), "blocker_owner_drift", blockers=blockers)

    def test_scope_placeholder_and_duplicate(self):
        doc = make_doc()
        doc["assignments"][0]["scope"] = "todo"
        self.bad(rehash(doc), "scope_placeholder")
        doc = make_doc()
        doc["assignments"][1]["scope"] = doc["assignments"][0]["scope"]
        self.bad(rehash(doc), "duplicate_scope")


if __name__ == "__main__":
    unittest.main()
