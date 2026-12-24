#!/usr/bin/env python3
import copy, hashlib, unittest
import junshi_notes_check as nc

T0 = "2026-12-24T10:00:00+08:00"
T1 = "2026-12-24T11:00:00+08:00"
T2 = "2026-12-24T12:00:00+08:00"
NOW = "2026-12-24T13:00:00+08:00"


def note(nid=1, **kw):
    n = {"note_id": f"junshi-note-{nid}", "title": f"批注{nid}",
         "summary": "密封前核对题面哈希与登记一致",
         "body_hash": hashlib.sha256(f"body{nid}".encode()).hexdigest(),
         "body_bytes": 128, "stage": "seal", "cell": "P1",
         "author": "deeprhys-chair", "created_at": T0,
         "visibility": "team_no_pipeline",
         "visible_to": sorted(nc.VISIBILITY["team_no_pipeline"]),
         "unblind_at": None, "contains_answer_key": False,
         "contains_sealed_content": False, "status": "open",
         "closed_at": None, "closed_by": None, "resolution": None,
         "retracted_at": None, "retracted_by": None,
         "retract_reason": None, "supersedes_note_id": None}
    n.update(kw)
    return n


def reg(num=1, notes=None, declared=T1):
    notes = notes if notes is not None else [note()]
    counts = {"total": len(notes),
              "open": sum(n["status"] == "open" for n in notes),
              "closed": sum(n["status"] == "closed" for n in notes),
              "retracted": sum(n["status"] == "retracted"
                               for n in notes)}
    r = {"set_id": "junshi-blind-v2",
         "registry_id": f"junshi-blind-v2-notes-{num}",
         "declared_at": declared, "declared_by": "deeprhys-chair",
         "notes": notes, "declared_counts": counts,
         "true_number": "0/31", "price": None}
    r["registry_hash"] = nc.registry_digest(r)
    return r


def hist(regs):
    return {"set_id": "junshi-blind-v2", "registries": regs,
            "true_number": "0/31", "price": None}


def closed(**kw):
    base = {"status": "closed", "closed_at": T1,
            "closed_by": "sentinel", "resolution": "已核对一致"}
    base.update(kw)
    return note(**base)


