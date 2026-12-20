import copy
import unittest

from pricing7 import SurvivalOps


class TestPricing7(unittest.TestCase):
    def setUp(self):
        self.ops = SurvivalOps()
        self.pack = self.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        self.ops.gov.raise_alerts(self.pack)

    def test_duty_human_only_and_suggest_pending(self):
        self.assertEqual(self.ops.suggest_assignee()["verdict"], "待补")
        with self.assertRaises(ValueError):
            self.ops.register_duty("bot", kind="ai")
        self.ops.register_duty("alice")
        self.ops.register_duty("bob")
        s = self.ops.suggest_assignee()
        self.assertEqual(s["verdict"], "过")
        self.assertFalse(s["auto_claimed"])

    def test_suggest_least_loaded(self):
        self.ops.register_duty("alice")
        self.ops.register_duty("bob")
        cid = self.ops.gov.open_alerts()[0]["case_id"]
        self.ops.gov.claim_alert(cid, "alice")
        self.assertEqual(self.ops.suggest_assignee()["person"], "bob")

    def test_notices_sync_dedupe_no_body(self):
        first = self.ops.sync_notices()
        self.assertTrue(first)
        self.assertEqual(self.ops.sync_notices(), [])
        n = self.ops.notices[first[0]]
        self.assertNotIn("detail", n)
        self.assertTrue(n["detail_hash"])

    def test_notice_ack_human_and_retry_escalate(self):
        nid = self.ops.sync_notices()[0]
        with self.assertRaises(ValueError):
            self.ops.ack_notice(nid, "bot", actor_kind="ai")
        for _ in range(3):
            n = self.ops.fail_notice(nid)
        self.assertEqual(n["status"], "escalated")
        self.ops.ack_notice(nid, "alice")
        with self.assertRaises(ValueError):
            self.ops.fail_notice(nid)

    def _approved(self):
        p = self.ops.gov.propose_price("member", 39, "rh", "alice")
        self.ops.gov.approve_price(p["pid"], "bob")
        return p

    def test_effect_plan_requires_approved_and_cohort(self):
        p = self.ops.gov.propose_price("member", 39, "rh", "alice")
        with self.assertRaises(ValueError):
            self.ops.plan_price_effect(p["pid"], "2027-02", "cohort", "bob")
        self.ops.gov.approve_price(p["pid"], "bob")
        with self.assertRaises(ValueError):
            self.ops.plan_price_effect(p["pid"], "2027-02", "", "bob")
        e = self.ops.plan_price_effect(p["pid"], "2027-02", "cohort-hash", "bob")
        self.assertFalse(e["running_price_changed"])

    def test_effect_execute_guards(self):
        p = self._approved()
        e = self.ops.plan_price_effect(p["pid"], "2027-02", "cohort", "bob")
        with self.assertRaises(ValueError):
            self.ops.execute_price_effect(e["eid"], "carol", "ev", "2027-01-15")
        with self.assertRaises(ValueError):
            self.ops.execute_price_effect(e["eid"], "alice", "ev", "2027-02-01")
        with self.assertRaises(ValueError):
            self.ops.execute_price_effect(e["eid"], "carol", "", "2027-02-01")
        with self.assertRaises(ValueError):
            self.ops.execute_price_effect(e["eid"], "carol", "ev", "2027-02-01",
                                          actor_kind="ai")
        out = self.ops.execute_price_effect(e["eid"], "carol", "ev", "2027-02-01")
        self.assertEqual(out["status"], "executed")
        self.assertFalse(out["running_price_changed"])

    def test_close_schedule_three_verdicts(self):
        self.assertEqual(self.ops.close_schedule("2027-01-03")["verdict"], "过")
        ops2 = SurvivalOps()
        self.assertEqual(ops2.close_schedule("2027-01-03")["verdict"], "待补")
        self.assertEqual(ops2.close_schedule("2027-01-20")["verdict"], "不过")
        self.assertFalse(ops2.close_schedule("2027-01-20")["cron_mounted"])

    def test_quarter_rollup_pending_and_pass(self):
        self.assertEqual(self.ops.quarter_rollup(["2026-12"])["verdict"], "待补")
        self.ops.gov.close_and_archive("2026-10", {"member": 5}, "2026-10-20")
        self.ops.gov.close_and_archive("2026-11", {"member": 8}, "2026-11-20")
        r = self.ops.quarter_rollup(["2026-10", "2026-11", "2026-12"])
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["paying_avg"], 8.0)
        self.assertIsNone(r["runway_avg"])  # 待补不填零

    def test_freshness_board_pending(self):
        b = self.ops.freshness_board("2026-12-20")
        self.assertEqual(b["verdict"], "待补")
        self.assertIn("input:S", b["pending"])
        self.assertIn("metric:churn", b["pending"])

    def test_checkpoint_restore_and_tamper(self):
        self.ops.register_duty("alice")
        self.ops.sync_notices()
        snap = self.ops.checkpoint()
        ops2 = SurvivalOps()
        self.assertTrue(ops2.restore(copy.deepcopy(snap)))
        self.assertEqual(ops2.roster, ["alice"])
        self.assertEqual(ops2.gov.latest("2026-12")["paying"], 11)
        bad = copy.deepcopy(snap)
        bad["body"]["roster"] = ["mallory"]
        with self.assertRaises(ValueError):
            ops2.restore(bad)

    def test_audit_drain_idempotent(self):
        self.ops.register_duty("alice")
        d1 = self.ops.audit_drain(0)
        self.assertEqual(d1["rows"][0]["event_id"], "pricing7:1")
        self.assertEqual(self.ops.audit_drain(d1["cursor"])["rows"], [])
        self.assertTrue(self.ops.verify_audit())

    def test_empty_ledger_honest_pending(self):
        self.assertEqual(self.pack["operating"], "过")
        self.assertEqual(self.pack["team"], "待补")
        self.assertIsNone(self.pack["compute_quote"])
        self.assertFalse(self.pack["ai_final_money"])


if __name__ == "__main__":
    unittest.main()
