#!/usr/bin/env python3
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from letters_check import check_letters, letters_hash


def h(text):
    return hashlib.sha256(text.encode()).hexdigest()


def letter(**kw):
    base = {
        "letter_id": "semantic-letter-1",
        "from_seat": "deeprhys-chair",
        "to_seat": "liudi-seat",
        "subject": "采集窗开启令",
        "body": "第二采集窗开启，请按封存清单执行并回执。",
        "body_hash": h("body-1"),
        "kind": "order",
        "reply_to": None,
        "contains_sealed_answer": False,
        "contains_credential": False,
        "sent_at": "2026-12-24T10:00:00+08:00",
        "status": "sent",
    }
    base.update(kw)
    return base


def reply(**kw):
    base = letter(
        letter_id="semantic-letter-2",
        from_seat="liudi-seat", to_seat="deeprhys-chair",
        subject="采集窗开启回执", body="已收到，正在执行。",
        body_hash=h("body-2"), kind="receipt",
        reply_to="semantic-letter-1",
        sent_at="2026-12-24T11:00:00+08:00")
    base.update(kw)
    return base


def record(letters, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "letters": letters}
    rec.update(kw)
    return rec


class LettersCheckTest(unittest.TestCase):
    def test_valid_sent(self):
        r = check_letters(record([letter()]))
        self.assertEqual(r["verdict"], "letters_valid")
        self.assertFalse(r["flips_true_number"])

    def test_empty_honest(self):
        self.assertEqual(check_letters(None)["verdict"],
                         "no_letters_record")
        self.assertEqual(check_letters(record([]))["verdict"],
                         "no_letters_record")

    def test_synthetic_not_counted(self):
        r = check_letters(record([letter()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_letter_to_self_and_unknown_seat(self):
        self.assertEqual(
            check_letters(record(
                [letter(to_seat="deeprhys-chair")]))["verdict"],
            "invalid")
        self.assertEqual(
            check_letters(record(
                [letter(to_seat="nobody")]))["verdict"],
            "invalid")

    def test_cc_repeats_party_rejected(self):
        r = check_letters(record([letter(cc=["liudi-seat"])]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_letters(record([letter(cc=["sentinel"])]))
        self.assertEqual(r["verdict"], "letters_valid")

    def test_ruling_sender_restricted(self):
        r = check_letters(record([letter(
            kind="ruling", from_seat="liudi-seat",
            to_seat="deeprhys-chair")]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_letters(record([letter(kind="ruling")]))
        self.assertEqual(r["verdict"], "letters_valid")

    def test_reply_chain_valid_and_replied(self):
        first = letter(status="replied",
                       received_by="liudi-seat",
                       received_at="2026-12-24T10:30:00+08:00")
        r = check_letters(record([first, reply()]))
        self.assertEqual(r["verdict"], "letters_valid")
        self.assertEqual(r["replied"], 1)

    def test_replied_without_reply_letter_rejected(self):
        first = letter(status="replied",
                       received_by="liudi-seat",
                       received_at="2026-12-24T10:30:00+08:00")
        r = check_letters(record([first]))
        self.assertEqual(r["verdict"], "invalid")

    def test_reply_must_reverse_direction(self):
        bad = reply(from_seat="deeprhys-chair",
                    to_seat="liudi-seat")
        r = check_letters(record([letter(), bad]))
        self.assertEqual(r["verdict"], "invalid")

    def test_reply_to_missing_or_future_rejected(self):
        r = check_letters(record(
            [letter(reply_to="semantic-letter-9")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_received_fields_and_order(self):
        ok = letter(status="received", received_by="liudi-seat",
                    received_at="2026-12-24T10:30:00+08:00")
        self.assertEqual(check_letters(record([ok]))["verdict"],
                         "letters_valid")
        bad = letter(status="received", received_by="sentinel",
                     received_at="2026-12-24T09:00:00+08:00")
        self.assertEqual(check_letters(record([bad]))["verdict"],
                         "invalid")
        sent_with_receipt = letter(
            received_by="liudi-seat",
            received_at="2026-12-24T10:30:00+08:00")
        self.assertEqual(
            check_letters(record([sent_with_receipt]))["verdict"],
            "invalid")

    def test_closed_needs_note_party_and_order(self):
        ok = letter(status="closed", received_by="liudi-seat",
                    received_at="2026-12-24T10:30:00+08:00",
                    closure_note="执行完毕，证据已入册。",
                    closed_by="deeprhys-chair",
                    closed_at="2026-12-24T12:00:00+08:00")
        self.assertEqual(check_letters(record([ok]))["verdict"],
                         "letters_valid")
        bad = dict(ok, closed_by="sentinel")
        self.assertEqual(check_letters(record([bad]))["verdict"],
                         "invalid")

    def test_withdrawn_only_before_receipt(self):
        ok = letter(status="withdrawn",
                    withdraw_reason="发错窗口，撤回重发。",
                    withdrawn_at="2026-12-24T10:10:00+08:00")
        self.assertEqual(check_letters(record([ok]))["verdict"],
                         "letters_valid")
        bad = dict(ok, received_by="liudi-seat",
                   received_at="2026-12-24T10:05:00+08:00")
        self.assertEqual(check_letters(record([bad]))["verdict"],
                         "invalid")

    def test_duplicate_subject_and_body_hash(self):
        dup_subject = reply(subject="采集窗开启令")
        self.assertEqual(
            check_letters(record([letter(), dup_subject]))
            ["verdict"], "invalid")
        dup_hash = reply(body_hash=h("body-1"))
        self.assertEqual(
            check_letters(record([letter(), dup_hash]))
            ["verdict"], "invalid")

    def test_side_channel_and_forbidden_rejected(self):
        r = check_letters(record(
            [letter(contains_sealed_answer=True)]))
        self.assertEqual(r["verdict"], "invalid")
        r = check_letters(record([letter(api_key="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn("x", " ".join(r["errors"]))

    def test_declared_counts_and_hash(self):
        letters = [letter(), reply()]
        ok = record(letters, declared_total=2,
                    declared_sent=2, declared_replied=0,
                    letters_hash=letters_hash(letters))
        self.assertEqual(check_letters(ok)["verdict"],
                         "letters_valid")
        bad = record(letters, declared_total=1)
        self.assertEqual(check_letters(bad)["verdict"], "invalid")
        bad = record(letters, letters_hash=h("other"))
        self.assertEqual(check_letters(bad)["verdict"], "invalid")

    def test_stale_unanswered_named(self):
        r = check_letters(record([letter()]),
                          as_of="2027-01-20")
        self.assertEqual(r["verdict"], "letters_valid")
        self.assertEqual(r["stale_ids"], ["semantic-letter-1"])

    def test_future_and_price_rejected(self):
        r = check_letters(record([letter()]),
                          as_of="2026-12-01")
        self.assertEqual(r["verdict"], "invalid")
        r = check_letters(record([letter()], price=10))
        self.assertEqual(r["verdict"], "invalid")


if __name__ == "__main__":
    unittest.main()
