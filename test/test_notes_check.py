import unittest

from notes_check import check_notes, notes_hash

AS_OF = "2026-12-24"


def note(n, body=None, **kw):
    d = {"note_id": f"semantic-note-{n}",
         "body": body or f"observed rerank tie case {n}",
         "category": "observation", "author": "liudi-seat",
         "created_at": f"2026-12-2{n}T10:00:00+08:00",
         "visibility": "internal", "status": "active",
         "contains_sealed_answer": False,
         "contains_credential": False}
    d.update(kw)
    return d


def record(notes, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "notes": notes}
    rec.update(kw)
    return rec


class NotesCheckTest(unittest.TestCase):
    def test_valid_register_counts_and_hash(self):
        notes = [note(1, status="superseded",
                      superseded_by="semantic-note-2"),
                 note(2, category="decision",
                      author="deeprhys-chair",
                      target_stage="sealed"),
                 note(3, status="retracted",
                      retract_reason="wrong corpus slice named",
                      retracted_at="2026-12-23T12:00:00+08:00")]
        out = check_notes(record(
            notes, declared_total=3, declared_active=1,
            declared_superseded=1, declared_retracted=1,
            notes_hash=notes_hash(notes)), as_of=AS_OF)
        self.assertEqual(out["verdict"], "notes_valid", out)
        self.assertEqual(out["active"], 1)
        self.assertFalse(out["flips_true_number"])
        self.assertEqual(out["true_number"], "0/68")

    def test_empty_and_none_honest(self):
        for rec in (None, record([]), {"notes": []}):
            out = check_notes(rec)
            self.assertEqual(out["verdict"], "no_notes_record")
            self.assertEqual(out["notes"], 0)

    def test_synthetic_and_price_and_flip_claim(self):
        self.assertEqual(check_notes(
            {"synthetic": True, "notes": [note(1)]})["verdict"],
            "synthetic_not_counted")
        self.assertEqual(check_notes(
            record([note(1)], price=5))["verdict"], "invalid")
        self.assertEqual(check_notes(
            record([note(1)], flips_true_number=True))["verdict"],
            "invalid")

    def test_sealed_or_credential_side_channel_rejected(self):
        for kw in ({"contains_sealed_answer": True},
                   {"contains_credential": True},
                   {"sealed_answer": "x"}):
            n = note(1)
            n.update(kw)
            if "contains_sealed_answer" not in kw and \
                    "contains_credential" not in kw:
                pass
            self.assertEqual(
                check_notes(record([n]))["verdict"], "invalid", kw)
        n = note(1)
        del n["contains_sealed_answer"]
        self.assertEqual(check_notes(record([n]))["verdict"],
                         "invalid")

    def test_decision_author_gate(self):
        out = check_notes(record([
            note(1, category="decision", author="liudi-seat")]))
        self.assertEqual(out["verdict"], "invalid")
        out = check_notes(record([
            note(1, category="decision",
                 author="user-helmsman")]))
        self.assertEqual(out["verdict"], "notes_valid")

    def test_public_risk_question_rejected(self):
        for cat in ("risk", "question"):
            out = check_notes(record([
                note(1, category=cat, visibility="public")]))
            self.assertEqual(out["verdict"], "invalid", cat)
        out = check_notes(record([
            note(1, category="observation",
                 visibility="public")]))
        self.assertEqual(out["verdict"], "notes_valid")

    def test_duplicate_id_body_and_order(self):
        self.assertEqual(check_notes(record(
            [note(1), note(1, body="other body here")])
        )["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            [note(1, body="same body"), note(2, body="Same  body")])
        )["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            [note(2), note(1, body="earlier id later")])
        )["verdict"], "invalid")

    def test_placeholder_and_unknown_fields(self):
        self.assertEqual(check_notes(record(
            [note(1, body="待补")]))["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            [note(1, category="memo")]))["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            [note(1, author="nobody")]))["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            [note(1, target_stage="outer_space")])
        )["verdict"], "invalid")

    def test_supersede_rules(self):
        # dangling target
        self.assertEqual(check_notes(record([
            note(1, status="superseded",
                 superseded_by="semantic-note-9")])
        )["verdict"], "invalid")
        # superseded by earlier note
        self.assertEqual(check_notes(record([
            note(1), note(2, status="superseded",
                          superseded_by="semantic-note-1")])
        )["verdict"], "invalid")
        # active carrying supersede field
        self.assertEqual(check_notes(record([
            note(1, superseded_by="semantic-note-2"), note(2)])
        )["verdict"], "invalid")
        # valid chain 1 -> 2 -> 3
        out = check_notes(record([
            note(1, status="superseded",
                 superseded_by="semantic-note-2"),
            note(2, status="superseded",
                 superseded_by="semantic-note-3"),
            note(3)]))
        self.assertEqual(out["verdict"], "notes_valid", out)

    def test_retracted_rules(self):
        self.assertEqual(check_notes(record([
            note(1, status="retracted")]))["verdict"], "invalid")
        self.assertEqual(check_notes(record([
            note(1, status="retracted",
                 retract_reason="named wrong slice",
                 retracted_at="2026-12-21T09:00:00+08:00")])
        )["verdict"], "invalid")  # before created_at

    def test_declared_counts_and_hash_tamper(self):
        notes = [note(1)]
        self.assertEqual(check_notes(record(
            notes, declared_total=2))["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            notes, declared_active=True))["verdict"], "invalid")
        self.assertEqual(check_notes(record(
            notes, notes_hash="0" * 64))["verdict"], "invalid")

    def test_future_and_naive_timestamp(self):
        self.assertEqual(check_notes(record([
            note(1, created_at="2026-12-25T10:00:00+08:00")]),
            as_of=AS_OF)["verdict"], "invalid")
        self.assertEqual(check_notes(record([
            note(1, created_at="2026-12-21T10:00:00")])
        )["verdict"], "invalid")

    def test_credential_field_not_echoed(self):
        n = note(1)
        n["api_key"] = "should-not-appear"
        out = check_notes(record([n]))
        self.assertEqual(out["verdict"], "invalid")
        self.assertNotIn("should-not-appear", str(out))


if __name__ == "__main__":
    unittest.main()
