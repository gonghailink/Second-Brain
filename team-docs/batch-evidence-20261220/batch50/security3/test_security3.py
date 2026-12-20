import copy
import unittest

from security3 import SecurityGovernance, SecurityError


class Security3Test(unittest.TestCase):
    def setUp(self):
        self.now = [1_000_000.0]
        self.gov = SecurityGovernance(clock=lambda: self.now[0])
        core = self.gov.core
        p = core.propose_policy("collect", "run", ["platform"], [],
                                "alice", reason_hash="h1")
        core.approve_policy(p["proposal_id"], "bob")

    def test_coverage_plan_groups_missing(self):
        r = self.gov.coverage_plan(
            ["collect:run", "pricing:close", "pricing:refund",
             "semantic:ask"])
        self.assertEqual(r["verdict"], "待补")
        self.assertFalse(r["enforce_ready"])
        self.assertFalse(r["auto_register"])
        organs = {x["organ"] for x in r["plan"]}
        self.assertEqual(organs, {"pricing", "semantic"})

    def test_coverage_plan_no_list_pending(self):
        r = self.gov.coverage_plan()
        self.assertEqual(r["verdict"], "待补")
        self.assertIsNone(r["plan"])

    def test_coverage_plan_ready(self):
        r = self.gov.coverage_plan(["collect:run"])
        self.assertEqual(r["verdict"], "过")
        self.assertTrue(r["enforce_ready"])
        self.assertEqual(r["plan"], [])

    def test_threshold_dual_approve_register_not_apply(self):
        p = self.gov.propose_threshold(900, 3600, "alice", "rh")
        with self.assertRaises(SecurityError):
            self.gov.approve_threshold(p["proposal_id"], "alice")
        r = self.gov.approve_threshold(p["proposal_id"], "bob")
        self.assertFalse(r["applied"])
        self.assertEqual(self.gov.ops.sla_warn, 1800)  # 在跑值未偷改

    def test_threshold_apply_version_gate(self):
        self.assertEqual(self.gov.apply_threshold(1, "alice")["verdict"],
                         "待补")
        p = self.gov.propose_threshold(900, 3600, "alice", "rh")
        self.gov.approve_threshold(p["proposal_id"], "bob")
        self.assertEqual(self.gov.apply_threshold(99, "alice")["verdict"],
                         "待补")
        r = self.gov.apply_threshold(1, "alice")
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(self.gov.ops.sla_warn, 900)

    def test_threshold_guards(self):
        with self.assertRaises(SecurityError):
            self.gov.propose_threshold(900, 3600, "bot", "rh",
                                       proposer_type="ai")
        with self.assertRaises(SecurityError):
            self.gov.propose_threshold(900, 3600, "alice", "")
        with self.assertRaises(SecurityError):
            self.gov.propose_threshold(3600, 900, "alice", "rh")

    def test_drill_register_review(self):
        d = self.gov.register_drill("global", "alice", "plan-hash")
        with self.assertRaises(SecurityError):
            self.gov.review_drill(d["drill_id"], "alice", "过", "ev")
        r = self.gov.review_drill(d["drill_id"], "bob", "不过", "ev")
        self.assertFalse(r["froze_production"])
        self.assertIsNotNone(r["follow_up"])
        self.assertFalse(self.gov.core.frozen["global"])

    def test_review_meeting_sample_gate(self):
        r = self.gov.review_meeting(["alice", "bob"], "dh")
        self.assertEqual(r["verdict"], "待补")
        self.gov.core.counts = {"allow": 25, "deny": 10}
        with self.assertRaises(SecurityError):
            self.gov.review_meeting(["alice", "alice"], "dh")
        r = self.gov.review_meeting(["alice", "bob"], "dh")
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["review"]["auto_apply"])

    def test_handover_pack_no_payload(self):
        self.gov.ops.add_human("alice")
        self.gov.ops.add_shift("alice", self.now[0] - 10,
                               self.now[0] + 3600)
        pack = self.gov.handover_pack(["collect:run", "semantic:ask"],
                                      now=self.now[0])
        self.assertEqual(pack["body"]["on_duty"], ["alice"])
        self.assertEqual(pack["body"]["coverage"]["verdict"], "待补")
        self.assertNotIn("payload", str(pack["body"]))

    def test_capacity_budget(self):
        self.assertEqual(self.gov.capacity_budget()["verdict"], "待补")
        r = self.gov.capacity_budget({"evals_per_day": 10000,
                                      "incidents_per_day": 50})
        self.assertEqual(r["verdict"], "过")
        r = self.gov.capacity_budget({"evals_per_day": 100000,
                                      "incidents_per_day": 50})
        self.assertEqual(r["verdict"], "不过")

    def test_daily_report_hash(self):
        r = self.gov.daily_report(["collect:run"])
        self.assertEqual(len(r["hash"]), 64)
        self.assertEqual(r["body"]["coverage_plan"]["verdict"], "过")

    def test_checkpoint_restore_and_tamper(self):
        p = self.gov.propose_threshold(900, 3600, "alice", "rh")
        self.gov.approve_threshold(p["proposal_id"], "bob")
        cp = self.gov.checkpoint()
        gov2 = SecurityGovernance(clock=lambda: self.now[0])
        # core 检查点绑同一审计账本: 跨实例须同账本 (承 security2 接缝)
        gov2.ops.core.ledger = self.gov.core.ledger
        gov2.core = gov2.ops.core
        gov2.restore(copy.deepcopy(cp))
        self.assertEqual(gov2.threshold_version, 1)
        bad = copy.deepcopy(cp)
        bad["body"]["threshold_version"] = 99
        with self.assertRaises(SecurityError):
            gov2.restore(bad)

    def test_audit_drain_cursor_idempotent(self):
        self.gov.propose_threshold(900, 3600, "alice", "rh")
        d1 = self.gov.audit_drain(0)
        self.assertEqual(len(d1["rows"]), 1)
        self.assertEqual(d1["rows"][0]["event_id"], "security3:1")
        d2 = self.gov.audit_drain(d1["cursor"])
        self.assertEqual(d2["rows"], [])
        self.assertEqual(d2["cursor"], d1["cursor"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
