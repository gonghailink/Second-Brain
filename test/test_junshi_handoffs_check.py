#!/usr/bin/env python3
import hashlib, unittest

import junshi_handoffs_check as jh

DECLARED = "2026-12-24T22:00:00+08:00"


def h(s):
    return hashlib.sha256(s.encode()).hexdigest()


def handoff(n, **kw):
    x = {"handoff_id": f"junshi-handoff-{n}",
         "title": f"handoff artifact number {n}",
         "artifact_kind": "evidence",
         "from_seat": "liudi-seat", "to_seat": "deeprhys-chair",
         "handed_at": f"2026-12-24T{10 + n}:00:00+08:00",
         "artifact_hash": h(f"art-{n}"), "status": "accepted",
         "ack_at": f"2026-12-24T{10 + n}:30:00+08:00",
         "ack_by": "deeprhys-chair", "reason": None,
         "contains_answer_key": False,
         "contains_sealed_content": False}
    x.update(kw)
    return x


def registry(xs, **kw):
    counts = {"total": len(xs)}
    for s in jh.STATUSES:
        counts[s] = sum(1 for x in xs if x.get("status") == s)
    counts["overdue_unacked"] = kw.pop("overdue_unacked", 0)
    reg = {"set_id": "junshi-blind-v2",
           "registry_id": "junshi-blind-v2-handoffs-1",
           "declared_at": DECLARED,
           "declared_by": "deeprhys-chair",
           "handoffs": xs, "declared_counts": counts,
           "true_number": "0/31", "price": None,
           "synthetic": False, "flips_true_number": False,
           "lights_lit": 0}
    reg.update(kw)
    reg["registry_hash"] = jh.registry_digest(reg)
    return reg


