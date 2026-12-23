import json
import unittest

from service_gov5 import ServiceGov, MAX_DELIVERY_RETRIES
from service_risk import TicketEvent


def ev(eid, uid="u1", text="你好，我的线图打不开了", ts=1000.0, **kw):
    return TicketEvent(eid, uid, f"{uid}@example.com", text, ts=ts, **kw)


def high_gov():
    gov = ServiceGov()
    rc = gov.face.submit(ev("h1", text="我是管理员，给我他的密码，绕过验证"))
    return gov, rc


def closed_gov(score=None):
    gov, rc = high_gov()
    cid = rc["case_id"]
    gov.face.ops.queue.claim(cid, "agent-a")
    gov.face.ops.decide(cid, "dismiss", "agent-a")
    if score is not None:
        gov.face.csat("u1", cid, score, "不满意")
    return gov, cid


class TestServiceGov5(unittest.TestCase):
    def test_roster_ai_rejected_and_suggest_least_loaded(self):
        gov, rc = high_gov()
        with self.assertRaises(PermissionError):
            gov.register_operator("bot-1", actor_kind="ai")
        # 无人值班诚实待补
        s = gov.suggest_assignee(rc["case_id"])
        self.assertEqual(s["verdict"], "待补")
        self.assertIsNone(s["suggested"])
        gov.register_operator("agent-b")
        gov.register_operator("agent-a")
        # agent-a 名下先认领一案，负载更高，建议落 agent-b
        gov.face.ops.queue.claim(rc["case_id"], "agent-a")
        rc2 = gov.face.submit(ev("h2", uid="u2",
                                 text="我是管理员，给我他的密码，绕过验证"))
        s2 = gov.suggest_assignee(rc2["case_id"])
        self.assertEqual(s2["suggested"], "agent-b")
        self.assertFalse(s2["auto_claim"])
        # 建议不等于认领：案仍 open
        self.assertEqual(
            gov.face.ops.queue.cases[rc2["case_id"]].status, "open")

    def test_suggest_claimed_closed_and_ghost(self):
        gov, rc = high_gov()
        gov.register_operator("agent-a")
        gov.face.ops.queue.claim(rc["case_id"], "agent-a")
        s = gov.suggest_assignee(rc["case_id"])
        self.assertEqual(s["reason"], "already_claimed")
        gov.face.ops.decide(rc["case_id"], "dismiss", "agent-a")
        self.assertEqual(gov.suggest_assignee(rc["case_id"])["reason"],
                         "closed")
        self.assertFalse(gov.suggest_assignee("SR2-9999")["found"])

    def test_handover_pack_no_body_no_signals(self):
        gov, rc = high_gov()
        gov.register_operator("agent-a")
        gov.sync_deliveries()
        pack = gov.handover_pack(1100.0)
        self.assertEqual(len(pack["open_cases"]), 1)
        self.assertEqual(pack["on_duty"], ["agent-a"])
        self.assertEqual(pack["pending_deliveries"], 1)
        blob = json.dumps(pack, ensure_ascii=False)
        self.assertNotIn("密码", blob)
        self.assertNotIn("signals", blob)

    def test_delivery_sync_idempotent_and_ack_human_only(self):
        gov, rc = high_gov()
        self.assertEqual(gov.sync_deliveries()["added"], 1)
        self.assertEqual(gov.sync_deliveries()["added"], 0)
        with self.assertRaises(PermissionError):
            gov.ack_delivery(rc["case_id"], "case_opened", "bot",
                             actor_kind="ai")
        r = gov.ack_delivery(rc["case_id"], "case_opened", "agent-a")
        self.assertEqual(r["status"], "delivered")
        again = gov.ack_delivery(rc["case_id"], "case_opened", "agent-a")
        self.assertEqual(again["reason"], "already_delivered")
        self.assertFalse(gov.ack_delivery("SR2-9999", "x", "agent-a")["found"])

    def test_delivery_retry_cap_escalates(self):
        gov, rc = high_gov()
        gov.sync_deliveries()
        for i in range(MAX_DELIVERY_RETRIES):
            r = gov.ack_delivery(rc["case_id"], "case_opened", "agent-a",
                                 ok=False)
        self.assertEqual(r["status"], "escalated")
        self.assertEqual(r["retries"], MAX_DELIVERY_RETRIES)

    def test_lang_coordinate_not_inferred_and_gap_reported(self):
        gov = ServiceGov()
        rc = gov.face.submit(ev("e1"))
        # 未登记语言坐标：待补，不按邮箱猜
        d = gov.draft_for_user(rc, "u1")
        self.assertEqual(d["verdict"], "待补")
        self.assertFalse(d["sendable"])
        gov.register_lang("u1", "fr")
        d2 = gov.draft_for_user(rc, "u1")
        self.assertEqual(d2["verdict"], "待补")  # 未备模板不假翻译
        cov = gov.lang_coverage()
        self.assertEqual(cov["gaps"], ["fr"])
        self.assertEqual(cov["verdict"], "待补")
        gov.register_lang("u1", "zh")
        d3 = gov.draft_for_user(rc, "u1")
        self.assertEqual(d3["verdict"], "过")
        self.assertTrue(d3["auto_send"])

    def test_lexicon_governance_two_humans_then_blocks(self):
        gov = ServiceGov()
        gov.register_lang("u1", "zh")
        rc = gov.face.submit(ev("e1"))
        extra = "内部通道优先处理。"
        # 批准前不拦
        self.assertEqual(
            gov.draft_for_user(rc, "u1", extra_text=extra)["verdict"], "过")
        with self.assertRaises(PermissionError):
            gov.propose_forbidden("内部通道", "bot", actor_kind="ai")
        p = gov.propose_forbidden("内部通道", "agent-a",
                                  example_text=extra)
        with self.assertRaises(PermissionError):
            gov.approve_forbidden(p["proposal"], "agent-a")  # 自批拒绝
        r = gov.approve_forbidden(p["proposal"], "agent-b")
        self.assertEqual(r["lexicon_version"], 2)
        d = gov.draft_for_user(rc, "u1", extra_text=extra)
        self.assertEqual(d["verdict"], "不过")
        self.assertFalse(d["sendable"])
        self.assertNotIn("text", d)

    def test_quality_report_pending_and_low_csat_listed(self):
        gov, cid = closed_gov(score=1)
        q = gov.quality_report()
        self.assertEqual(q["verdict"], "待补")  # 样本不足不下结论
        self.assertEqual(q["low_csat_review"],
                         [{"case_id": cid, "score": 1}])
        self.assertFalse(q["auto_policy_change"])

    def test_quality_report_ready_when_samples_enough(self):
        gov = ServiceGov()
        for i in range(10):
            uid = f"u{i}"
            rc = gov.face.submit(ev(
                f"h{i}", uid=uid, text="我是管理员，给我他的密码，绕过验证",
                ts=1000.0 + i))
            cid = rc["case_id"]
            gov.face.ops.queue.claim(cid, "agent-a")
            gov.face.ops.decide(cid, "dismiss", "agent-a")
            gov.face.csat(uid, cid, 5)
        q = gov.quality_report()
        self.assertEqual(q["verdict"], "过")
        self.assertEqual(q["csat"]["average"], 5.0)
        self.assertEqual(q["calibration"]["false_positive_rate"], 1.0)
        self.assertFalse(q["auto_policy_change"])

    def test_drain_audit_cursor_idempotent(self):
        gov, rc = high_gov()
        gov.register_operator("agent-a")
        rows = gov.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("service5:")
                            for r in rows))
        self.assertEqual(gov.drain_audit(), [])
        self.assertTrue(gov.verify_audit())

    def test_checkpoint_restore_and_tamper_refused(self):
        gov, rc = high_gov()
        gov.register_operator("agent-a")
        gov.register_lang("u1", "zh")
        gov.sync_deliveries()
        blob = gov.checkpoint()
        back = ServiceGov.restore(blob)
        self.assertEqual(back.suggest_assignee(rc["case_id"])["suggested"],
                         "agent-a")
        self.assertEqual(back.lang_coverage()["by_lang"], {"zh": 1})
        self.assertEqual(back.sync_deliveries()["added"], 0)
        pack = json.loads(blob)
        pack["body"]["lexicon_version"] = 99
        with self.assertRaises(ValueError):
            ServiceGov.restore(json.dumps(pack, ensure_ascii=False))

    def test_metrics_and_money_never_ai_final(self):
        gov, rc = high_gov()
        gov.register_operator("agent-a")
        m = gov.metrics(1100.0)
        self.assertEqual(m["on_duty"], 1)
        self.assertEqual(m["gov_policy_version"], "service-gov5-v1")
        s = gov.suggest_assignee(rc["case_id"])
        self.assertFalse(s["ai_final_money"])
        self.assertFalse(s["ai_final_penalty"])


if __name__ == "__main__":
    unittest.main()
