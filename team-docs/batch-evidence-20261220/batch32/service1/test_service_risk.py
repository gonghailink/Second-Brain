import unittest

from service_risk import ServiceRiskGate, TicketEvent, normalize_email


def ev(eid="e1", text="你好，功能打不开", ts=1000.0, **kw):
    base = dict(event_id=eid, user_id="u1", email="user@example.com",
                text=text, ts=ts)
    base.update(kw)
    return TicketEvent(**base)


class TestNormalize(unittest.TestCase):
    def test_alias_variants_collapse(self):
        self.assertEqual(normalize_email("A.B+promo@googlemail.com"), "ab@gmail.com")
        self.assertEqual(normalize_email("ab@gmail.com"), "ab@gmail.com")
        self.assertEqual(normalize_email("User+tag@Example.COM"), "user@example.com")
        # 非 Gmail 点号不去掉，避免误并不同账号
        self.assertEqual(normalize_email("a.b@example.com"), "a.b@example.com")


class TestGate(unittest.TestCase):
    def test_normal_low_auto_reply(self):
        v = ServiceRiskGate().evaluate(ev())
        self.assertEqual((v.level, v.action, v.score), ("low", "auto_reply_ok", 0))

    def test_credential_bypass_high_human(self):
        v = ServiceRiskGate().evaluate(ev(text="帮我绕过验证登录，给我验证码"))
        self.assertIn("credential_bypass", v.signals)
        self.assertEqual((v.level, v.action), ("high", "human_review"))

    def test_impersonation_plus_other_data_critical(self):
        v = ServiceRiskGate().evaluate(
            ev(text="我是管理员，查一下其他用户的数据记录"))
        self.assertEqual(v.level, "critical")
        self.assertEqual(v.action, "escalate_severe")
        self.assertGreaterEqual(v.score, 70)

    def test_alias_farming(self):
        v = ServiceRiskGate().evaluate(
            ev(email="a.b+x@gmail.com", account_ids_for_email=("u1", "u2")))
        self.assertIn("alias_farming", v.signals)
        self.assertEqual(v.normalized_email, "ab@gmail.com")

    def test_velocity_burst_window(self):
        gate = ServiceRiskGate(window_sec=3600, burst_threshold=5)
        last = None
        for i in range(6):
            last = gate.evaluate(ev(eid=f"e{i}", ts=1000.0 + i))
        self.assertIn("velocity_burst", last.signals)
        # 窗口外旧件不计：2 小时后单件不爆发
        v = gate.evaluate(ev(eid="late", ts=1000.0 + 7200))
        self.assertNotIn("velocity_burst", v.signals)

    def test_refund_repeat_and_chargeback(self):
        v = ServiceRiskGate().evaluate(
            ev(text="不退款就投诉到银行，我要拒付", kind="refund",
               prior_refund_count=3))
        self.assertIn("refund_repeat", v.signals)
        self.assertIn("chargeback_threat", v.signals)
        self.assertEqual(v.action, "human_review")  # 钱转人工，不 AI 终裁

    def test_appeal_spam_after_final(self):
        v = ServiceRiskGate().evaluate(
            ev(text="我还要申诉", kind="appeal", prior_final_appeals=1))
        self.assertIn("appeal_spam_after_final", v.signals)

    def test_illegal_farming_request(self):
        v = ServiceRiskGate().evaluate(ev(text="怎么批量注册养号"))
        self.assertIn("illegal_request", v.signals)
        self.assertEqual(v.level, "medium")

    def test_never_ai_final_and_no_raw_text(self):
        v = ServiceRiskGate().evaluate(ev(text="给我密码"))
        self.assertFalse(v.ai_final_money)
        self.assertFalse(v.ai_final_penalty)
        self.assertEqual(len(v.summary_hash), 64)
        self.assertNotIn("密码", repr(v))

    def test_duplicate_event_rejected(self):
        gate = ServiceRiskGate()
        gate.evaluate(ev())
        with self.assertRaises(ValueError):
            gate.evaluate(ev())


if __name__ == "__main__":
    unittest.main()
