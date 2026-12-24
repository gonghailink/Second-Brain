#!/usr/bin/env python3
import copy
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from memos_check import check_memos, memos_hash


def memo(**kw):
    base = {
        "memo_id": "semantic-memo-1",
        "from_seat": "deeprhys-chair",
        "to_seat": "liudi-seat",
        "subject": "采集窗开启通知",
        "body": "第二采集窗开启，请按封存清单执行。",
        "kind": "instruction",
        "priority": "normal",
        "ack_required": True,
        "contains_sealed_answer": False,
        "contains_credential": False,
        "sent_at": "2026-12-24T10:00:00+08:00",
        "status": "sent",
    }
    base.update(kw)
    return base


def record(memos, **kw):
    rec = {"item": "semantic_contrast100", "price": None,
           "memos": memos}
    rec.update(kw)
    return rec


class MemosCheckTest(unittest.TestCase):
    def test_valid_sent(self):
        r = check_memos(record([memo()]))
        self.assertEqual(r["verdict"], "memos_valid")
        self.assertFalse(r["flips_true_number"])

    def test_empty_honest(self):
        self.assertEqual(check_memos(None)["verdict"],
                         "no_memos_record")
        self.assertEqual(check_memos(record([]))["verdict"],
                         "no_memos_record")

    def test_synthetic_not_counted(self):
        r = check_memos(record([memo()], synthetic=True))
        self.assertEqual(r["verdict"], "synthetic_not_counted")

    def test_memo_to_self_rejected(self):
        r = check_memos(record([memo(to_seat="deeprhys-chair")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_unknown_seat_rejected(self):
        r = check_memos(record([memo(to_seat="nobody")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_urgent_must_require_ack(self):
        r = check_memos(record([memo(priority="urgent",
                                     ack_required=False)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_ack_by_must_be_recipient(self):
        r = check_memos(record([memo(
            status="acknowledged", ack_by="sentinel",
            ack_at="2026-12-24T11:00:00+08:00")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_acknowledged_valid(self):
        r = check_memos(record([memo(
            status="acknowledged", ack_by="liudi-seat",
            ack_at="2026-12-24T11:00:00+08:00")]))
        self.assertEqual(r["verdict"], "memos_valid")
        self.assertEqual(r["acknowledged"], 1)

    def test_acted_needs_ack_first(self):
        r = check_memos(record([memo(
            status="acted", ack_by="liudi-seat",
            ack_at="2026-12-24T12:00:00+08:00",
            action_ref="batch-7",
            acted_at="2026-12-24T11:00:00+08:00")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_acted_valid(self):
        r = check_memos(record([memo(
            status="acted", ack_by="liudi-seat",
            ack_at="2026-12-24T11:00:00+08:00",
            action_ref="batch-7",
            acted_at="2026-12-24T12:00:00+08:00")]))
        self.assertEqual(r["verdict"], "memos_valid")

    def test_withdrawn_after_ack_rejected(self):
        r = check_memos(record([memo(
            status="withdrawn", ack_by="liudi-seat",
            ack_at="2026-12-24T11:00:00+08:00",
            withdraw_reason="发错窗口",
            withdrawn_at="2026-12-24T12:00:00+08:00")]))
        self.assertEqual(r["verdict"], "invalid")

    def test_withdrawn_before_ack_valid(self):
        r = check_memos(record([memo(
            status="withdrawn", withdraw_reason="发错窗口",
            withdrawn_at="2026-12-24T12:00:00+08:00")]))
        self.assertEqual(r["verdict"], "memos_valid")

    def test_sealed_flag_must_be_false(self):
        r = check_memos(record([memo(
            contains_sealed_answer=True)]))
        self.assertEqual(r["verdict"], "invalid")

    def test_duplicate_subject_rejected(self):
        m2 = memo(memo_id="semantic-memo-2",
                  sent_at="2026-12-24T11:00:00+08:00")
        r = check_memos(record([memo(), m2]))
        self.assertEqual(r["verdict"], "invalid")

    def test_declared_count_and_hash(self):
        memos = [memo()]
        r = check_memos(record(memos, declared_total=2))
        self.assertEqual(r["verdict"], "invalid")
        r = check_memos(record(memos, declared_total=1,
                               memos_hash=memos_hash(memos)))
        self.assertEqual(r["verdict"], "memos_valid")
        bad = copy.deepcopy(memos)
        bad[0]["body"] = "改过的正文"
        r = check_memos(record(bad,
                               memos_hash=memos_hash(memos)))
        self.assertEqual(r["verdict"], "invalid")

    def test_credential_field_rejected_not_echoed(self):
        r = check_memos(record([memo(token="x")]))
        self.assertEqual(r["verdict"], "invalid")
        self.assertNotIn('"x"', str(r["errors"]))


if __name__ == "__main__":
    unittest.main()
