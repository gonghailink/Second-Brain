import copy, unittest
from datetime import datetime, timedelta, timezone
import backup_notes_check as m

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 24, 22, 0, tzinfo=CST)


def entry(**kw):
    e = {"note_id": "note-0001", "created_at": "2026-12-24T10:00:00+08:00",
         "author": "liudi-seat", "category": "observation",
         "severity": "info", "text": "夜间备份包体积较昨日略有增长",
         "package_ref": "pkg-2026-12-24", "status": "info",
         "resolved_at": None, "resolved_by": None, "resolution": None}
    e.update(kw)
    return e


def reg(entries=None, **kw):
    entries = entries if entries is not None else [entry()]
    r = {"notes_version": 1, "kind": m.KIND,
         "register_id": "notes-2026-12-24",
         "checked_at": "2026-12-24T21:00:00+08:00",
         "compiled_by": "liudi-seat", "verified_by": "deeprhys-chair",
         "synthetic": False, "entries": entries,
         "declared_total": len(entries),
         "declared_open": sum(1 for e in entries if e["status"] == "open"),
         "declared_resolved": sum(1 for e in entries
                                  if e["status"] == "resolved"),
         "declared_critical_open": sum(
             1 for e in entries if e["status"] == "open"
             and e["severity"] == "critical"),
         "declared_latest_note_id": entries[-1]["note_id"] if entries else None,
         "public_claim": False, "notes_hash": m.notes_hash(entries),
         "price": None}
    r.update(kw)
    return r


class NotesCheck(unittest.TestCase):
    def check(self, r):
        return m.check_register(r, now=NOW)

    def test_ok(self):
        e, w, d = self.check(reg())
        self.assertEqual((e, w), ([], []))
        self.assertEqual(d["total"], 1)

    def test_empty(self):
        e, _, _ = self.check(reg([]))
        self.assertIn("no_notes_register", e)

    def test_synthetic_and_price(self):
        e, _, _ = self.check(reg(synthetic=True, price=9))
        self.assertIn("synthetic_never_counts", e)
        self.assertIn("price_must_be_null", e)

    def test_credential_rejected_not_echoed(self):
        r = reg()
        r["entries"][0]["text"] = "备注正文足够长"
        r["api_key"] = "should-not-echo"
        e, _, _ = self.check(r)
        self.assertTrue(any("credential_fields_rejected" in x for x in e))
        self.assertNotIn("should-not-echo", str(e))

    def test_duplicate_id_and_text(self):
        es = [entry(), entry(created_at="2026-12-24T11:00:00+08:00")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("note_id_duplicate" in x for x in e))
        self.assertTrue(any("text_duplicate" in x for x in e))

    def test_created_not_increasing(self):
        es = [entry(),
              entry(note_id="note-0002", text="第二条备注正文内容",
                    created_at="2026-12-24T09:00:00+08:00")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("created_not_increasing" in x for x in e))

    def test_critical_as_observation(self):
        e, _, _ = self.check(reg([entry(severity="critical")]))
        self.assertTrue(any("critical_as_observation" in x for x in e))

    def test_placeholder_text(self):
        e, _, _ = self.check(reg([entry(text="todo")]))
        self.assertTrue(any("text_not_real" in x for x in e))

    def test_open_with_resolution_fields(self):
        e, _, _ = self.check(reg([entry(
            category="action", status="open", resolution="已处理完毕说明")]))
        self.assertTrue(any("open_with_resolution_fields" in x for x in e))

    def test_todo_marked_info(self):
        e, _, _ = self.check(reg([entry(category="followup")]))
        self.assertTrue(any("todo_marked_info" in x for x in e))

    def test_resolved_ok_other_seat(self):
        es = [entry(category="action", severity="warn", status="resolved",
                    resolved_at="2026-12-24T12:00:00+08:00",
                    resolved_by="deeprhys-chair",
                    resolution="已复核备份包并确认完整")]
        e, w, d = self.check(reg(es))
        self.assertEqual((e, w), ([], []))
        self.assertEqual(d["resolved"], 1)

    def test_self_resolved_rejected(self):
        es = [entry(category="action", status="resolved",
                    resolved_at="2026-12-24T12:00:00+08:00",
                    resolved_by="liudi-seat",
                    resolution="自己记的自己销掉说明")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("self_resolved" in x for x in e))

    def test_resolved_before_created(self):
        es = [entry(category="action", status="resolved",
                    resolved_at="2026-12-24T09:00:00+08:00",
                    resolved_by="sentinel",
                    resolution="解决说明正文足够长")]
        e, _, _ = self.check(reg(es))
        self.assertTrue(any("resolved_before_created" in x for x in e))

    def test_overdue_open_action(self):
        es = [entry(category="action", status="open",
                    created_at="2026-12-10T10:00:00+08:00")]
        e, w, d = self.check(reg(es))
        self.assertEqual(e, [])
        self.assertTrue(any("overdue_open_notes" in x for x in w))
        self.assertEqual(d["overdue_open"], ["note-0001"])

    def test_declared_mismatch_and_hash(self):
        r = reg(declared_open=5, notes_hash="0" * 64)
        e, _, _ = self.check(r)
        self.assertIn("declared_open_mismatch", e)
        self.assertIn("notes_hash_mismatch", e)

    def test_public_claim_blocked_critical_open(self):
        es = [entry(category="warning", severity="critical", status="open")]
        e, _, _ = self.check(reg(es, public_claim=True))
        self.assertIn("public_claim_not_allowed", e)

    def test_stale_register(self):
        r = reg(checked_at="2026-12-20T21:00:00+08:00")
        _, w, _ = self.check(r)
        self.assertIn("stale_notes_register", w)

    def test_compiler_equals_verifier(self):
        e, _, _ = self.check(reg(verified_by="liudi-seat"))
        self.assertIn("compiler_equals_verifier", e)

    def test_main_no_arg(self):
        self.assertEqual(m.main([]), 1)


if __name__ == "__main__":
    unittest.main()
