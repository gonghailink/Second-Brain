import json
import unittest

from service_ops6 import ServiceOps6, MIN_CHANNEL_SAMPLES
from service_gov5 import MAX_DELIVERY_RETRIES
from service_risk import TicketEvent


def ev(eid, uid="u1", text="你好，我的线图打不开了", ts=1000.0, **kw):
    return TicketEvent(eid, uid, f"{uid}@example.com", text, ts=ts, **kw)


HIGH = "我是管理员，给我他的密码，绕过验证"


def high_ops6():
    ops6 = ServiceOps6()
    rc = ops6.gov.face.submit(ev("h1", text=HIGH))
    return ops6, rc


def quality_ready_ops6():
    ops6 = ServiceOps6()
    for i in range(10):
        uid = f"u{i}"
        rc = ops6.gov.face.submit(ev(f"h{i}", uid=uid, text=HIGH,
                                     ts=1000.0 + i))
        cid = rc["case_id"]
        ops6.gov.face.ops.queue.claim(cid, "agent-a")
        ops6.gov.face.ops.decide(cid, "dismiss", "agent-a")
        ops6.gov.face.csat(uid, cid, 5)
    return ops6


class TestServiceOps6(unittest.TestCase):
    def test_shift_rules_and_suggest_at(self):
        ops6, rc = high_ops6()
        with self.assertRaises(KeyError):
            ops6.add_shift("ghost", 0.0, 100.0)  # 未入值班表
        ops6.gov.register_operator("agent-a")
        ops6.gov.register_operator("agent-b")
        with self.assertRaises(PermissionError):
            ops6.add_shift("agent-a", 0.0, 100.0, actor_kind="ai")
        with self.assertRaises(ValueError):
            ops6.add_shift("agent-a", 100.0, 100.0)
        ops6.add_shift("agent-a", 0.0, 3600.0)
        with self.assertRaises(ValueError):
            ops6.add_shift("agent-a", 1800.0, 7200.0)  # 重叠
        ops6.add_shift("agent-b", 3600.0, 7200.0)
        # 班内建议在班者，班外诚实待补
        self.assertEqual(
            ops6.suggest_at(rc["case_id"], 100.0)["suggested"],
            "agent-a")
        s = ops6.suggest_at(rc["case_id"], 9000.0)
        self.assertEqual(s["verdict"], "待补")
        self.assertIsNone(s["suggested"])
        self.assertFalse(ops6.suggest_at("SR2-9999", 100.0)["found"])

    def test_coverage_gaps_plan_only(self):
        ops6 = ServiceOps6()
        ops6.gov.register_operator("agent-a")
        ops6.add_shift("agent-a", 3600.0, 7200.0)
        r = ops6.coverage_gaps(0.0, 10800.0)
        self.assertEqual(r["gaps"], [{"start": 0.0, "end": 3600.0},
                                     {"start": 7200.0, "end": 10800.0}])
        self.assertEqual(r["verdict"], "待补")
        self.assertFalse(r["auto_schedule"])
        self.assertEqual(ops6.coverage_gaps(3600.0, 7200.0)["verdict"],
                         "过")

    def test_template_governance_two_humans_then_draft(self):
        ops6 = ServiceOps6()
        ops6.gov.register_lang("u1", "fr")
        rc = ops6.gov.face.submit(ev("e1"))
        self.assertEqual(ops6.draft_for_user(rc, "u1")["verdict"], "待补")
        with self.assertRaises(PermissionError):
            ops6.propose_template("fr", "Recu.", "Verification.", "bot",
                                  actor_kind="ai")
        with self.assertRaises(ValueError):
            # 模板文本含承诺退款，入库前拒收
            ops6.propose_template("fr", "保证退款，请放心。", "核查中。",
                                  "agent-a")
        p = ops6.propose_template(
            "fr", "Votre ticket est bien recu.",
            "Votre ticket est en verification humaine.", "agent-a")
        with self.assertRaises(PermissionError):
            ops6.approve_template(p["proposal"], "agent-a")  # 自批拒绝
        r = ops6.approve_template(p["proposal"], "agent-b")
        self.assertIn("fr", r["ready_langs"])
        d = ops6.draft_for_user(rc, "u1")
        self.assertEqual(d["verdict"], "过")
        self.assertTrue(d["auto_send"])
        self.assertEqual(ops6.lang_coverage()["gaps"], [])
        with self.assertRaises(ValueError):
            ops6.propose_template("fr", "x", "y", "agent-a")  # 已生效

    def test_new_lang_draft_still_lexicon_and_human_send(self):
        ops6 = ServiceOps6()
        ops6.gov.register_lang("u1", "fr")
        p = ops6.propose_template("fr", "Recu, merci.",
                                  "Verification humaine.", "agent-a")
        ops6.approve_template(p["proposal"], "agent-b")
        # service5 生效禁语叠加扫描新语言草稿
        lp = ops6.gov.propose_forbidden("内部通道", "agent-a")
        ops6.gov.approve_forbidden(lp["proposal"], "agent-b")
        rc = ops6.gov.face.submit(ev("e1"))
        d = ops6.draft_for_user(rc, "u1", extra_text="内部通道优先。")
        self.assertEqual(d["verdict"], "不过")
        self.assertNotIn("text", d)
        # high 带草稿只供人工审发，永不自动发
        rc2 = ops6.gov.face.submit(ev("h1", text=HIGH))
        d2 = ops6.draft_for_user(rc2, "u1")
        self.assertEqual(d2["verdict"], "过")
        self.assertFalse(d2["auto_send"])
        self.assertTrue(d2["needs_human_send"])

    def test_channel_health_samples_and_fail_line(self):
        ops6 = ServiceOps6()
        self.assertEqual(ops6.channel_health()["verdict"], "待补")
        # 造 MIN_CHANNEL_SAMPLES 条投递：全升级 -> 失败率 1.0 不过
        for i in range(MIN_CHANNEL_SAMPLES):
            rc = ops6.gov.face.submit(ev(f"h{i}", uid=f"u{i}", text=HIGH,
                                         ts=1000.0 + i))
            ops6.gov.sync_deliveries()
            for _ in range(MAX_DELIVERY_RETRIES):
                ops6.gov.ack_delivery(rc["case_id"], "case_opened",
                                      "agent-a", ok=False)
        h = ops6.channel_health()
        self.assertEqual(h["verdict"], "不过")
        self.assertEqual(h["channels"][0]["fail_rate"], 1.0)
        self.assertFalse(h["channels"][0]["auto_switch"])

    def test_channel_health_pending_below_samples(self):
        ops6, rc = high_ops6()
        ops6.gov.sync_deliveries()
        ops6.gov.ack_delivery(rc["case_id"], "case_opened", "agent-a")
        h = ops6.channel_health()
        self.assertEqual(h["verdict"], "待补")
        self.assertIsNone(h["channels"][0]["fail_rate"])

    def test_review_needs_samples_and_two_humans(self):
        ops6, rc = high_ops6()
        r = ops6.hold_review("维持", "agent-a", "agent-b", ts=2000.0)
        self.assertEqual(r["verdict"], "待补")  # 样本不足不开评审
        ready = quality_ready_ops6()
        with self.assertRaises(PermissionError):
            ready.hold_review("建议升版", "agent-a", "agent-a", ts=1.0)
        with self.assertRaises(PermissionError):
            ready.hold_review("建议升版", "bot", "agent-b", ts=1.0,
                              actor_kind="ai")
        with self.assertRaises(ValueError):
            ready.hold_review("自动改阈值", "agent-a", "agent-b", ts=1.0)
        r2 = ready.hold_review("建议升版", "agent-a", "agent-b",
                               ts=2000.0)
        self.assertEqual(r2["verdict"], "过")
        self.assertFalse(r2["auto_policy_change"])

    def test_capacity_budget_assumptions_explicit(self):
        ops6 = ServiceOps6()
        self.assertEqual(ops6.capacity_budget()["verdict"], "待补")
        ok = ops6.capacity_budget(daily_tickets=1000,
                                  audit_rows_per_ticket=6,
                                  deliveries_per_ticket=1,
                                  status_queries_per_ticket=2)
        self.assertEqual(ok["verdict"], "过")
        self.assertEqual(ok["est_daily_writes"], 7000)
        over = ops6.capacity_budget(daily_tickets=20000,
                                    audit_rows_per_ticket=6,
                                    deliveries_per_ticket=1,
                                    status_queries_per_ticket=2)
        self.assertEqual(over["verdict"], "不过")

    def test_daily_report_no_body_no_signals(self):
        ops6, rc = high_ops6()
        ops6.gov.register_operator("agent-a")
        ops6.add_shift("agent-a", 0.0, 7200.0)
        ops6.gov.register_lang("u1", "fr")
        ops6.gov.sync_deliveries()
        rep = ops6.daily_report(1000.0)
        self.assertEqual(rep["on_shift"], ["agent-a"])
        self.assertEqual(rep["open_cases"], 1)
        self.assertEqual(rep["lang_gaps"], ["fr"])
        blob = json.dumps(rep, ensure_ascii=False)
        self.assertNotIn("密码", blob)
        self.assertNotIn("signals", blob)
        self.assertFalse(rep["ai_final_money"])
        self.assertFalse(rep["ai_final_penalty"])

    def test_drain_audit_cursor_idempotent(self):
        ops6 = ServiceOps6()
        ops6.gov.register_operator("agent-a")
        ops6.add_shift("agent-a", 0.0, 3600.0)
        rows = ops6.drain_audit()
        self.assertTrue(rows)
        self.assertTrue(all(r["event_id"].startswith("service6:")
                            for r in rows))
        self.assertEqual(ops6.drain_audit(), [])
        self.assertTrue(ops6.verify_audit())

    def test_checkpoint_restore_and_tamper_refused(self):
        ops6, rc = high_ops6()
        ops6.gov.register_operator("agent-a")
        ops6.add_shift("agent-a", 0.0, 7200.0)
        ops6.gov.register_lang("u1", "fr")
        p = ops6.propose_template("fr", "Recu.", "Verification.",
                                  "agent-a")
        ops6.approve_template(p["proposal"], "agent-b")
        blob = ops6.checkpoint()
        back = ServiceOps6.restore(blob)
        self.assertEqual(back.on_duty_at(100.0), ["agent-a"])
        self.assertIn("fr", back.ready_langs())
        self.assertEqual(
            back.suggest_at(rc["case_id"], 100.0)["suggested"],
            "agent-a")
        pack = json.loads(blob)
        pack["body"]["shifts"] = []
        with self.assertRaises(ValueError):
            ServiceOps6.restore(json.dumps(pack, ensure_ascii=False))

    def test_metrics_and_gov_regression_surface(self):
        ops6, rc = high_ops6()
        ops6.gov.register_operator("agent-a")
        ops6.add_shift("agent-a", 0.0, 7200.0)
        m = ops6.metrics(1000.0)
        self.assertEqual(m["on_shift"], 1)
        self.assertEqual(m["ops6_policy_version"], "service-ops6-v1")
        self.assertEqual(m["gov_policy_version"], "service-gov5-v1")


if __name__ == "__main__":
    unittest.main()
