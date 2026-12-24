import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_letters_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)


def entry(**kw):
    e = {"letter_id": "letter-0001",
         "sent_at": "2026-12-24T20:00:00+08:00",
         "from_seat": "deeprhys-chair", "to_seat": "liudi-seat",
         "category": "request", "proof_ref": "sync",
         "subject": "请核同步处理器命中数", "status": "acknowledged",
         "acknowledged_at": "2026-12-24T20:30:00+08:00",
         "acknowledged_by": "liudi-seat", "reply_ref": None}
    e.update(kw)
    return e


def reg(entries, **kw):
    r = {"letters_version": 1, "kind": "backup-letters-register",
         "register_id": "letters-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "deeprhys-chair", "verified_by": "sentinel",
         "synthetic": False, "entries": entries,
         "declared_total": len(entries),
         "declared_unacked": sum(e["status"] == "sent" for e in entries),
         "declared_acked": sum(e["status"] != "sent" for e in entries),
         "declared_pending_approval": sum(
             e["category"] == "approval_request"
             and e["status"] != "closed" for e in entries),
         "declared_latest_letter_id": entries[-1]["letter_id"],
         "public_claim": False,
         "letters_hash": m.letters_hash(entries), "price": None}
    r.update(kw)
    return r


class LettersTest(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok(self):
        e, w, d = self.check(reg([entry()]))
        self.assertEqual((e, w), ([], []))
        self.assertEqual(d["acked"], 1)

    def test_empty(self):
        r = reg([entry()]); r["entries"] = []
        e, _, _ = self.check(r)
        self.assertIn("no_letters_register", e)

    def test_synthetic_and_price(self):
        e, _, _ = self.check(reg([entry()], synthetic=True, price=1))
        self.assertIn("synthetic_never_counts", e)
        self.assertIn("price_must_be_null", e)

    def test_self_letter(self):
        e, _, _ = self.check(reg([entry(to_seat="deeprhys-chair",
                                         acknowledged_by="deeprhys-chair")]))
        self.assertTrue(any("self_letter" in x for x in e))

    def test_approval_must_go_helmsman(self):
        e, _, _ = self.check(reg([entry(category="approval_request")]))
        self.assertTrue(any("approval_not_to_helmsman" in x for x in e))

    def test_ack_not_by_recipient(self):
        e, _, _ = self.check(reg([entry(acknowledged_by="sentinel")]))
        self.assertTrue(any("ack_not_by_recipient" in x for x in e))

    def test_sent_with_ack_fields(self):
        e, _, _ = self.check(reg([entry(status="sent")]))
        self.assertTrue(any("sent_with_ack_fields" in x for x in e))

    def test_replied_needs_reply_ref(self):
        e, _, _ = self.check(reg([entry(status="replied")]))
        self.assertTrue(any("reply_ref_not_real" in x for x in e))
        e, w, _ = self.check(reg([entry(status="replied",
                                        reply_ref="LIUDI20261224054")]))
        self.assertEqual((e, w), ([], []))

    def test_overdue_unacked(self):
        old = entry(status="sent", acknowledged_at=None,
                    acknowledged_by=None,
                    sent_at="2026-12-20T20:00:00+08:00")
        e, w, d = self.check(reg([old]))
        self.assertEqual(e, [])
        self.assertTrue(any("overdue_unacked_letters" in x for x in w))
        self.assertEqual(d["overdue_unacked"], ["letter-0001"])

    def test_duplicate_letter(self):
        a = entry()
        b = entry(sent_at="2026-12-24T20:10:00+08:00",
                  acknowledged_at="2026-12-24T20:40:00+08:00")
        e, _, _ = self.check(reg([a, b]))
        self.assertTrue(any("duplicate" in x for x in e))

    def test_declared_mismatch_and_hash(self):
        r = reg([entry()], declared_unacked=9, letters_hash="0" * 64)
        e, _, _ = self.check(r)
        self.assertIn("declared_unacked_mismatch", e)
        self.assertIn("letters_hash_mismatch", e)

    def test_credential_rejected_not_echoed(self):
        r = reg([entry()])
        r["entries"][0]["subject"] = "备份口令登记信"
        r["passphrase"] = "should-not-echo"
        e, _, _ = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))

    def test_public_claim_blocked_pending_approval(self):
        a = entry(category="approval_request", to_seat="user-helmsman",
                  acknowledged_by="user-helmsman",
                  subject="请裁保留两包删除")
        e, _, d = self.check(reg([a], public_claim=True))
        self.assertIn("public_claim_not_allowed", e)
        self.assertEqual(d["pending_approval"], 1)

    def test_stale(self):
        r = reg([entry()], checked_at="2026-12-20T21:00:00+08:00")
        _, w, _ = self.check(r)
        self.assertIn("stale_letters_register", w)

    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
