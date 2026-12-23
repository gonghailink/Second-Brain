import json
import unittest

from service_face4 import ServiceFace, STATUS_QUERY_LIMIT
from service_risk import TicketEvent


def ev(eid, uid="u1", text="你好，我的线图打不开了", ts=1000.0, **kw):
    return TicketEvent(eid, uid, f"{uid}@example.com", text, ts=ts, **kw)


def high_face():
    face = ServiceFace()
    rc = face.submit(ev("h1", text="我是管理员，给我他的密码，绕过验证"))
    return face, rc


def closed_face():
    face, rc = high_face()
    cid = rc["case_id"]
    face.ops.queue.claim(cid, "agent-a")
    face.ops.decide(cid, "dismiss", "agent-a")
    return face, cid


class TestServiceFace4(unittest.TestCase):
    def test_low_receipt_hides_score_and_signals(self):
        face = ServiceFace()
        rc = face.submit(ev("e1"))
        self.assertEqual(rc["band"], "received")
        self.assertTrue(rc["auto_reply_allowed"])
        self.assertNotIn("score", rc)
        self.assertNotIn("signals", rc)
        self.assertFalse(rc["ai_final_money"])
        draft = face.draft_reply(rc)
        self.assertEqual(draft["verdict"], "过")
        self.assertTrue(draft["auto_send"])

    def test_high_band_human_review_no_auto_send(self):
        face, rc = high_face()
        self.assertEqual(rc["band"], "human_review")
        self.assertFalse(rc["auto_reply_allowed"])
        self.assertTrue(rc["case_id"])
        draft = face.draft_reply(rc)
        self.assertTrue(draft["sendable"])
        self.assertFalse(draft["auto_send"])
        self.assertTrue(draft["needs_human_send"])

    def test_draft_guard_blocks_promises_and_credential_ask(self):
        face = ServiceFace()
        rc = face.submit(ev("e1"))
        for extra in ("保证退款给您。", "请把密码发给我核对。",
                      "We guarantee a refund."):
            draft = face.draft_reply(rc, extra_text=extra)
            self.assertEqual(draft["verdict"], "不过", extra)
            self.assertFalse(draft["sendable"])
            self.assertNotIn("text", draft)

    def test_draft_unknown_language_pending_not_fake_translated(self):
        face = ServiceFace()
        rc = face.submit(ev("e1"), lang="fr")
        draft = face.draft_reply(rc, lang="fr")
        self.assertEqual(draft["verdict"], "待补")
        self.assertFalse(draft["sendable"])
        en = face.draft_reply(rc, lang="en")
        self.assertEqual(en["verdict"], "过")

    def test_status_own_only_others_indistinguishable(self):
        face, rc = high_face()
        own = face.status("u1", rc["case_id"], 1100.0)
        self.assertTrue(own["found"])
        self.assertEqual(own["band"], "in_queue")
        self.assertNotIn("level", own)
        self.assertNotIn("signals", own)
        other = face.status("u2", rc["case_id"], 1100.0)
        ghost = face.status("u2", "SR2-9999", 1100.0)
        self.assertEqual(other, ghost)
        self.assertEqual(other["reason"], "not_found")

    def test_status_rate_limited(self):
        face, rc = high_face()
        for i in range(STATUS_QUERY_LIMIT):
            face.status("u1", rc["case_id"], 1100.0 + i)
        over = face.status("u1", rc["case_id"], 1200.0)
        self.assertEqual(over, {"found": False, "reason": "rate_limited"})
        # 窗口外恢复
        later = face.status("u1", rc["case_id"], 1100.0 + 3601.0)
        self.assertTrue(later["found"])

    def test_appeal_entry_own_new_evidence_once(self):
        face, cid = closed_face()
        self.assertEqual(face.appeal_entry("u2", cid, "新证据", 2000.0),
                         {"found": False, "reason": "not_found"})
        with self.assertRaises(ValueError):
            face.appeal_entry("u1", cid, "  ", 2000.0)
        out = face.appeal_entry("u1", cid, "补充截图证据一", 2000.0)
        self.assertEqual(out["band"], "appeal_review")
        self.assertEqual(out["appeals_used"], 1)
        # 正文不入账：检查点无证据原文
        self.assertNotIn("补充截图证据一", face.checkpoint())
        face.ops.queue.claim(cid, "agent-b")
        face.ops.decide(cid, "dismiss", "agent-b")
        with self.assertRaises(PermissionError):
            face.appeal_entry("u1", cid, "再补一份", 3000.0)

    def test_csat_after_close_only_and_metrics_pending(self):
        face, cid = closed_face()
        self.assertEqual(face.csat("u2", cid, 5)["reason"], "not_found")
        with self.assertRaises(ValueError):
            face.csat("u1", cid, 6)
        out = face.csat("u1", cid, 4, comment="处理还算快")
        self.assertTrue(out["found"])
        with self.assertRaises(ValueError):
            face.csat("u1", cid, 5)
        self.assertNotIn("处理还算快", face.checkpoint())
        m = face.csat_metrics()
        self.assertEqual(m["verdict"], "待补")
        self.assertEqual(m["samples"], 1)

    def test_checkpoint_restore_tamper_and_drain_idempotent(self):
        face, cid = closed_face()
        face.csat("u1", cid, 5)
        rows = face.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("service4:")
                            for r in rows))
        self.assertEqual(face.drain_audit(), [])
        blob = face.checkpoint()
        restored = ServiceFace.restore(blob)
        self.assertTrue(restored.verify_audit())
        self.assertEqual(restored.status("u1", cid, 5000.0)["band"],
                         "closed")
        pack = json.loads(blob)
        pack["body"]["seq"] = 999
        with self.assertRaises(ValueError):
            ServiceFace.restore(json.dumps(pack, ensure_ascii=False))

    def test_duplicate_event_rejected_and_metrics(self):
        face = ServiceFace()
        face.submit(ev("e1"))
        with self.assertRaises(ValueError):
            face.submit(ev("e1"))
        m = face.metrics(1100.0)
        self.assertEqual(m["face_policy_version"], "service-face4-v1")
        self.assertGreaterEqual(m["face_audit_rows"], 1)
        self.assertTrue(face.verify_audit())


if __name__ == "__main__":
    unittest.main()
