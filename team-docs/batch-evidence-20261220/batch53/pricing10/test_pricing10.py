import copy
import unittest

from pricing10 import SurvivalRhythm


class TestPricing10(unittest.TestCase):
    def setUp(self):
        self.r = SurvivalRhythm()
        self.pack = self.r.ops.gov.close_and_archive(
            "2026-12", {"member": 11}, "2026-12-20")
        self.r.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave"):
            self.r.ops.register_duty(p)

    def test_rhythm_plan_no_cron(self):
        plan = self.r.rhythm_plan("2026-12")
        self.assertFalse(plan["cron_mounted"])
        self.assertFalse(plan["auto_executed"])
        self.assertEqual(plan["tasks"][0]["due"], "2027-01-03")
        self.assertEqual(plan["tasks"][-1]["due"], "2027-01-10")

    def test_rhythm_status_overdue(self):
        st = self.r.rhythm_status("2026-12", "2026-12-20")
        self.assertEqual(st["verdict"], "过")
        st = self.r.rhythm_status("2026-12", "2027-01-08",
                                  completed=("close_archive", "dual_sign"))
        self.assertEqual(st["verdict"], "不过")
        self.assertIn("freshness_check", st["overdue"])
        self.assertNotIn("close_archive", st["overdue"])

    def test_handover_dual_sign(self):
        self.r.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        pack = self.r.c.handover_pack("2026-12-20", "2026-12-20T09:00:00")
        bad = dict(pack, chase_open=999)
        with self.assertRaises(ValueError):  # 哈希不符
            self.r.register_handover(bad, "alice")
        h = self.r.register_handover(pack, "alice")
        with self.assertRaises(ValueError):
            self.r.sign_handover(h["hid"], "bot", actor_kind="ai")
        self.r.sign_handover(h["hid"], "alice")
        with self.assertRaises(ValueError):  # 同人双签
            self.r.sign_handover(h["hid"], "alice")
        out = self.r.sign_handover(h["hid"], "bob")
        self.assertEqual(out["status"], "signed")

    def test_sla_proposal_governance(self):
        with self.assertRaises(ValueError):
            self.r.propose_sla(7, 3, "rh", "alice")  # warn>=breach
        p = self.r.propose_sla(2, 5, "rh", "alice")
        self.assertEqual(self.r.sla["warn_days"], 3)  # 登记不偷改
        with self.assertRaises(ValueError):  # 未批准不可生效
            self.r.apply_sla(p["pid"], "bob")
        with self.assertRaises(ValueError):  # 自批
            self.r.approve_sla(p["pid"], "alice")
        self.r.approve_sla(p["pid"], "bob")
        self.assertEqual(self.r.sla["warn_days"], 3)  # 批准仍不生效
        out = self.r.apply_sla(p["pid"], "carol")
        self.assertEqual((out["warn_days"], out["breach_days"], out["version"]),
                         (2, 5, 2))

    def test_sla_apply_stale_version_rejected(self):
        p1 = self.r.propose_sla(2, 5, "rh", "alice")
        p2 = self.r.propose_sla(1, 4, "rh", "alice")
        self.r.approve_sla(p1["pid"], "bob")
        self.r.approve_sla(p2["pid"], "bob")
        self.r.apply_sla(p1["pid"], "carol")
        with self.assertRaises(ValueError):  # 旧版本提案冒充
            self.r.apply_sla(p2["pid"], "carol")

    def test_sync_sla10_uses_effective_threshold(self):
        p = self.r.propose_sla(1, 2, "rh", "alice")
        self.r.approve_sla(p["pid"], "bob")
        self.r.apply_sla(p["pid"], "carol")
        self.assertEqual(self.r.sync_chase_sla10("2026-12-20"), [])
        warn = self.r.sync_chase_sla10("2026-12-21")  # 新阈值 warn=1
        self.assertTrue(warn)
        self.assertTrue(all(self.r.c.notices[n]["level"] == "warn" for n in warn))

    def test_channel_health_sample_gate(self):
        h = self.r.notice_channel_health()
        self.assertEqual(h["verdict"], "待补")
        self.assertIsNone(h["failure_rate"])
        self.assertFalse(h["auto_switched"])

    def test_channel_health_failure_rate(self):
        self.r.c.sync_chase_sla("2026-12-20")
        nids = self.r.c.sync_chase_sla("2026-12-23")
        self.assertGreaterEqual(len(nids), 5)
        for nid in nids[:3]:  # 升级 3
            for _ in range(3):
                self.r.c.fail_notice(nid)
        for nid in nids[3:5]:  # 回执 2
            self.r.c.ack_notice(nid, "alice")
        h = self.r.notice_channel_health()
        self.assertEqual(h["sample"], 5)
        self.assertAlmostEqual(h["failure_rate"], 0.6)
        self.assertEqual(h["verdict"], "不过")
        self.assertFalse(h["auto_switched"])

    def test_publish_gate_blocked_honest(self):
        rec = self.r.request_publish("2026-12", "2026-12-20", "alice")
        self.assertEqual(rec["status"], "blocked")  # 三门未齐不冒充发布
        self.assertEqual(rec["readiness"]["verdict"], "待补")
        self.assertTrue(rec["amounts_are_suggestions"])
        with self.assertRaises(ValueError):
            self.r.sign_publish("2026-12", "2026-12-20", "bob")
        with self.assertRaises(ValueError):
            self.r.request_publish("2026-12", "2026-12-20", "bot",
                                   actor_kind="ai")

    def _receipt(self):
        p = self.r.ops.gov.propose_price("member", 39, "rh", "alice")
        self.r.ops.gov.approve_price(p["pid"], "bob")
        e = self.r.ops.plan_price_effect(p["pid"], "2027-02", "cohort", "bob")
        self.r.ops.execute_price_effect(e["eid"], "carol", "ev", "2027-02-01")
        rb = self.r.g.review_effect(e["eid"], "dave", "ev", "rollback")
        rid = rb["rollback_id"]
        self.r.g.approve_rollback(rid, "erin")
        self.r.c.register_rollback_receipt(rid, "frank", "rcpt")
        return rid

    def test_receipt_review_guards(self):
        rid = self._receipt()
        with self.assertRaises(ValueError):  # 执行人自复核
            self.r.review_receipt(rid, "frank", "confirmed", "ev")
        with self.assertRaises(ValueError):
            self.r.review_receipt(rid, "grace", "confirmed", "ev",
                                  actor_kind="ai")
        with self.assertRaises(ValueError):
            self.r.review_receipt(rid, "grace", "maybe", "ev")
        out = self.r.review_receipt(rid, "grace", "confirmed", "ev")
        self.assertFalse(out["running_price_changed_by_prototype"])
        with self.assertRaises(ValueError):  # 重复复核
            self.r.review_receipt(rid, "heidi", "disputed", "ev")

    def test_annual_publication_requires_sign(self):
        with self.assertRaises(ValueError):
            self.r.register_annual_publication("2026", "alice")

    def test_quality_review_sample_gate(self):
        out = self.r.quality_review(["alice", "bob"], "dh")
        self.assertEqual(out["verdict"], "待补")
        self.assertFalse(out["held"])
        self.assertFalse(out["auto_changed"])

    def test_runway_estimate_honest(self):
        self.assertEqual(self.r.runway_estimate()["verdict"], "待补")
        self.assertIsNone(self.r.runway_estimate(
            {"cash_yuan": 1000})["runway_months"])
        out = self.r.runway_estimate(
            {"cash_yuan": 3000, "monthly_burn_yuan": 300})
        self.assertEqual(out["runway_months"], 10)
        self.assertEqual(out["verdict"], "过")
        self.assertEqual(self.r.runway_estimate(
            {"cash_yuan": 300, "monthly_burn_yuan": 300})["verdict"], "不过")

    def test_daily_pack10(self):
        self.r.request_publish("2026-12", "2026-12-20", "alice")
        d = self.r.daily_pack10("2026-12-20", "2026-12")
        self.assertEqual(d["publication"], "blocked")
        self.assertFalse(d["cron_mounted"])
        self.assertFalse(d["ai_final_money"])
        self.assertTrue(d["pack_hash"])

    def test_checkpoint_restore_and_drain(self):
        self.r.request_publish("2026-12", "2026-12-20", "alice")
        snap = self.r.checkpoint()
        r2 = SurvivalRhythm()
        self.assertTrue(r2.restore(copy.deepcopy(snap)))
        self.assertEqual(r2.publications["2026-12"]["status"], "blocked")
        bad = copy.deepcopy(snap)
        bad["body"]["sla"]["warn_days"] = 99
        with self.assertRaises(ValueError):
            SurvivalRhythm().restore(bad)
        drain = self.r.audit_drain()
        self.assertTrue(drain["rows"])
        self.assertTrue(all(x["event_id"].startswith("pricing10:")
                            for x in drain["rows"]))
        self.assertEqual(self.r.audit_drain(drain["cursor"])["rows"], [])
        self.assertTrue(self.r.verify_audit())


if __name__ == "__main__":
    unittest.main()
