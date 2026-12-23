import copy
import unittest

from pricing13 import SurvivalOversight


class TestPricing13(unittest.TestCase):
    def setUp(self):
        self.x = SurvivalOversight()
        self.v, self.a = self.x.v, self.x.a
        self.pack = self.x.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.x.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave", "erin"):
            self.x.ops.register_duty(p)

    def _bad_channel(self):
        self.x.c.sync_chase_sla("2026-12-20")
        nids = self.x.c.sync_chase_sla("2026-12-23")
        for nid in nids[:3]:
            for _ in range(3):
                self.x.c.fail_notice(nid)
        for nid in nids[3:5]:
            self.x.c.ack_notice(nid, "alice")
        return nids

    def _disputed_resolved(self):
        self.x.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")
        self.v.open_dispute_case("2026-12", "carol")
        self.v.resolve_dispute_case("2026-12", "dave", "upheld", "ev")

    def test_completion_oversight_third_person(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        with self.assertRaises(ValueError):  # 未复核不可监督
            self.x.oversee_completion("2026-12", "dual_sign", "carol", "e2")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.assertEqual(self.x.completion_oversight_status(
            "2026-12")["verdict"], "不过")
        for actor in ("alice", "bob"):
            with self.assertRaises(ValueError):
                self.x.oversee_completion("2026-12", "dual_sign", actor, "e3")
        out = self.x.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(self.x.completion_oversight_status(
            "2026-12")["verdict"], "过")

    def test_dispute_oversight_not_confirmed(self):
        with self.assertRaises(ValueError):
            self.x.oversee_dispute("2026-12", "erin", "ev")
        self._disputed_resolved()
        for actor in ("alice", "bob", "carol", "dave"):
            with self.assertRaises(ValueError):
                self.x.oversee_dispute("2026-12", actor, "ev")
        out = self.x.oversee_dispute("2026-12", "erin", "ev")
        self.assertFalse(out["receipt_confirmed"])
        self.assertEqual(self.a.publish_receipts["2026-12"]["status"],
                         "disputed")

    def test_retest_tracking_real_health_gate(self):
        nids = self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        with self.assertRaises(ValueError):  # 未复测不开跟踪
            self.x.open_retest_tracking(p["pid"], "dave")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.x.open_retest_tracking(p["pid"], "dave")
        with self.assertRaises(ValueError):  # 实账仍坏拒关
            self.x.close_retest_tracking(p["pid"], "erin", "ev")
        for nid in nids[:2]:  # 补回执,失败率 3/5→1/5 转过
            self.x.c.ack_notice(nid, "alice")
        with self.assertRaises(ValueError):  # 认领人自关
            self.x.close_retest_tracking(p["pid"], "dave", "ev")
        out = self.x.close_retest_tracking(p["pid"], "erin", "ev")
        self.assertEqual(out["status"], "closed")
        self.assertEqual(out["health"]["verdict"], "过")

    def test_sla_oversight(self):
        with self.assertRaises(ValueError):
            self.x.oversee_sla_done("carol", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.v.register_sla_review_done("2027-01-25", "bob", "ev")
        for actor in ("alice", "bob"):
            with self.assertRaises(ValueError):
                self.x.oversee_sla_done(actor, "ev")
        out = self.x.oversee_sla_done("carol", "ev")
        self.assertFalse(out["auto_reviewed"])
        with self.assertRaises(ValueError):  # 重复监督
            self.x.oversee_sla_done("dave", "ev")

    def test_extension_oversight_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.v.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        with self.assertRaises(ValueError):  # 未批准不可复核
            self.x.oversee_extension(ext["eid"], "dave", "ev")
        self.v.approve_extension(ext["eid"], "carol")
        for actor in ("alice", "bob", "carol"):
            with self.assertRaises(ValueError):
                self.x.oversee_extension(ext["eid"], actor, "ev")
        out = self.x.oversee_extension(ext["eid"], "dave", "ev")
        self.assertTrue(out["was_overdue"])
        self.assertFalse(out["due_changed"])

    def test_annual_review_done_only_when_due(self):
        with self.assertRaises(ValueError):  # 周期未登记
            self.x.register_annual_review_done("2027-12-25", "bob", "ev")
        self.x.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.v.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        with self.assertRaises(ValueError):  # 未到期不冒充
            self.x.register_annual_review_done("2027-06-01", "bob", "ev")
        with self.assertRaises(ValueError):  # 周期登记人自登记
            self.x.register_annual_review_done("2027-12-25", "alice", "ev")
        rec = self.x.register_annual_review_done("2027-12-25", "bob", "ev")
        self.assertFalse(rec["cron_mounted"])
        self.assertEqual(self.v.annual_review_status(
            "2027-12-26")["verdict"], "过")

    def test_oversight_pack_honest_pending(self):
        pack = self.x.oversight_pack("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("review", pack["pending"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_oversight_pack_bad_on_unoversighted(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        pack = self.x.oversight_pack("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_checkpoint_deepcopy_and_drain(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.x.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        snap = self.x.checkpoint()
        self.x.completion_oversight.clear()  # 活引用不污染包体
        x2 = SurvivalOversight()
        self.assertTrue(x2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", x2.completion_oversight)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_oversight"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalOversight().restore(bad)
        drain = x2.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing13:")
                            for r in drain["rows"]))
        self.assertEqual(x2.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(x2.verify_audit())

    def test_oversight_guards_no_evidence_dup(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        with self.assertRaises(ValueError):  # 无证据
            self.x.oversee_completion("2026-12", "dual_sign", "carol", "")
        self.x.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        with self.assertRaises(ValueError):  # 重复监督
            self.x.oversee_completion("2026-12", "dual_sign", "dave", "e4")

    def test_pack_bad_on_open_retest_tracking(self):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.x.open_retest_tracking(p["pid"], "dave")
        pack = self.x.oversight_pack("2026-12-23", "2026-12")
        self.assertEqual(pack["verdict"], "不过")
        self.assertIn(p["pid"], pack["retest_open"])

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.x.oversee_dispute(
                       "2026-12", "bot", "ev", actor_kind="ai"),
                   lambda: self.x.open_retest_tracking(
                       "p1", "bot", actor_kind="ai"),
                   lambda: self.x.register_annual_review_done(
                       "2027-12-25", "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
