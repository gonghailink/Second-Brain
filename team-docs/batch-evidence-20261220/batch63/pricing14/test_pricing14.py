import copy
import unittest

from pricing14 import SurvivalOversightReview


class TestPricing14(unittest.TestCase):
    def setUp(self):
        self.x = SurvivalOversightReview()
        self.o, self.v, self.a = self.x.o, self.x.v, self.x.a
        self.pack = self.x.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.x.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave", "erin", "frank"):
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

    def _open_tracking(self):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.o.open_retest_tracking(p["pid"], "dave")
        return p["pid"]

    def _completion_overseen(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")

    def test_completion_review_fourth_person(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        with self.assertRaises(ValueError):  # 未监督不可复核
            self.x.review_completion_oversight(
                "2026-12", "dual_sign", "dave", "e4")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.assertEqual(self.x.completion_review_status(
            "2026-12")["verdict"], "不过")
        for actor in ("alice", "bob", "carol"):
            with self.assertRaises(ValueError):
                self.x.review_completion_oversight(
                    "2026-12", "dual_sign", actor, "e4")
        out = self.x.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(self.x.completion_review_status(
            "2026-12")["verdict"], "过")

    def test_dispute_review_not_confirmed(self):
        with self.assertRaises(ValueError):
            self.x.review_dispute_oversight("2026-12", "frank", "ev")
        self.x.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")
        self.v.open_dispute_case("2026-12", "carol")
        self.v.resolve_dispute_case("2026-12", "dave", "upheld", "ev")
        self.o.oversee_dispute("2026-12", "erin", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin"):
            with self.assertRaises(ValueError):
                self.x.review_dispute_oversight("2026-12", actor, "ev")
        out = self.x.review_dispute_oversight("2026-12", "frank", "ev")
        self.assertFalse(out["receipt_confirmed"])
        self.assertEqual(self.a.publish_receipts["2026-12"]["status"],
                         "disputed")

    def test_retest_escalation_assumptions_and_confirm(self):
        pid = self._open_tracking()
        out = self.x.escalate_retest_tracking(pid, "2026-12-30", "erin")
        self.assertEqual(out["verdict"], "待补")  # 假设缺失不编造
        self.assertFalse(out["escalated"])
        out = self.x.escalate_retest_tracking(
            pid, "2026-12-30", "erin", opened_on="2026-12-23",
            max_age_days=14)
        self.assertEqual(out["verdict"], "过")  # 未超龄
        out = self.x.escalate_retest_tracking(
            pid, "2027-01-10", "erin", opened_on="2026-12-23",
            max_age_days=14)
        self.assertEqual(out["verdict"], "不过")
        self.assertTrue(out["escalated"])
        self.assertFalse(out["tracking_closed"])
        self.assertFalse(out["fixed_claimed"])
        for actor in ("erin", "dave"):  # 升级人/认领人自确认
            with self.assertRaises(ValueError):
                self.x.confirm_retest_escalation(pid, actor, "ev")
        out = self.x.confirm_retest_escalation(pid, "frank", "ev")
        self.assertEqual(out["confirmed_by"], "frank")
        self.assertEqual(self.o.retest_tracking[pid]["status"], "open")

    def test_sla_review(self):
        with self.assertRaises(ValueError):
            self.x.review_sla_oversight("dave", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.v.register_sla_review_done("2027-01-25", "bob", "ev")
        self.o.oversee_sla_done("carol", "ev")
        for actor in ("alice", "bob", "carol"):
            with self.assertRaises(ValueError):
                self.x.review_sla_oversight(actor, "ev")
        out = self.x.review_sla_oversight("dave", "ev")
        self.assertFalse(out["auto_reviewed"])
        with self.assertRaises(ValueError):  # 重复复核
            self.x.review_sla_oversight("erin", "ev")

    def test_extension_review_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.v.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        self.v.approve_extension(ext["eid"], "carol")
        with self.assertRaises(ValueError):  # 未监督不可复核
            self.x.review_extension_oversight(ext["eid"], "erin", "ev")
        self.o.oversee_extension(ext["eid"], "dave", "ev")
        for actor in ("alice", "bob", "carol", "dave"):
            with self.assertRaises(ValueError):
                self.x.review_extension_oversight(ext["eid"], actor, "ev")
        out = self.x.review_extension_oversight(ext["eid"], "erin", "ev")
        self.assertTrue(out["was_overdue"])
        self.assertFalse(out["due_changed"])

    def test_annual_oversight(self):
        with self.assertRaises(ValueError):
            self.x.oversee_annual_done("carol", "ev")
        self.x.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.v.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        self.o.register_annual_review_done("2027-12-25", "bob", "ev")
        for actor in ("alice", "bob"):
            with self.assertRaises(ValueError):
                self.x.oversee_annual_done(actor, "ev")
        out = self.x.oversee_annual_done("carol", "ev")
        self.assertFalse(out["last_reviewed_changed"])
        self.assertFalse(out["cron_mounted"])
        with self.assertRaises(ValueError):  # 重复监督
            self.x.oversee_annual_done("dave", "ev")

    def test_pack_honest_pending(self):
        pack = self.x.oversight_review_pack("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("oversight", pack["pending"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_pack_bad_on_unreviewed_oversight(self):
        self._completion_overseen()
        pack = self.x.oversight_review_pack("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_pack_bad_on_escalation(self):
        pid = self._open_tracking()
        self.x.escalate_retest_tracking(
            pid, "2027-01-10", "erin", opened_on="2026-12-23",
            max_age_days=14)
        pack = self.x.oversight_review_pack("2027-01-10", "2026-12")
        self.assertEqual(pack["verdict"], "不过")
        self.assertIn(pid, pack["retest_escalated"])

    def test_checkpoint_deepcopy_and_drain(self):
        self._completion_overseen()
        self.x.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        snap = self.x.checkpoint()
        self.x.completion_reviews.clear()  # 活引用不污染包体
        x2 = SurvivalOversightReview()
        self.assertTrue(x2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", x2.completion_reviews)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_reviews"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalOversightReview().restore(bad)
        drain = x2.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing14:")
                            for r in drain["rows"]))
        self.assertEqual(x2.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(x2.verify_audit())

    def test_guards_no_evidence_dup(self):
        self._completion_overseen()
        with self.assertRaises(ValueError):  # 无证据
            self.x.review_completion_oversight(
                "2026-12", "dual_sign", "dave", "")
        self.x.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        with self.assertRaises(ValueError):  # 重复复核
            self.x.review_completion_oversight(
                "2026-12", "dual_sign", "erin", "e5")

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.x.review_dispute_oversight(
                       "2026-12", "bot", "ev", actor_kind="ai"),
                   lambda: self.x.escalate_retest_tracking(
                       "p1", "2026-12-30", "bot", actor_kind="ai"),
                   lambda: self.x.oversee_annual_done(
                       "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
