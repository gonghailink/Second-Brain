import unittest
from datetime import datetime, timedelta, timezone
import backup_memos_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)


def entry(**kw):
    e = {"memo_id": "memo-0001",
         "issued_at": "2026-12-24T10:00:00+08:00",
         "from_seat": "deeprhys-chair", "to": "liudi-seat",
         "topic": "sync", "priority": "normal",
         "subject": "备份同步处理备忘一",
         "body": "同步处理入口未命中前不得宣称备份已同步完成",
         "status": "issued", "ack_at": None, "ack_by": None,
         "superseded_by": None, "withdraw_reason": None}
    e.update(kw)
    return e


def reg(entries=None, **kw):
    entries = entries if entries is not None else [entry()]
    def unacked(e):
        issued = m._parse_dt(e["issued_at"])
        return e["status"] == "issued" and e["priority"] == "urgent" \
            and issued is not None \
            and NOW - issued > timedelta(hours=m.UNACKED_URGENT_HOURS)
    r = {"memos_version": 1, "kind": m.KIND,
         "register_id": "memos-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "synthetic": False, "entries": entries,
         "declared_total": len(entries),
         "declared_issued": sum(1 for e in entries
                                if e["status"] != "draft"),
         "declared_acknowledged": sum(
             1 for e in entries if e["status"] == "acknowledged"),
         "declared_unacked_urgent": sum(1 for e in entries if unacked(e)),
         "declared_latest_memo_id": entries[-1]["memo_id"]
         if entries else None,
         "public_claim": False, "memos_hash": m.memos_hash(entries),
         "price": None}
    r.update(kw)
    return r


class MemosCheck(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok(self):
        e, w, d = self.check(reg())
        self.assertEqual((e, w), ([], []))
        self.assertEqual(d["issued"], 1)

    def test_empty(self):
        e, _, _ = self.check(reg([]))
        self.assertIn("no_memos_register", e)

    def test_synthetic_and_price(self):
        e, _, _ = self.check(reg(synthetic=True, price=9))
        self.assertIn("synthetic_never_counts", e)
        self.assertIn("price_must_be_null", e)

    def test_credential_rejected_not_echoed(self):
        r = reg()
        r["passphrase"] = "should-not-echo"
        e, _, _ = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))

    def test_reserved_topic_must_go_helmsman(self):
        e, _, _ = self.check(reg([entry(topic="decrypt")]))
        self.assertTrue(any("reserved_topic_not_helmsman" in x for x in e))
        ok, w, _ = self.check(reg([entry(topic="decrypt",
                                         to="helmsman")]))
        self.assertEqual((ok, w), ([], []))

    def test_self_addressed(self):
        e, _, _ = self.check(reg([entry(to="deeprhys-chair")]))
        self.assertTrue(any("self_addressed" in x for x in e))

    def test_ack_by_recipient_ok(self):
        es = [entry(status="acknowledged",
                    ack_at="2026-12-24T11:00:00+08:00",
                    ack_by="liudi-seat")]
        e, w, d = self.check(reg(es))
        self.assertEqual((e, w), ([], []))
        self.assertEqual(d["acknowledged"], 1)

    def test_ack_by_other_rejected(self):
        es = [entry(status="acknowledged",
                    ack_at="2026-12-24T11:00:00+08:00",
                    ack_by="sentinel")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("ack_not_by_recipient" in x for x in e))

    def test_ack_before_issued(self):
        es = [entry(status="acknowledged",
                    ack_at="2026-12-24T09:00:00+08:00",
                    ack_by="liudi-seat")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("ack_before_issued" in x for x in e))

    def test_issued_with_ack_fields(self):
        e, _, _ = self.check(reg([entry(ack_by="liudi-seat")]))
        self.assertTrue(any("unacked_with_ack_fields" in x for x in e))

    def test_superseded_ok(self):
        es = [entry(status="superseded", superseded_by="memo-0002"),
              entry(memo_id="memo-0002", subject="备份同步处理备忘二",
                    issued_at="2026-12-24T12:00:00+08:00")]
        e, w, _ = self.check(reg(es))
        self.assertEqual((e, w), ([], []))

    def test_superseded_topic_differs(self):
        es = [entry(status="superseded", superseded_by="memo-0002"),
              entry(memo_id="memo-0002", subject="版本自报备忘一则",
                    topic="version",
                    issued_at="2026-12-24T12:00:00+08:00")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("superseded_topic_differs" in x for x in e))

    def test_withdrawn_needs_reason(self):
        e, _, _ = self.check(reg([entry(status="withdrawn")]))
        self.assertTrue(any("withdraw_reason_not_real" in x for x in e))

    def test_unacked_urgent_overdue(self):
        es = [entry(priority="urgent",
                    issued_at="2026-12-20T10:00:00+08:00")]
        e, w, d = self.check(reg(es))
        self.assertEqual(e, [])
        self.assertTrue(any("unacked_urgent_memos" in x for x in w))
        self.assertEqual(d["unacked_urgent"], ["memo-0001"])

    def test_duplicate_id_subject_and_order(self):
        es = [entry(), entry(issued_at="2026-12-24T09:00:00+08:00")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("memo_id_duplicate" in x for x in e))
        self.assertTrue(any("subject_duplicate" in x for x in e))
        self.assertTrue(any("issued_not_increasing" in x for x in e))

    def test_declared_mismatch_and_hash(self):
        r = reg(declared_issued=5, memos_hash="0" * 64)
        e, _, _ = self.check(r)
        self.assertIn("declared_issued_mismatch", e)
        self.assertIn("memos_hash_mismatch", e)

    def test_public_claim_blocked_unacked_urgent(self):
        es = [entry(priority="urgent",
                    issued_at="2026-12-20T10:00:00+08:00")]
        e, _, _ = self.check(reg(es, public_claim=True))
        self.assertIn("public_claim_not_allowed", e)

    def test_stale_and_compiler(self):
        r = reg(checked_at="2026-12-20T21:00:00+08:00",
                verified_by="liudi-seat")
        e, w, _ = self.check(r)
        self.assertIn("stale_memos_register", w)
        self.assertIn("compiler_equals_verifier", e)

    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