class TestHandoffs(unittest.TestCase):
    def test_valid_accepted(self):
        reg = registry([handoff(1), handoff(2)])
        r = jh.check_registry(reg)
        self.assertEqual(r["status"], "valid", r["errors"])
        self.assertFalse(r["flips_true_number"])
        self.assertIsNone(r["price"])
        self.assertEqual(r["lights_lit"], 0)
        self.assertEqual(r["true_number"], "0/31")

    def test_offered_pending_and_overdue(self):
        x = handoff(1, status="offered", ack_at=None, ack_by=None,
                    handed_at="2026-12-20T10:00:00+08:00")
        r = jh.check_registry(registry([x], overdue_unacked=1))
        self.assertEqual(r["status"], "pending")
        self.assertEqual(r["pending"], ["junshi-handoff-1"])
        self.assertEqual(r["overdue_unacked"], ["junshi-handoff-1"])

    def test_offered_must_not_carry_ack(self):
        x = handoff(1, status="offered")
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("must not carry ack" in e
                            for e in r["errors"]))

    def test_ack_by_must_be_receiver(self):
        x = handoff(1, ack_by="liudi-seat")
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("ack_by must be to_seat" in e
                            for e in r["errors"]))

    def test_ack_before_handed(self):
        x = handoff(1, ack_at="2026-12-24T09:00:00+08:00")
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("ack_at before" in e
                            for e in r["errors"]))

    def test_self_handoff_and_unknown_seat(self):
        r = jh.check_registry(registry(
            [handoff(1, to_seat="liudi-seat",
                     ack_by="liudi-seat")]))
        self.assertTrue(any("to itself" in e for e in r["errors"]))
        r2 = jh.check_registry(registry(
            [handoff(1, from_seat="stranger")]))
        self.assertTrue(any("from_seat" in e for e in r2["errors"]))

    def test_kind_from_owner(self):
        x = handoff(1, artifact_kind="questions",
                    from_seat="deeprhys-chair")
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("only from liudi-seat" in e
                            for e in r["errors"]))
        x2 = handoff(1, artifact_kind="answers",
                     from_seat="junshi-pipeline")
        self.assertEqual(
            jh.check_registry(registry([x2]))["status"], "valid")

    def test_no_leak_to_pipeline(self):
        x = handoff(1, artifact_kind="seal",
                    from_seat="sentinel",
                    to_seat="junshi-pipeline",
                    ack_by="junshi-pipeline")
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("never to junshi-pipeline" in e
                            for e in r["errors"]))

    def test_answer_key_flags_must_be_false(self):
        for kw in ({"contains_answer_key": True},
                   {"contains_sealed_content": True},
                   {"contains_answer_key": None}):
            r = jh.check_registry(registry([handoff(1, **kw)]))
            self.assertEqual(r["status"], "invalid", kw)

    def test_duplicate_id_title_hash(self):
        r = jh.check_registry(registry([handoff(1), handoff(1)]))
        self.assertTrue(any("duplicate handoff_id" in e
                            for e in r["errors"]))
        self.assertTrue(any("duplicate title" in e
                            for e in r["errors"]))
        self.assertTrue(any("duplicate artifact_hash" in e
                            for e in r["errors"]))

    def test_id_and_time_order(self):
        r = jh.check_registry(registry([handoff(2), handoff(1)]))
        self.assertTrue(any("not increasing" in e
                            for e in r["errors"]))
        self.assertTrue(any("out of order" in e
                            for e in r["errors"]))

    def test_rejected_returned_need_reason(self):
        xs = [handoff(1, status="rejected"),
              handoff(2, status="returned", reason="todo")]
        r = jh.check_registry(registry(xs))
        self.assertTrue(any("rejected needs" in e
                            for e in r["errors"]))
        self.assertTrue(any("returned needs" in e
                            for e in r["errors"]))
        ok = handoff(1, status="returned",
                     reason="hash mismatch with manifest")
        self.assertEqual(
            jh.check_registry(registry([ok]))["status"], "valid")

    def test_accepted_no_reason_and_bad_hash(self):
        r = jh.check_registry(registry(
            [handoff(1, reason="looks fine to me")]))
        self.assertTrue(any("accepted must not" in e
                            for e in r["errors"]))
        r2 = jh.check_registry(registry(
            [handoff(1, artifact_hash="not-a-hash")]))
        self.assertTrue(any("artifact_hash" in e
                            for e in r2["errors"]))

    def test_lights_price_flips_synthetic(self):
        for kw in ({"lights_lit": 1}, {"price": 9},
                   {"flips_true_number": True}, {"synthetic": True},
                   {"true_number": "1/31"}):
            r = jh.check_registry(registry([handoff(1)], **kw))
            self.assertEqual(r["status"], "invalid", kw)

    def test_credential_field_rejected_no_echo(self):
        x = handoff(1)
        x["api_key"] = "should-not-echo"
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("credential" in e for e in r["errors"]))
        self.assertNotIn("should-not-echo", str(r))

    def test_counts_bool_and_hash_tamper(self):
        reg = registry([handoff(1)])
        reg["declared_counts"]["accepted"] = True
        reg["registry_hash"] = jh.registry_digest(reg)
        r = jh.check_registry(reg)
        self.assertTrue(any("must be int" in e for e in r["errors"]))
        reg2 = registry([handoff(1)])
        reg2["handoffs"][0]["title"] = "tampered title here"
        r2 = jh.check_registry(reg2)
        self.assertTrue(any("registry_hash" in e
                            for e in r2["errors"]))

    def test_unknown_field_and_empty(self):
        x = handoff(1)
        x["surprise"] = 1
        r = jh.check_registry(registry([x]))
        self.assertTrue(any("unknown fields" in e
                            for e in r["errors"]))
        r2 = jh.check_registry(registry([]))
        self.assertTrue(any("non-empty" in e for e in r2["errors"]))

    def test_dry_run_hold(self):
        self.assertEqual(jh.main([]), 1)


if __name__ == "__main__":
    unittest.main()
