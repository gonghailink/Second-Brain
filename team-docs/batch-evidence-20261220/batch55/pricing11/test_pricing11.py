import copy
import unittest

from pricing11 import SurvivalAssurance


class TestPricing11(unittest.TestCase):
    def setUp(self):
        self.a = SurvivalAssurance()
        self.pack = self.a.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.a.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave"):
            self.a.ops.register_duty(p)

    def _bad_channel(self):
        self.a.c.sync_chase_sla("2026-12-20")
        nids = self.a.c.sync_chase_sla("2026-12-23")
        for nid in nids[:3]:
            for _ in range(3):
                self.a.c.fail_notice(nid)
        for nid in nids[3:5]:
            self.a.c.ack_notice(nid, "alice")

    def test_completion_on_time_and_status(self):
        rec = self.a.register_completion(
            "2026-12", "close_archive", "2027-01-03", "ev", "alice")
        self.assertFalse(rec["late"])
        self.assertFalse(rec["auto_executed"])
        st = self.a.rhythm_status11("2026-12", "2027-01-04")
        self.assertNotIn("close_archive", st["overdue"])
        self.assertIn("dual_sign", st["overdue"] if False else
                      [r["task"] for r in st["rows"] if not r["done"]])

    def test_completion_late_not_whitewashed(self):
        rec = self.a.register_completion(
            "2026-12", "dual_sign", "2027-01-08", "ev", "alice")
        self.assertTrue(rec["late"])
        self.assertEqual(rec["late_days"], 3)
        st = self.a.rhythm_status11("2026-12", "2027-01-08")
        self.assertEqual(st["late_done"], ["dual_sign"])

    def test_completion_guards(self):
        with self.assertRaises(ValueError):
            self.a.register_completion("2026-12", "nope", "2027-01-03", "ev", "alice")
        with self.assertRaises(ValueError):
            self.a.register_completion("2026-12", "close_archive",
                                       "2027-01-03", "", "alice")
        with self.assertRaises(ValueError):
            self.a.register_completion("2026-12", "close_archive", "2027-01-03",
                                       "ev", "bot", actor_kind="ai")
        self.a.register_completion("2026-12", "close_archive",
                                   "2027-01-03", "ev", "alice")
        with self.assertRaises(ValueError):  # 重复登记
            self.a.register_completion("2026-12", "close_archive",
                                       "2027-01-03", "ev", "bob")

    def test_publish_receipt_requires_published(self):
        self.a.r.request_publish("2026-12", "2026-12-20", "alice")  # blocked
        with self.assertRaises(ValueError):
            self.a.register_publish_receipt("2026-12", "web", "rh", "alice")

    def test_publish_receipt_review_guards(self):
        # 合成 published 状态只验本层回执闸,不冒充真发布流程已通
        self.a.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        rec = self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.assertFalse(rec["channel_verified_by_prototype"])
        with self.assertRaises(ValueError):  # 登记人自复核
            self.a.review_publish_receipt("2026-12", "alice", "confirmed", "ev")
        out = self.a.review_publish_receipt("2026-12", "bob", "confirmed", "ev")
        self.assertEqual(out["status"], "confirmed")
        with self.assertRaises(ValueError):
            self.a.register_publish_receipt("2026-12", "web", "rh", "carol")

    def test_annual_publication_dual_confirm(self):
        with self.assertRaises(ValueError):
            self.a.sign_annual_publication("2026", "alice")
        # 合成登记状态只验双签闸
        self.a.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        with self.assertRaises(ValueError):  # 同人双签
            self.a.sign_annual_publication("2026", "alice")
        out = self.a.sign_annual_publication("2026", "bob")
        self.assertEqual(out["status"], "confirmed")

    def test_switch_requires_bad_health(self):
        with self.assertRaises(ValueError):  # 样本不足待补不提案
            self.a.propose_channel_switch("sms", "rh", "alice")

    def test_switch_governance_no_auto(self):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.assertFalse(p["auto_switched"])
        with self.assertRaises(ValueError):  # 未批准登记执行
            self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        with self.assertRaises(ValueError):  # 自批
            self.a.approve_channel_switch(p["pid"], "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        with self.assertRaises(ValueError):  # 批准人登记执行
            self.a.register_switch_execution(p["pid"], "bob", "rcpt")
        out = self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.assertEqual(out["status"], "executed_registered")
        self.assertFalse(out["auto_switched"])

    def test_sla_review_cycle(self):
        self.assertEqual(self.a.sla_review_status("2026-12-20")["verdict"], "待补")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.assertEqual(self.a.sla_review_status("2027-01-10")["verdict"], "过")
        st = self.a.sla_review_status("2027-01-25")
        self.assertEqual(st["verdict"], "不过")
        self.assertTrue(st["review_due"])
        self.assertFalse(st["cron_mounted"])
        self.assertFalse(st["auto_reviewed"])

    def test_action_items(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        with self.assertRaises(ValueError):  # 负责人自验收
            self.a.accept_action_item(item["aid"], "alice", "ev")
        st = self.a.action_status("2026-12-26")
        self.assertEqual(st["overdue"], [item["aid"]])
        self.assertEqual(st["verdict"], "不过")
        out = self.a.accept_action_item(item["aid"], "bob", "ev")
        self.assertEqual(out["status"], "accepted")
        self.assertEqual(self.a.action_status("2026-12-26")["verdict"], "过")

    def test_assurance_pack_honest_pending(self):
        pack = self.a.assurance_pack("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")  # 渠道/SLA复核/跑道无真值
        self.assertIn("runway", pack["pending"])
        self.assertFalse(pack["cron_mounted"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_assurance_pack_bad_channel(self):
        self._bad_channel()
        pack = self.a.assurance_pack(
            "2026-12-20", "2026-12",
            runway_assumptions={"cash_yuan": 3000, "monthly_burn_yuan": 300})
        self.assertEqual(pack["channel"]["verdict"], "不过")
        self.assertEqual(pack["verdict"], "不过")

    def test_checkpoint_restore_and_drain(self):
        self.a.register_completion("2026-12", "close_archive",
                                   "2027-01-03", "ev", "alice")
        snap = self.a.checkpoint()
        a2 = SurvivalAssurance()
        self.assertTrue(a2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:close_archive", a2.completions)
        bad = copy.deepcopy(snap)
        bad["body"]["completions"]["2026-12:close_archive"]["late"] = True
        with self.assertRaises(ValueError):
            SurvivalAssurance().restore(bad)
        drain = self.a.audit_drain()
        self.assertTrue(all(x["event_id"].startswith("pricing11:")
                            for x in drain["rows"]))
        self.assertEqual(self.a.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(self.a.verify_audit())

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.a.add_action_item("alice", "2026-12-25", "th",
                                                  "bot", actor_kind="ai"),
                   lambda: self.a.register_sla_review_cycle(
                       30, "2026-12-20", "bot", actor_kind="ai"),
                   lambda: self.a.sign_annual_publication(
                       "2026", "bot", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
