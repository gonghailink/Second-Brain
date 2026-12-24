#!/usr/bin/env python3
"""Tests for custody_check. Synthetic fixtures only, local."""
import copy
import unittest

from custody_check import check_custody

H1, H2, H3 = "a" * 64, "b" * 64, "c" * 64
AS_OF = "2026-12-24T20:00:00+08:00"


def holding(**over):
    h = {"custody_id": "semantic-custody-1",
         "artifact_kind": "sealed_package",
         "artifact_hash": H1, "artifact_bytes": 4096,
         "holder": "sentinel", "status": "held",
         "storage": "seat_local", "seal_intact": True,
         "contents_exposed": False, "access": ["sentinel"],
         "held_since": "2026-12-24T18:00:00+08:00",
         "last_verified_at": "2026-12-24T19:00:00+08:00",
         "verified_hash": H1}
    h.update(over)
    return h


def record(holdings, **over):
    r = {"item": "semantic_contrast100", "price": None,
         "holdings": holdings}
    r.update(over)
    return r


def transfer(to="sentinel", status="acknowledged", ahash=H1):
    t = {"transfer_id": "semantic-transfer-1",
         "artifact_kind": "sealed_package",
         "artifact_hash": ahash, "artifact_bytes": 4096,
         "from_seat": "liudi-seat", "to_seat": to,
         "purpose": "seal custody handover",
         "contents_exposed": False, "seal_intact": True,
         "sent_at": "2026-12-24T17:00:00+08:00",
         "status": status}
    if status == "acknowledged":
        t["acknowledged_at"] = "2026-12-24T17:30:00+08:00"
        t["received_hash"] = ahash
    return {"item": "semantic_contrast100", "price": None,
            "transfers": [t]}


class CustodyCheckTest(unittest.TestCase):
    def test_valid_sealed_holding(self):
        r = check_custody(record([holding()]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "custody_valid")
        self.assertEqual((r["held"], r["sealed_held"]), (1, 1))
        self.assertFalse(r["flips_true_number"])
        self.assertEqual(r["true_number"], "0/68")

    def test_absent_and_empty_are_honest_no_record(self):
        for rec in (None, record([]), {"price": None}):
            r = check_custody(rec, as_of=AS_OF)
            self.assertEqual(r["verdict"], "no_custody_record")

    def test_synthetic_never_counts(self):
        r = check_custody(record([holding()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_dual_custody_rejected(self):
        r = check_custody(record([
            holding(),
            holding(custody_id="semantic-custody-2")]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("dual custody" in e for e in r["errors"]))

    def test_pinned_holders(self):
        r = check_custody(record([holding(holder="deeprhys-chair",
                                          access=["deeprhys-chair"])]),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        blind = holding(custody_id="semantic-custody-2",
                        artifact_kind="blind_responses",
                        artifact_hash=H2, verified_hash=H2,
                        holder="liudi-seat", access=["liudi-seat"])
        r = check_custody(record([blind]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        scores = holding(custody_id="semantic-custody-3",
                         artifact_kind="scores", artifact_hash=H3,
                         verified_hash=H3, seal_intact=None,
                         holder="sentinel", access=["sentinel"])
        r = check_custody(record([scores]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_sealed_access_holder_alone_and_storage(self):
        r = check_custody(record([holding(
            access=["sentinel", "deeprhys-chair"])]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_custody(record([holding(storage="github_shelf")]),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_custody(record([holding(seal_intact=False)]),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_readback_hash_must_match(self):
        r = check_custody(record([holding(verified_hash=H2)]),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_custody(record([holding(
            last_verified_at="2026-12-24T17:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_stale_verification_not_valid(self):
        r = check_custody(record([holding(
            held_since="2026-12-01T18:00:00+08:00",
            last_verified_at="2026-12-10T19:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "custody_stale")
        self.assertEqual(r["stale_custody"], ["semantic-custody-1"])

    def test_in_transit_pending_verdict(self):
        h = holding(status="in_transit", in_transit_to="sentinel",
                    holder="liudi-seat", access=["liudi-seat"])
        # sealed held-by pin applies to active; in_transit holder
        # is sender, so use candidate_set for a clean pending case
        h.update(artifact_kind="candidate_set", seal_intact=None,
                 in_transit_to="deeprhys-chair")
        r = check_custody(record([h]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "custody_in_transit")
        self.assertEqual(r["in_transit"], ["semantic-custody-1"])

    def test_released_not_held_and_needs_release_fields(self):
        h = holding(status="released",
                    released_at="2026-12-24T19:30:00+08:00",
                    released_to="deeprhys-chair")
        r = check_custody(record([h]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "custody_valid")
        self.assertEqual(r["held"], 0)
        bad = holding(status="released")
        r = check_custody(record([bad]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_counts_must_match(self):
        r = check_custody(record([holding()],
                                 declared_held_count=2,
                                 declared_sealed_held_count=1),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_forbidden_and_price_and_future(self):
        r = check_custody(record([holding(seal_key="x")]),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', str(r["errors"]))
        r = check_custody(record([holding()], price=9), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        r = check_custody(record([holding(
            held_since="2026-12-25T18:00:00+08:00",
            last_verified_at="2026-12-25T19:00:00+08:00")]),
            as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")

    def test_transfer_cross_check_holder_agrees(self):
        r = check_custody(record([holding()]),
                          transfer_record=transfer(), as_of=AS_OF)
        self.assertEqual(r["verdict"], "custody_valid")

    def test_transfer_cross_check_holder_disagrees(self):
        # last acknowledged recipient is sentinel; custody claims
        # a different artifact holder via scores-kind swap is
        # pinned-invalid, so disagree on candidate_set instead
        h = holding(artifact_kind="candidate_set", seal_intact=None,
                    holder="deeprhys-chair",
                    access=["deeprhys-chair"])
        t = transfer()
        t["transfers"][0].update(artifact_kind="candidate_set",
                                 to_seat="sentinel")
        del t["transfers"][0]["seal_intact"]
        r = check_custody(record([h]), transfer_record=t,
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("last acknowledged" in e
                            for e in r["errors"]))

    def test_pending_transfer_requires_in_transit(self):
        r = check_custody(record([holding()]),
                          transfer_record=transfer(status="pending"),
                          as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")
        self.assertTrue(any("pending transfer" in e
                            for e in r["errors"]))

    def test_bytes_fixed_per_hash(self):
        old = holding(status="released", artifact_bytes=1,
                      released_at="2026-12-24T17:30:00+08:00",
                      released_to="sentinel",
                      held_since="2026-12-24T16:00:00+08:00")
        r = check_custody(record([old, holding(
            custody_id="semantic-custody-2")]), as_of=AS_OF)
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
