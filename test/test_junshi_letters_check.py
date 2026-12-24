#!/usr/bin/env python3
import copy, hashlib, unittest
from datetime import datetime
import junshi_letters_check as lc_

T0 = "2026-12-24T10:00:00+08:00"
T1 = "2026-12-24T11:00:00+08:00"
T2 = "2026-12-24T12:00:00+08:00"
T3 = "2026-12-24T13:00:00+08:00"
NOW = "2026-12-24T14:00:00+08:00"
H = lambda s: hashlib.sha256(s.encode()).hexdigest()


def letter(lid=1, **kw):
    m = {"letter_id": f"junshi-letter-{lid}",
         "thread_id": "junshi-thread-1", "letter_class": "substance",
         "kind": "question", "seq": lid,
         "subject": f"信件{lid}请回答密封登记问题",
         "body_hash": H(f"body{lid}"), "body_bytes": 256,
         "stage": "seal", "cell": "P1", "sender": "deeprhys-chair",
         "recipient": "liudi-seat", "cc": ["sentinel"], "sent_at": T0,
         "reply_to_letter_id": None, "reply_due_at": T3,
         "unblind_at": None, "contains_answer_key": False,
         "contains_sealed_content": False, "status": "sent",
         "ack_at": None, "ack_by": None, "closed_at": None,
         "closed_by": None, "close_evidence_hash": None,
         "retracted_at": None, "retracted_by": None,
         "retract_reason": None}
    m.update(kw)
    return m


def answer(lid=2, **kw):
    base = {"kind": "answer", "seq": 1, "sender": "liudi-seat",
            "recipient": "deeprhys-chair", "cc": [],
            "reply_to_letter_id": "junshi-letter-1",
            "reply_due_at": None, "sent_at": T1,
            "subject": "回答密封登记问题附证据路径"}
    base.update(kw)
    return letter(lid, **base)


def closed_question(**kw):
    base = {"status": "closed", "ack_at": T1, "ack_by": "liudi-seat",
            "closed_at": T2, "closed_by": "liudi-seat",
            "close_evidence_hash": H("evidence")}
    base.update(kw)
    return letter(**base)


def reg(num=1, letters=None, declared=T2):
    letters = letters if letters is not None else [letter()]
    d = datetime.fromisoformat(declared)
    answered = {m["reply_to_letter_id"] for m in letters
                if m["kind"] == "answer" and m["status"] != "retracted"}
    counts = {"total": len(letters),
              "substance": sum(m["letter_class"] == "substance"
                               for m in letters),
              "heartbeat": sum(m["letter_class"] == "heartbeat"
                               for m in letters),
              "sent": sum(m["status"] == "sent" for m in letters),
              "acknowledged": sum(m["status"] == "acknowledged"
                                  for m in letters),
              "closed": sum(m["status"] == "closed" for m in letters),
              "retracted": sum(m["status"] == "retracted"
                               for m in letters),
              "unanswered": sum(m["kind"] == "question"
                                and m["status"] != "retracted"
                                and m["letter_id"] not in answered
                                for m in letters),
              "overdue": sum(bool(m["status"] in ("sent", "acknowledged")
                             and m["reply_due_at"]
                             and datetime.fromisoformat(
                                 m["reply_due_at"]) < d)
                             for m in letters)}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-letters-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "letters": letters, "declared_counts": counts,
         "true_number": "0/31", "price": None}
    r["registry_hash"] = lc_.registry_digest(r)
    return r


def hist(regs):
    return {"set_id": "junshi-blind-v2", "registries": regs,
            "true_number": "0/31", "price": None}


