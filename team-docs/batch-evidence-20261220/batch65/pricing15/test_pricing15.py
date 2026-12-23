import copy
import unittest

from pricing15 import SurvivalOversightClosure


class TestPricing15(unittest.TestCase):
    def setUp(self):
        self.x = SurvivalOversightClosure()
        self.w, self.o = self.x.w, self.x.o
        self.v, self.a = self.x.v, self.x.a
        self.pack = self.x.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.x.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave", "erin", "frank",
                  "grace", "heidi"):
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

    def _escalated(self, confirm=True):
        self._bad_channel()
        p = self.a.propose_channel_switch("sms", "rh", "alice")
        self.a.approve_channel_switch(p["pid"], "bob")
        self.a.register_switch_execution(p["pid"], "carol", "rcpt")
        self.v.register_switch_retest(p["pid"], "dave", "ev")
        self.o.open_retest_tracking(p["pid"], "dave")
        self.w.escalate_retest_tracking(
            p["pid"], "2027-01-10", "erin",
            opened_on="2026-12-23", max_age_days=14)
        if confirm:
            self.w.confirm_retest_escalation(p["pid"], "frank", "ev")
        return p["pid"]

    def _completion_reviewed(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        self.w.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")

    def test_completion_closure_fifth_person(self):
        self.a.register_completion("2026-12", "dual_sign",
                                   "2027-01-08", "ev", "alice")
        self.v.review_completion("2026-12", "dual_sign", "bob", "e2")
        self.o.oversee_completion("2026-12", "dual_sign", "carol", "e3")
        with self.assertRaises(ValueError):  # 未再复核不可收口复核
            self.x.review_completion_closure(
                "2026-12", "dual_sign", "erin", "e5")
        self.w.review_completion_oversight(
            "2026-12", "dual_sign", "dave", "e4")
        self.assertEqual(self.x.completion_closure_status(
            "2026-12")["verdict"], "不过")
        for actor in ("alice", "bob", "carol", "dave"):
            with self.assertRaises(ValueError):
                self.x.review_completion_closure(
                    "2026-12", "dual_sign", actor, "e5")
        out = self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        self.assertTrue(out["late"])
        self.assertFalse(out["record_changed"])
        self.assertEqual(self.x.completion_closure_status(
            "2026-12")["verdict"], "过")

    def test_dispute_closure_not_confirmed(self):
        with self.assertRaises(ValueError):
            self.x.review_dispute_closure("2026-12", "grace", "ev")
        self.x.r.publications["2026-12"] = {"month": "2026-12",
                                            "status": "published"}
        self.a.register_publish_receipt("2026-12", "web", "rh", "alice")
        self.a.review_publish_receipt("2026-12", "bob", "disputed", "ev")
        self.v.open_dispute_case("2026-12", "carol")
        self.v.resolve_dispute_case("2026-12", "dave", "upheld", "ev")
        self.o.oversee_dispute("2026-12", "erin", "ev")
        self.w.review_dispute_oversight("2026-12", "frank", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin", "frank"):
            with self.assertRaises(ValueError):
                self.x.review_dispute_closure("2026-12", actor, "ev")
        out = self.x.review_dispute_closure("2026-12", "grace", "ev")
        self.assertFalse(out["receipt_confirmed"])
        self.assertEqual(self.a.publish_receipts["2026-12"]["status"],
                         "disputed")

    def test_escalation_oversight_needs_confirm(self):
        pid = self._escalated(confirm=False)
        with self.assertRaises(ValueError):  # 未确认不可监督冒充
            self.x.oversee_retest_escalation(pid, "grace", "ev")
        self.w.confirm_retest_escalation(pid, "frank", "ev")
        self.assertEqual(
            self.x.escalation_oversight_status()["verdict"], "不过")
        for actor in ("erin", "frank", "dave"):  # 升级/确认/认领人
            with self.assertRaises(ValueError):
                self.x.oversee_retest_escalation(pid, actor, "ev")
        out = self.x.oversee_retest_escalation(pid, "grace", "ev")
        self.assertFalse(out["tracking_closed"])
        self.assertFalse(out["fixed_claimed"])
        self.assertFalse(out["auto_switched"])
        self.assertEqual(
            self.x.escalation_oversight_status()["verdict"], "过")
        self.assertEqual(self.o.retest_tracking[pid]["status"], "open")

    def test_sla_closure(self):
        with self.assertRaises(ValueError):
            self.x.review_sla_closure("erin", "ev")
        self.a.register_sla_review_cycle(30, "2026-12-20", "alice")
        self.v.register_sla_review_done("2027-01-25", "bob", "ev")
        self.o.oversee_sla_done("carol", "ev")
        self.w.review_sla_oversight("dave", "ev")
        for actor in ("alice", "bob", "carol", "dave"):
            with self.assertRaises(ValueError):
                self.x.review_sla_closure(actor, "ev")
        out = self.x.review_sla_closure("erin", "ev")
        self.assertFalse(out["auto_reviewed"])
        with self.assertRaises(ValueError):  # 重复复核
            self.x.review_sla_closure("frank", "ev")

    def test_extension_closure_was_overdue(self):
        item = self.a.add_action_item("alice", "2026-12-25", "th", "bob")
        ext = self.v.propose_extension(item["aid"], "2027-01-05", "rh",
                                       "bob", "2026-12-27")
        self.v.approve_extension(ext["eid"], "carol")
        self.o.oversee_extension(ext["eid"], "dave", "ev")
        with self.assertRaises(ValueError):  # 未再复核不可收口复核
            self.x.review_extension_closure(ext["eid"], "frank", "ev")
        self.w.review_extension_oversight(ext["eid"], "erin", "ev")
        for actor in ("alice", "bob", "carol", "dave", "erin"):
            with self.assertRaises(ValueError):
                self.x.review_extension_closure(ext["eid"], actor, "ev")
        out = self.x.review_extension_closure(ext["eid"], "frank", "ev")
        self.assertTrue(out["was_overdue"])
        self.assertFalse(out["due_changed"])

    def test_annual_closure(self):
        with self.assertRaises(ValueError):
            self.x.review_annual_oversight("dave", "ev")
        self.x.r.annual_publications["2026"] = {"year": "2026",
                                                "status": "registered"}
        self.a.sign_annual_publication("2026", "alice")
        self.a.sign_annual_publication("2026", "bob")
        self.v.register_annual_review_cycle("2026", 365, "2026-12-20",
                                            "alice")
        self.o.register_annual_review_done("2027-12-25", "bob", "ev")
        self.w.oversee_annual_done("carol", "ev")
        for actor in ("alice", "bob", "carol"):
            with self.assertRaises(ValueError):
                self.x.review_annual_oversight(actor, "ev")
        out = self.x.review_annual_oversight("dave", "ev")
        self.assertFalse(out["last_reviewed_changed"])
        self.assertFalse(out["cron_mounted"])
        with self.assertRaises(ValueError):  # 重复复核
            self.x.review_annual_oversight("erin", "ev")

    def test_pack_honest_pending(self):
        pack = self.x.closure_pack("2026-12-20", "2026-12")
        self.assertEqual(pack["verdict"], "待补")
        self.assertIn("review", pack["pending"])
        self.assertFalse(pack["ai_final_money"])
        self.assertTrue(pack["pack_hash"])

    def test_pack_bad_on_unclosed_completion(self):
        self._completion_reviewed()
        pack = self.x.closure_pack("2027-01-08", "2026-12")
        self.assertEqual(pack["verdict"], "不过")

    def test_pack_bad_on_unoverseen_escalation(self):
        pid = self._escalated()
        pack = self.x.closure_pack("2027-01-10", "2026-12")
        self.assertEqual(pack["verdict"], "不过")
        self.assertIn(pid, pack["escalation_oversight"]["unoverseen"])

    def test_checkpoint_deepcopy_and_drain(self):
        self._completion_reviewed()
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        snap = self.x.checkpoint()
        self.x.completion_closure.clear()  # 活引用不污染包体
        x2 = SurvivalOversightClosure()
        self.assertTrue(x2.restore(copy.deepcopy(snap)))
        self.assertIn("2026-12:dual_sign", x2.completion_closure)
        bad = copy.deepcopy(snap)
        bad["body"]["completion_closure"]["2026-12:dual_sign"]["late"] = False
        with self.assertRaises(ValueError):
            SurvivalOversightClosure().restore(bad)
        drain = x2.audit_drain()
        self.assertTrue(all(r["event_id"].startswith("pricing15:")
                            for r in drain["rows"]))
        self.assertEqual(x2.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(x2.verify_audit())

    def test_guards_no_evidence_dup(self):
        self._completion_reviewed()
        with self.assertRaises(ValueError):  # 无证据
            self.x.review_completion_closure(
                "2026-12", "dual_sign", "erin", "")
        self.x.review_completion_closure(
            "2026-12", "dual_sign", "erin", "e5")
        with self.assertRaises(ValueError):  # 重复复核
            self.x.review_completion_closure(
                "2026-12", "dual_sign", "frank", "e6")

    def test_ai_rejected_everywhere(self):
        for fn in (lambda: self.x.review_dispute_closure(
                       "2026-12", "bot", "ev", actor_kind="ai"),
                   lambda: self.x.oversee_retest_escalation(
                       "p1", "bot", "ev", actor_kind="ai"),
                   lambda: self.x.review_annual_oversight(
                       "bot", "ev", actor_kind="ai")):
            with self.assertRaises(ValueError):
                fn()


if __name__ == "__main__":
    unittest.main()
