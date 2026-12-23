import copy
import unittest

from pricing12 import SurvivalAssuranceReview


class TestPricing12(unittest.TestCase):
    def setUp(self):
        self.x = SurvivalAssuranceReview()
        self.a = self.x.a
        self.pack = self.x.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.x.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave"):
            self.x.ops.register_duty(p)

    def _bad_channel(self):
        self.x.c.sync_chase_sla("2026-12-20")
        nids = self.x.c.sync_chase_sla("2026-12-23")
        for nid in nids[:3]:
            for _ in range(3):
                self.x.c.fail_notice(nid)
        for nid in nids[3:5]:
            self.x.c.ack_notice(nid, "alice")

    def _disputed_receipt(self):
        # 合成 published 状态只验本层争议闸,不冒充真发布流程已通
        self.x.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")

    def test_late_completion_needs_review(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        st = self.x.completion_review_status("2026-12")
        self.assertEqual(st["verdict"], "不过")
        self.assertEqual(st["unreviewed_late"], ["2026-12:dual_sign"])
        with self.assertRaises(ValueError):  # 登记人自复核
            self.x.review_completion("2026-12", "dual_sign", "alice", "ev2")
        out = self.x.review_completion("2026-12", "dual_sign", "bob", "ev2")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(
            self.x.completion_review_status("2026-12")["verdict"], "过")

    def test_completion_review_guards(self):
        with self.assertRaises(ValueError):  # 未登记完成
            self.x.review_completion("2026-12", "dual_sign", "bob", "ev")
        self.a.register_completion("2026-12", "close_archive",
                                   "2027-01-03", "ev", "alice")
        with self.assertRaises(ValueError):  # 无证据
            self.x.review_completion("2026-12", "close_archive", "bob", "")
        self.x.review_completion("2026-12", "close_archive", "bob", "ev2")
        with self.assertRaises(ValueError):  # 重复复核
            self.x.review_completion("2026-12", "close_archive", "carol", "ev3")

    def test_dispute_case_flow(self):
        with self.assertRaises(ValueError):  # 未 disputed 不开案
            self.x.open_dispute_case("2026-12", "carol")
        self._disputed_receipt()
        case = self.x.open_dispute_case("2026-12", "carol")
        self.assertEqual(case["status"], "open")
        self.assertEqual(self.x.dispute_status()["verdict"], "不过")
        for actor in ("alice", "bob"):  # 登记/复核人不可处置
            with self.assertRaises(ValueError):
                self.x.resolve_dispute_case("2026-12", actor, "upheld", "ev")
        out = self.x.resolve_dispute_case("2026-12", "dave", "upheld", "ev")
        self.assertEqual(out["status"], "resolved")
        self.assertFalse(out["receipt_confirmed"])  # 原账不动
        self.assertEqual(
            self.a.publish_receipts["2026-12"]["status"], "disputed")
        self.assertEqual(self.x.dispute_status()["verdict"], "过")

    def test_switch_retest_still_bad_honest(self):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        with self.assertRaises(ValueError):  # 未执行不可复测
            self.x.register_switch_retest(p["pid"], "dave", "ev")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        with self.assertRaises(ValueError):  # 执行人自复测
            self.x.register_switch_retest(p["pid"], "carol", "ev")
        out = self.x.register_switch_retest(p["pid"], "dave", "ev")
        self.assertEqual(out["verdict"], "不过")  # 实账仍坏,不冒充已修复
        self.assertFalse(out["fixed_claimed"])

    def test_sla_review_done_only_when_due(self):
        with self.assertRaises(ValueError):  # 周期未登记
            self.x.register_sla_review_done("2026-12-20", "bob", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        with self.assertRaises(ValueError):  # 未到期不冒充
            self.x.register_sla_review_done("2027-01-10", "bob", "ev")
        with self.assertRaises(ValueError):  # 周期登记人自登记
            self.x.register_sla_review_done("2027-01-25", "alice", "ev")
        rec = self.x.register_sla_review_done("2027-01-25", "bob", "ev")
        self.assertFalse(rec["auto_reviewed"])
        self.assertEqual(
            self.a.sla_review_status("2027-01-26")["verdict"], "过")

    def test_extension_governance_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.x.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        self.assertTrue(ext["was_overdue"])
        for actor in ("bob", "alice"):  # 提案人/负责人不可批准
            with self.assertRaises(ValueError):
                self.x.approve_extension(ext["eid"], actor)
        self.x.approve_extension(ext["eid"], "carol")
        self.assertEqual(self.a.action_items[item["aid"]]["due"], "2027-01-05")
        self.assertTrue(self.a.action_items[item["aid"]]["was_overdue"])

    def test_extension_guards(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        with self.assertRaises(ValueError):  # 新期限不晚于原期限
            self.x.propose_extension(item["aid"], "2026-12-25", "rh",
                                     "bob", "2026-12-20")
        self.a.accept_action_item(item["aid"], "bob", "ev")
        with self.assertRaises(ValueError):  # 已验收不可延期
            self.x.propose_extension(item["aid"], "2027-01-05", "rh",
                                     "bob", "2026-12-20")

    def test_annual_review_cycle(self):
        self.assertEqual(
            self.x.annual_review_status("2026-12-20")["verdict"], "待补")
        with self.assertRaises(ValueError):  # 未双签确认
            self.x.register_annual_review_cycle("2026", 365, "2026-12-20",
                                                "alice")
        # 合成登记+双签状态只验本层节律闸
        self.x.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.x.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        self.assertEqual(
            self.x.annual_review_status("2027-06-01")["verdict"], "过")
        st = self.x.annual_review_status("2027-12-25")
        self.assertEqual(st["verdict"], "不过")
        self.assertFalse(st["cron_mounted"])

    def test_review_pack_honest_pending(self):
        pack = self.x.review_pack("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("annual_review", pack["pending"])
        self.assertFalse(pack["cron_mounted"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_review_pack_bad_on_unreviewed_late(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        pack = self.x.review_pack("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_checkpoint_restore_and_drain(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.x.review_completion("2026-12", "dual_sign", "bob", "ev2")
        snap = self.x.checkpoint()
        x2 = SurvivalAssuranceReview()
        self.assertTrue(x2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", x2.completion_reviews)
        self.assertIn("2026-12:dual_sign", x2.a.completions)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_reviews"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalAssuranceReview().restore(bad)
        drain = self.x.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing12:")
                            for r in drain["rows"]))
        self.assertEqual(self.x.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(self.x.verify_audit())

    def test_ai_rejected_everywhere(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        for fn in (lambda: self.x.open_dispute_case(
                       "2026-12", "bot", actor_kind="ai"),
                   lambda: self.x.propose_extension(
                       item["aid"], "2027-01-05", "rh", "bot",
                       "2026-12-20", actor_kind="ai"),
                   lambda: self.x.register_sla_review_done(
                       "2027-01-25", "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