class LettersHistory(unittest.TestCase):
    def v(self, payload):
        return lc_.validate(payload, as_of=NOW)

    def test_none_hold(self):
        r = self.v(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["flips_true_number"])

    def test_question_unanswered_pending(self):
        r = self.v(hist([reg()]))
        self.assertEqual(r["status"], "PENDING_LETTERS_HISTORY")
        self.assertEqual(r["unanswered"], ["junshi-letter-1"])
        self.assertEqual(r["pending"], ["junshi-letter-1"])

    def test_answered_and_closed_valid(self):
        q = closed_question()
        a = answer(status="acknowledged", ack_at=T2,
                   ack_by="deeprhys-chair")
        r = self.v(hist([reg(letters=[q, a])]))
        self.assertEqual(r["status"], "PENDING_LETTERS_HISTORY")
        self.assertEqual(r["unanswered"], [])
        a2 = answer(status="closed", ack_at=T2,
                    ack_by="deeprhys-chair", closed_at=T3,
                    closed_by="deeprhys-chair",
                    close_evidence_hash=H("close2"))
        r = self.v(hist([reg(letters=[q, a2], declared=T3)]))
        self.assertEqual(r["status"], "VALID_LETTERS_HISTORY", r)
        self.assertEqual(r["letters"], 2)

    def test_heartbeat_separate_numbering(self):
        hb = letter(2, letter_class="heartbeat", kind="heartbeat",
                    seq=1, sender="liudi-seat",
                    recipient="deeprhys-chair", cc=[],
                    reply_due_at=None, subject="心跳线程在制六条")
        r = self.v(hist([reg(letters=[letter(), hb])]))
        self.assertNotEqual(r["status"], "INVALID", r)
        self.assertEqual(r["heartbeat"], 1)
        bad = dict(hb, seq=2)
        r = self.v(hist([reg(letters=[letter(), bad])]))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("seq" in e for e in r["errors"]))

    def test_seq_gap_missing_letter(self):
        r = self.v(hist([reg(letters=[letter(seq=2)])]))
        self.assertEqual(r["status"], "INVALID")

    def test_pipeline_leak_rejected(self):
        r = self.v(hist([reg(letters=[letter(
            recipient="junshi-pipeline", cc=[])])]))
        self.assertEqual(r["status"], "INVALID")
        ok = letter(recipient="junshi-pipeline", cc=[], unblind_at=T0)
        r = self.v(hist([reg(letters=[ok])]))
        self.assertNotEqual(r["status"], "INVALID", r)

    def test_answer_key_flag_rejected(self):
        r = self.v(hist([reg(letters=[letter(
            contains_answer_key=True)])]))
        self.assertEqual(r["status"], "INVALID")

    def test_order_only_chair(self):
        bad = letter(kind="order", sender="liudi-seat",
                     recipient="deeprhys-chair", cc=[])
        self.assertEqual(self.v(hist([reg(letters=[bad])]))["status"],
                         "INVALID")

    def test_answer_must_reply_question_same_thread(self):
        q = letter(kind="report", reply_due_at=None)
        r = self.v(hist([reg(letters=[q, answer()])]))
        self.assertEqual(r["status"], "INVALID")
        r = self.v(hist([reg(letters=[
            letter(), answer(thread_id="junshi-thread-9")])]))
        self.assertEqual(r["status"], "INVALID")
        r = self.v(hist([reg(letters=[
            letter(), answer(sender="sentinel")])]))
        self.assertEqual(r["status"], "INVALID")

    def test_self_ack_rejected(self):
        bad = letter(status="acknowledged", ack_at=T1,
                     ack_by="deeprhys-chair")
        self.assertEqual(self.v(hist([reg(letters=[bad])]))["status"],
                         "INVALID")

    def test_overdue_question_named(self):
        r = self.v(hist([reg(declared="2026-12-24T13:30:00+08:00")]))
        self.assertEqual(r["overdue"], ["junshi-letter-1"])

    def test_history_disappear_and_overwrite_rejected(self):
        r1 = reg()
        r2 = reg(num=2, letters=[answer()], declared=T3)
        self.assertEqual(self.v(hist([r1, r2]))["status"], "INVALID")
        changed = letter(subject="改过的主题不许覆盖原信")
        r2 = reg(num=2, letters=[changed], declared=T3)
        res = self.v(hist([r1, r2]))
        self.assertEqual(res["status"], "INVALID")
        self.assertTrue(any("subject changed" in e
                            for e in res["errors"]))

    def test_history_forward_and_receipt_immutable(self):
        r1 = reg(letters=[letter(status="acknowledged", ack_at=T1,
                                 ack_by="liudi-seat")])
        r2 = reg(num=2, letters=[closed_question()], declared=T3)
        self.assertNotEqual(self.v(hist([r1, r2]))["status"], "INVALID")
        back = reg(num=2, letters=[letter()], declared=T3)
        self.assertEqual(self.v(hist([r1, back]))["status"], "INVALID")
        rew = reg(num=2, letters=[letter(
            status="acknowledged", ack_at=T2, ack_by="liudi-seat")],
            declared=T3)
        self.assertEqual(self.v(hist([r1, rew]))["status"], "INVALID")

    def test_counts_and_hash_tamper_rejected(self):
        r = reg()
        r["declared_counts"] = dict(r["declared_counts"], total=9)
        r["registry_hash"] = lc_.registry_digest(r)
        self.assertEqual(self.v(hist([r]))["status"], "INVALID")
        r = reg()
        r["registry_hash"] = H("tampered")
        self.assertEqual(self.v(hist([r]))["status"], "INVALID")

    def test_synthetic_price_credential_rejected(self):
        p = hist([reg()])
        p["synthetic"] = True
        self.assertEqual(self.v(p)["status"], "INVALID")
        p = hist([reg()])
        p["price"] = 1
        self.assertEqual(self.v(p)["status"], "INVALID")
        bad = letter()
        bad["api_key"] = "x"
        r = reg(letters=[bad])
        self.assertEqual(self.v(hist([r]))["status"], "INVALID")

    def test_retracted_question_not_unanswered(self):
        q = letter(status="retracted", retracted_at=T1,
                   retracted_by="deeprhys-chair",
                   retract_reason="问题已由新信替代撤回留痕")
        r = self.v(hist([reg(letters=[q])]))
        self.assertEqual(r["status"], "VALID_LETTERS_HISTORY", r)
        self.assertEqual(r["unanswered"], [])


if __name__ == "__main__":
    unittest.main()
