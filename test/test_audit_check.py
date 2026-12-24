#!/usr/bin/env python3
import hashlib
import unittest

from audit_check import (ACTIONS, GENESIS, check_audit,
                         event_digest, register_digest)


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def make_events(specs):
    events = []
    prev = GENESIS
    for index, (at, actor, action) in enumerate(specs):
        event = {"seq": index + 1, "at": at, "actor": actor,
                 "action": action,
                 "subject_sha256": h(f"subject-{index}"),
                 "prev_event_hash": prev}
        event["event_hash"] = event_digest(event)
        prev = event["event_hash"]
        events.append(event)
    return events


SPECS = [("2026-12-24T09:00:00+08:00", "liudi-seat", "collect"),
         ("2026-12-24T10:00:00+08:00", "sentinel", "seal"),
         ("2026-12-24T11:00:00+08:00", "deeprhys-chair", "judge")]


def record(specs=None, expected=None, **over):
    events = make_events(SPECS if specs is None else specs)
    counts = {action: 0 for action in ACTIONS}
    for event in events:
        if event["action"] in counts:
            counts[event["action"]] += 1
    expected = expected or ["collect", "seal", "judge"]
    absent = [a for a in expected if counts[a] == 0]
    rec = {
        "audit_id": "semantic-audit-20261224",
        "item": "semantic_contrast100",
        "period_start": "2026-12-24T00:00:00+08:00",
        "period_end": "2026-12-24T23:59:59+08:00",
        "auditor": "55b-backup",
        "audited_at": "2026-12-25T09:00:00+08:00",
        "expected_actions": expected,
        "events": events,
        "declared_counts": counts,
        "declared_head_hash": events[-1]["event_hash"]
        if events else GENESIS,
        "claim_chain_intact": True,
        "next_step": "collect_missing_events" if absent
        else "continue_to_next_gate",
        "claim_lit": False,
        "claim_true_number_flipped": False,
        "claim_sellable": False,
        "price": None,
        "synthetic": False,
    }
    rec.update(over)
    rec["register_hash"] = register_digest(rec)
    return rec


def rehash(rec):
    rec["register_hash"] = register_digest(rec)
    return rec


class AuditCheckTest(unittest.TestCase):
    def test_valid_complete(self):
        out = check_audit(record())
        self.assertEqual(out["verdict"], "audit_valid")
        self.assertTrue(out["chain_intact"])
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")
        self.assertEqual(out["contrast"], "0/100")

    def test_no_audit_is_honest(self):
        self.assertEqual(check_audit(None)["verdict"], "no_audit")

    def test_missing_expected_action_is_gap(self):
        out = check_audit(record(expected=["collect", "publish"]))
        self.assertEqual(out["verdict"], "audit_gaps")
        self.assertTrue(any("publish" in g for g in out["gaps"]))

    def test_deleted_event_breaks_chain(self):
        rec = record()
        del rec["events"][1]
        out = check_audit(rehash(rec))
        self.assertEqual(out["verdict"], "audit_invalid")
        self.assertFalse(out["chain_intact"])

    def test_edited_event_hash_named(self):
        rec = record()
        rec["events"][0]["actor"] = "sentinel"
        out = check_audit(rehash(rec))
        self.assertTrue(any("event_hash" in e
                            for e in out["errors"]))

    def test_sequence_gap_rejected(self):
        rec = record()
        rec["events"][2]["seq"] = 9
        rec["events"][2]["event_hash"] = event_digest(
            rec["events"][2])
        rec["declared_head_hash"] = rec["events"][2]["event_hash"]
        out = check_audit(rehash(rec))
        self.assertTrue(any("seq" in e for e in out["errors"]))

    def test_backwards_time_rejected(self):
        specs = [SPECS[1], SPECS[0], SPECS[2]]
        out = check_audit(record(specs=specs))
        self.assertTrue(any("backwards" in e
                            for e in out["errors"]))

    def test_event_outside_period_rejected(self):
        specs = [("2026-12-26T09:00:00+08:00", "liudi-seat",
                  "collect")] + SPECS[1:]
        out = check_audit(record(specs=specs))
        self.assertTrue(any("after the period" in e
                            for e in out["errors"]))

    def test_self_audit_rejected(self):
        out = check_audit(record(auditor="liudi-seat"))
        self.assertTrue(any("self-audit" in e
                            for e in out["errors"]))

    def test_unknown_action_rejected(self):
        specs = [("2026-12-24T09:00:00+08:00", "liudi-seat",
                  "delete")] + SPECS[1:]
        rec = record(specs=specs)
        out = check_audit(rec)
        self.assertTrue(any("pinned audit action" in e
                            for e in out["errors"]))

    def test_counts_drift_rejected(self):
        rec = record()
        rec["declared_counts"]["collect"] = 5
        out = check_audit(rehash(rec))
        self.assertTrue(any("declared_counts" in e
                            for e in out["errors"]))

    def test_head_drift_rejected(self):
        out = check_audit(record(declared_head_hash=h("other")))
        self.assertTrue(any("declared_head_hash" in e
                            for e in out["errors"]))

    def test_chain_claim_must_match(self):
        out = check_audit(record(claim_chain_intact=False))
        self.assertTrue(any("claim_chain_intact" in e
                            for e in out["errors"]))

    def test_subject_reuse_rejected(self):
        rec = record()
        rec["events"][1]["subject_sha256"] = \
            rec["events"][0]["subject_sha256"]
        for i in (1, 2):
            if i == 2:
                rec["events"][i]["prev_event_hash"] = \
                    rec["events"][1]["event_hash"]
            rec["events"][i]["event_hash"] = event_digest(
                rec["events"][i])
        rec["declared_head_hash"] = rec["events"][2]["event_hash"]
        out = check_audit(rehash(rec))
        self.assertTrue(any("reused" in e for e in out["errors"]))

    def test_forbidden_plaintext_field_rejected(self):
        rec = record()
        rec["events"][0]["gold_text"] = "x"
        out = check_audit(rehash(rec))
        self.assertTrue(any("forbidden" in e
                            for e in out["errors"]))

    def test_overclaim_and_price_rejected(self):
        out = check_audit(record(claim_sellable=True, price=9))
        self.assertTrue(any("overclaim" in e
                            for e in out["errors"]))
        self.assertTrue(any("price" in e for e in out["errors"]))

    def test_synthetic_never_counts(self):
        out = check_audit(record(synthetic=True))
        self.assertEqual(out["verdict"], "audit_invalid")

    def test_stale_audit_named(self):
        out = check_audit(record(),
                          as_of="2027-02-15T09:00:00+08:00")
        self.assertEqual(out["verdict"], "audit_stale")

    def test_audit_before_period_end_rejected(self):
        out = check_audit(record(
            audited_at="2026-12-24T12:00:00+08:00"))
        self.assertTrue(any("unfinished" in e
                            for e in out["errors"]))

    def test_register_hash_tamper_rejected(self):
        rec = record()
        rec["auditor"] = "sentinel"
        out = check_audit(rec)
        self.assertTrue(any("register_hash" in e
                            for e in out["errors"]))


if __name__ == "__main__":
    unittest.main()