class NotesHistory(unittest.TestCase):
    def v(self, payload):
        return nc.validate(payload, as_of=NOW)

    def test_none_hold(self):
        r = self.v(None)
        self.assertEqual(r["status"], "HOLD_NOT_RECORDED")
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])

    def test_open_pending(self):
        r = self.v(hist([reg()]))
        self.assertEqual(r["status"], "PENDING_NOTES_HISTORY")
        self.assertEqual(r["pending"], ["junshi-note-1"])

    def test_closed_valid(self):
        r = self.v(hist([reg(notes=[closed()])]))
        self.assertEqual(r["status"], "VALID_NOTES_HISTORY", r)
        self.assertEqual((r["notes"], r["closed"]), (1, 1))

    def test_pipeline_visible_before_unblind_rejected(self):
        n = note(visibility="all_after_unblind",
                 visible_to=sorted(nc.VISIBILITY["all_after_unblind"]))
        r = self.v(hist([reg(notes=[n])]))
        self.assertEqual(r["status"], "INVALID")
        self.assertTrue(any("blind leak" in e or "unblind" in e
                            for e in r["errors"][0].split(";")
                            ) or "unblind" in str(r["errors"]))

    def test_answer_key_and_sealed_rejected(self):
        for kw in ({"contains_answer_key": True},
                   {"contains_sealed_content": True}):
            r = self.v(hist([reg(notes=[note(**kw)])]))
            self.assertEqual(r["status"], "INVALID", kw)

    def test_visible_to_mismatch_rejected(self):
        n = note(visible_to=["deeprhys-chair", "junshi-pipeline"])
        self.assertEqual(self.v(hist([reg(notes=[n])]))["status"],
                         "INVALID")

    def test_unblind_widening_ok(self):
        n2 = note(visibility="all_after_unblind",
                  visible_to=sorted(nc.VISIBILITY["all_after_unblind"]),
                  unblind_at=T2, status="closed", closed_at=T2,
                  closed_by="sentinel", resolution="解封后公开批注")
        r = self.v(hist([reg(1, [note()], T1), reg(2, [n2], T2)]))
        self.assertEqual(r["status"], "VALID_NOTES_HISTORY", r)

    def test_widening_without_unblind_rejected(self):
        n2 = note(visibility="chair_only",
                  visible_to=["deeprhys-chair"])
        r = self.v(hist([reg(1, [note()], T1), reg(2, [n2], T2)]))
        self.assertEqual(r["status"], "INVALID")

    def test_note_disappears_rejected(self):
        r = self.v(hist([reg(1, [note()], T1), reg(2, [], T2)]))
        self.assertEqual(r["status"], "INVALID")
        self.assertIn("disappeared", str(r["errors"]))

    def test_identity_rewrite_rejected(self):
        n2 = closed(summary="改口后的摘要")
        r = self.v(hist([reg(1, [note()], T1), reg(2, [n2], T2)]))
        self.assertEqual(r["status"], "INVALID")
        self.assertIn("summary changed", str(r["errors"]))

    def test_reopen_rejected(self):
        r = self.v(hist([reg(1, [closed()], T1),
                         reg(2, [note()], T2)]))
        self.assertEqual(r["status"], "INVALID")
        self.assertIn("not forward", str(r["errors"]))

    def test_receipt_rewrite_rejected(self):
        n2 = closed(resolution="换个说法", closed_at=T2)
        r = self.v(hist([reg(1, [closed()], T1), reg(2, [n2], T2)]))
        self.assertEqual(r["status"], "INVALID")
        self.assertIn("rewritten", str(r["errors"]))

    def test_retract_needs_reason_and_stays(self):
        bad = note(status="retracted", retracted_at=T1,
                   retracted_by="deeprhys-chair", retract_reason="待定")
        self.assertEqual(self.v(hist([reg(notes=[bad])]))["status"],
                         "INVALID")
        good = note(status="retracted", retracted_at=T1,
                    retracted_by="deeprhys-chair",
                    retract_reason="批注对象已作废")
        r = self.v(hist([reg(notes=[good])]))
        self.assertEqual(r["status"], "VALID_NOTES_HISTORY", r)
        self.assertEqual(r["retracted"], 1)

    def test_supersede_open_rejected_closed_ok(self):
        n2 = note(2, supersedes_note_id="junshi-note-1",
                  title="接替批注")
        bad = reg(notes=[note(), n2])
        self.assertEqual(self.v(hist([bad]))["status"], "INVALID")
        good = reg(notes=[closed(), n2])
        self.assertEqual(self.v(hist([good]))["status"],
                         "PENDING_NOTES_HISTORY")

    def test_counts_and_hash_tamper_rejected(self):
        r1 = reg(notes=[closed()])
        r1["declared_counts"] = {"total": 0, "open": 0, "closed": 0,
                                 "retracted": 0}
        r1["registry_hash"] = nc.registry_digest(r1)
        self.assertEqual(self.v(hist([r1]))["status"], "INVALID")
        r2 = reg(notes=[closed()])
        r2["notes"][0]["summary"] = "偷改摘要"
        self.assertEqual(self.v(hist([r2]))["status"], "INVALID")

    def test_registry_order_and_future(self):
        r = self.v(hist([reg(2, [note()], T2), reg(1, [note()], T1)]))
        self.assertEqual(r["status"], "INVALID")
        future = reg(1, [note()], "2026-12-25T10:00:00+08:00")
        self.assertEqual(self.v(hist([future]))["status"], "INVALID")

    def test_synthetic_price_flip_cred_rejected(self):
        for mut in ({"synthetic": True}, {"price": 9},
                    {"flips_true_number": True},
                    {"true_number": "1/31"}, {"api_key": "x"}):
            p = hist([reg(notes=[closed()])])
            p.update(mut)
            self.assertEqual(self.v(p)["status"], "INVALID", mut)

    def test_duplicate_body_and_bad_cell(self):
        n2 = note(2, title="另一条",
                  body_hash=note()["body_hash"])
        self.assertEqual(
            self.v(hist([reg(notes=[note(), n2])]))["status"],
            "INVALID")
        self.assertEqual(
            self.v(hist([reg(notes=[note(cell="Z9")])]))["status"],
            "INVALID")


if __name__ == "__main__":
    unittest.main()
