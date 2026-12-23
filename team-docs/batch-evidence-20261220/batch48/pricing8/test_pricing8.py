import copy
import unittest

from pricing8 import SurvivalGovernance


class TestPricing8(unittest.TestCase):
    def setUp(self):
        self.g = SurvivalGovernance()
        self.pack = self.g.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        self.g.ops.gov.raise_alerts(self.pack)
        self.g.ops.register_duty("alice")
        self.g.ops.register_duty("bob")
        self.g.ops.register_duty("carol")

    def test_shift_roster_overlap_and_ai(self):
        with self.assertRaises(ValueError):
            self.g.add_shift("mallory", "2026-12-20T08:00:00", "2026-12-20T12:00:00")
        with self.assertRaises(ValueError):
            self.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T12:00:00", kind="ai")
        self.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T12:00:00")
        with self.assertRaises(ValueError):
            self.g.add_shift("alice", "2026-12-20T11:00:00", "2026-12-20T13:00:00")
        with self.assertRaises(ValueError):
            self.g.add_shift("bob", "2026-12-20T12:00:00", "2026-12-20T12:00:00")

    def test_suggest_on_duty_pending_and_least_loaded(self):
        self.assertEqual(self.g.suggest_on_duty("2026-12-20T09:00:00")["verdict"], "待补")
        self.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        self.g.add_shift("bob", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        cid = self.g.ops.gov.open_alerts()[0]["case_id"]
        self.g.ops.gov.claim_alert(cid, "alice")
        s = self.g.suggest_on_duty("2026-12-20T09:00:00")
        self.assertEqual(s["person"], "bob")
        self.assertFalse(s["auto_claimed"])

    def test_coverage_gaps_plan_only(self):
        self.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        r = self.g.coverage_gaps("2026-12-20")
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(len(r["gaps"]), 2)
        self.assertFalse(r["auto_scheduled"])

    def test_chase_sync_dedupe(self):
        first = self.g.sync_chase("2026-12-20")
        self.assertTrue(first)
        self.assertEqual(self.g.sync_chase("2026-12-20"), [])
        items = {self.g.chase[c]["item"] for c in first}
        self.assertIn("input:S", items)
        self.assertIn("metric:churn", items)

    def test_chase_close_requires_real_freshness(self):
        cid = [c for c in self.g.sync_chase("2026-12-20")
               if self.g.chase[c]["item"] == "input:S"][0]
        with self.assertRaises(ValueError):
            self.g.claim_chase(cid, "bot", actor_kind="ai")
        self.g.claim_chase(cid, "alice")
        with self.assertRaises(ValueError):  # 仍待补不许关
            self.g.close_chase(cid, "alice", "ev", "2026-12-20")
        self.g.ops.gov.close.inputs.register("S", 5000, "情景演示非实账",
                                             "2026-12-20", "demo")
        with self.assertRaises(ValueError):  # 非认领人
            self.g.close_chase(cid, "bob", "ev", "2026-12-20")
        out = self.g.close_chase(cid, "alice", "ev", "2026-12-20")
        self.assertEqual(out["status"], "closed")

    def test_sign_close_dual_human(self):
        with self.assertRaises(ValueError):
            self.g.sign_close("2026-11", "alice")  # 未归档
        with self.assertRaises(ValueError):
            self.g.sign_close("2026-12", "bot", actor_kind="ai")
        r = self.g.sign_close("2026-12", "alice")
        self.assertEqual(r["status"], "pending")
        with self.assertRaises(ValueError):
            self.g.sign_close("2026-12", "alice")  # 同人双签
        r = self.g.sign_close("2026-12", "bob")
        self.assertEqual(r["status"], "signed")

    def _executed_effect(self):
        p = self.g.ops.gov.propose_price("member", 39, "rh", "alice")
        self.g.ops.gov.approve_price(p["pid"], "bob")
        e = self.g.ops.plan_price_effect(p["pid"], "2027-02", "cohort", "bob")
        self.g.ops.execute_price_effect(e["eid"], "carol", "ev", "2027-02-01")
        return e

    def test_review_effect_guards_and_ok(self):
        e = self._executed_effect()
        with self.assertRaises(ValueError):
            self.g.review_effect(e["eid"], "alice", "ev", "ok")   # 提案人
        with self.assertRaises(ValueError):
            self.g.review_effect(e["eid"], "carol", "ev", "ok")   # 执行人
        with self.assertRaises(ValueError):
            self.g.review_effect(e["eid"], "dave", "ev", "ok", actor_kind="ai")
        r = self.g.review_effect(e["eid"], "dave", "ev", "ok")
        self.assertEqual(r["outcome"], "ok")
        self.assertFalse(r["running_price_changed"])

    def test_review_rollback_register_and_approve(self):
        e = self._executed_effect()
        r = self.g.review_effect(e["eid"], "dave", "ev", "rollback")
        rid = r["rollback_id"]
        with self.assertRaises(ValueError):
            self.g.approve_rollback(rid, "dave")  # 自批
        out = self.g.approve_rollback(rid, "erin")
        self.assertEqual(out["status"], "approved")
        self.assertFalse(out["running_price_changed"])  # 只登记不改在跑价目

    def test_annual_rollup_pending_missing(self):
        r = self.g.annual_rollup(2026)
        self.assertEqual(r["verdict"], "待补")
        self.assertEqual(len(r["missing"]), 11)
        self.assertEqual(r["rows"], [])

    def test_annual_rollup_pass(self):
        for m in range(1, 12):
            self.g.ops.gov.close_and_archive(f"2026-{m:02d}", {"member": 11},
                                             f"2026-{m:02d}-20")
        r = self.g.annual_rollup(2026)
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["paying_avg"], 11.0)
        self.assertEqual(r["operating_pass_months"], 12)
        self.assertIsNone(r["runway_avg"])  # 待补不填零

    def test_daily_pack_honest_counts(self):
        self.g.sync_chase("2026-12-20")
        self.g.ops.sync_notices()
        d = self.g.daily_pack("2026-12-20")
        self.assertTrue(d["pack_hash"])
        self.assertGreater(d["chase_open"], 0)
        self.assertIn("input:S", d["freshness_pending"])
        self.assertFalse(d["ai_final_money"])
        self.assertNotIn("detail", d)

    def test_checkpoint_restore_tamper_and_audit(self):
        self.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        self.g.sync_chase("2026-12-20")
        self.g.sign_close("2026-12", "alice")
        snap = self.g.checkpoint()
        g2 = SurvivalGovernance()
        self.assertTrue(g2.restore(copy.deepcopy(snap)))
        self.assertEqual(g2.on_duty("2026-12-20T09:00:00"), ["alice"])
        self.assertEqual(g2.ops.gov.latest("2026-12")["paying"], 11)
        bad = copy.deepcopy(snap)
        bad["body"]["shifts"] = []
        with self.assertRaises(ValueError):
            g2.restore(bad)
        d = self.g.audit_drain(0)
        self.assertEqual(d["rows"][0]["event_id"], "pricing8:1")
        self.assertEqual(self.g.audit_drain(d["cursor"])["rows"], [])
        self.assertTrue(self.g.verify_audit())

    def test_empty_ledger_honest_pending(self):
        self.assertEqual(self.pack["operating"], "过")
        self.assertEqual(self.pack["team"], "待补")
        self.assertIsNone(self.pack["compute_quote"])


if __name__ == "__main__":
    unittest.main()
