import copy
import unittest

from pricing17 import SurvivalClosureOversightReview


class TestPricing17(unittest.TestCase):
    def setUp(self):
        self.z = SurvivalClosureOversightReview()
        self.y, self.x, self.w = self.z.y, self.z.x, self.z.w
        self.o, self.v, self.a = self.z.o, self.z.v, self.z.a
        self.pack = self.z.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.z.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave", "erin", "frank",
                  "grace", "heidi", "ivan", "judy"):
            self.z.ops.register_duty(p)

    def _bad_channel(self):
        self.z.c.sync_chase_sla("2026-12-20")
        nids = self.z.c.sync_chase_sla("2026-12-23")
        for nid in nids[:3]:
            for _ in range(3):
                self.z.c.fail_notice(nid)
        for nid in nids[3:5]:
            self.z.c.ack_notice(nid, "alice")
        return nids

    def _escalation_reviewed(self, review=True):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.o.open_retest_tracking(p["pid"], "dave")
        self.w.escalate_retest_tracking(
            p["pid"], "2027-01-10", "erin",
            opened_on="2026-12-23", max_age_days=14)
        self.w.confirm_retest_escalation(p["pid"], "frank", "ev")
        self.x.oversee_retest_escalation(p["pid"], "grace", "ev")
        if review:
            self.y.review_escalation_oversight(p["pid"], "heidi", "ev")
        return p["pid"]

    def _completion_overseen(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        self.y.oversee_completion_closure(
            "2026-12", "dual_sign", "frank", "e6")

    def test_completion_review_seventh_person(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        with self.assertRaises(ValueError):  # 未监督不可复核
            self.z.review_completion_oversight(
                "2026-12", "dual_sign", "grace", "e7")
        self.y.oversee_completion_closure(
            "2026-12", "dual_sign", "frank", "e6")
        self.assertEqual(self.z.completion_review_status(
            "2026-12")["verdict"], "不过")
        for actor in ("alice", "bob", "carol", "dave", "erin", "frank"):
            with self.assertRaises(ValueError):
                self.z.review_completion_oversight(
                    "2026-12", "dual_sign", actor, "e7")
        out = self.z.review_completion_oversight(
            "2026-12", "dual_sign", "grace", "e7")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(self.z.completion_review_status(
            "2026-12")["verdict"], "过")

    def test_dispute_review_not_confirmed(self):
        with self.assertRaises(ValueError):
            self.z.review_dispute_oversight("2026-12", "ivan", "ev")
        self.z.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")
        self.v.open_dispute_case("2026-12", "carol")
        self.v.resolve_dispute_case("2026-12", "dave", "upheld", "ev")
        self.o.oversee_dispute("2026-12", "erin", "ev")
        self.w.review_dispute_oversight("2026-12", "frank", "ev")
        self.x.review_dispute_closure("2026-12", "grace", "ev")
        self.y.oversee_dispute_closure("2026-12", "heidi", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin", "frank",
                      "grace", "heidi"):
            with self.assertRaises(ValueError):
                self.z.review_dispute_oversight("2026-12", actor, "ev")
        out = self.z.review_dispute_oversight("2026-12", "ivan", "ev")
        self.assertFalse(out["receipt_confirmed"])
        self.assertEqual(self.a.publish_receipts["2026-12"]["status"],
                         "disputed")

    def test_escalation_oversight_needs_review(self):
        pid = self._escalation_reviewed(review=False)
        with self.assertRaises(ValueError):  # 未复核不可监督冒充
            self.z.oversee_escalation_review(pid, "ivan", "ev")
        self.y.review_escalation_oversight(pid, "heidi", "ev")
        self.assertEqual(
            self.z.escalation_oversight_status()["verdict"], "不过")
        for actor in ("erin", "frank", "dave", "grace", "heidi"):
            with self.assertRaises(ValueError):
                self.z.oversee_escalation_review(pid, actor, "ev")
        out = self.z.oversee_escalation_review(pid, "ivan", "ev")
        self.assertFalse(out["tracking_closed"])
        self.assertFalse(out["fixed_claimed"])
        self.assertFalse(out["auto_switched"])
        self.assertEqual(
            self.z.escalation_oversight_status()["verdict"], "过")
        self.assertEqual(self.o.retest_tracking[pid]["status"], "open")

    def test_sla_review(self):
        with self.assertRaises(ValueError):
            self.z.review_sla_oversight("grace", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.v.register_sla_review_done("2027-01-25", "bob", "ev")
        self.o.oversee_sla_done("carol", "ev")
        self.w.review_sla_oversight("dave", "ev")
        self.x.review_sla_closure("erin", "ev")
        self.y.oversee_sla_closure("frank", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin", "frank"):
            with self.assertRaises(ValueError):
                self.z.review_sla_oversight(actor, "ev")
        out = self.z.review_sla_oversight("grace", "ev")
        self.assertFalse(out["auto_reviewed"])
        with self.assertRaises(ValueError):  # 重复复核
            self.z.review_sla_oversight("heidi", "ev")

    def test_extension_review_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.v.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        self.v.approve_extension(ext["eid"], "carol")
        self.o.oversee_extension(ext["eid"], "dave", "ev")
        self.w.review_extension_oversight(ext["eid"], "erin", "ev")
        self.x.review_extension_closure(ext["eid"], "frank", "ev")
        with self.assertRaises(ValueError):  # 未监督不可复核
            self.z.review_extension_oversight(ext["eid"], "heidi", "ev")
        self.y.oversee_extension_closure(ext["eid"], "grace", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin", "frank",
                      "grace"):
            with self.assertRaises(ValueError):
                self.z.review_extension_oversight(ext["eid"], actor, "ev")
        out = self.z.review_extension_oversight(ext["eid"], "heidi", "ev")
        self.assertTrue(out["was_overdue"])
        self.assertFalse(out["due_changed"])

    def test_annual_review(self):
        with self.assertRaises(ValueError):
            self.z.review_annual_oversight("frank", "ev")
        self.z.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.v.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        self.o.register_annual_review_done("2027-12-25", "bob", "ev")
        self.w.oversee_annual_done("carol", "ev")
        self.x.review_annual_oversight("dave", "ev")
        self.y.oversee_annual_closure("erin", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin"):
            with self.assertRaises(ValueError):
                self.z.review_annual_oversight(actor, "ev")
        out = self.z.review_annual_oversight("frank", "ev")
        self.assertFalse(out["last_reviewed_changed"])
        self.assertFalse(out["cron_mounted"])
        with self.assertRaises(ValueError):  # 重复复核
            self.z.review_annual_oversight("grace", "ev")

    def test_pack_honest_pending(self):
        pack = self.z.oversight_review_pack("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("closure_oversight", pack["pending"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_pack_bad_on_unreviewed_completion(self):
        self._completion_overseen()
        pack = self.z.oversight_review_pack("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_pack_bad_on_unoverseen_escalation(self):
        pid = self._escalation_reviewed()
        pack = self.z.oversight_review_pack("2027-01-10", "2026-12")
        self.assertEqual(pack["verdict"], "不过")
        self.assertIn(pid, pack["escalation_oversight"]["unoverseen"])

    def test_checkpoint_deepcopy_and_drain(self):
        self._completion_overseen()
        self.z.review_completion_oversight(
            "2026-12", "dual_sign", "grace", "e7")
        snap = self.z.checkpoint()
        self.z.completion_reviews.clear()  # 活引用不污染包体
        z2 = SurvivalClosureOversightReview()
        self.assertTrue(z2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", z2.completion_reviews)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_reviews"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalClosureOversightReview().restore(bad)
        drain = z2.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing17:")
                            for r in drain["rows"]))
        self.assertEqual(z2.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(z2.verify_audit())

    def test_guards_no_evidence_dup(self):
        self._completion_overseen()
        with self.assertRaises(ValueError):  # 无证据
            self.z.review_completion_oversight(
                "2026-12", "dual_sign", "grace", "")
        self.z.review_completion_oversight(
            "2026-12", "dual_sign", "grace", "e7")
        with self.assertRaises(ValueError):  # 重复复核
            self.z.review_completion_oversight(
                "2026-12", "dual_sign", "heidi", "e8")

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.z.review_dispute_oversight(
                       "2026-12", "bot", "ev", actor_kind="ai"),
                   lambda: self.z.oversee_escalation_review(
                       "p1", "bot", "ev", actor_kind="ai"),
                   lambda: self.z.review_annual_oversight(
                       "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
