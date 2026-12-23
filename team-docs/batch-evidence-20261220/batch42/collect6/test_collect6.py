"""采集引擎六测试（五线四十二批第4线）：12 项 unittest。"""
import json
import unittest
from datetime import datetime, timedelta, timezone

from collect6 import Collect6  # 先导入：其路径注入使 collect1 可达
from collect1 import Source

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 20, 9, 0, tzinfo=CST)


def make():
    c = Collect6()
    c.register(Source("alpha", 12, door="official_api"))
    c.register(Source("beta", 12, door="rss"))
    return c


def apply_gamma(c):
    r = c.apply_source("applicant1",
                       {"name": "gamma", "cadence_hours": 12,
                        "door": "open_data"}, NOW)
    assert r["ok"], r
    return r["id"]


class TestCollect6(unittest.TestCase):
    def test_dual_review_registers_disabled_not_live(self):
        c = make()
        app = apply_gamma(c)
        self.assertTrue(c.review_source(app, "rev1", "legality", True)["ok"])
        r = c.review_source(app, "rev2", "value", True)
        self.assertEqual(r["status"], "registered_disabled")
        self.assertFalse(c._eng.sources["gamma"].enabled)
        self.assertTrue(c.activate_source("gamma", "op1")["ok"])
        self.assertTrue(c._eng.sources["gamma"].enabled)

    def test_review_guards(self):
        c = make()
        app = apply_gamma(c)
        with self.assertRaises(PermissionError):
            c.review_source(app, "bot", "legality", True, reviewer_role="ai")
        self.assertFalse(c.review_source(app, "applicant1", "legality",
                                         True)["ok"])          # 自审拒
        self.assertTrue(c.review_source(app, "rev1", "legality", True)["ok"])
        self.assertFalse(c.review_source(app, "rev1", "value", True)["ok"])
        self.assertFalse(c.review_source(app, "rev2", "value", False)["ok"])
        r = c.review_source(app, "rev2", "value", False, reason="覆盖重复")
        self.assertEqual(r["status"], "rejected")
        self.assertNotIn("gamma", c._eng.sources)

    def test_apply_rejects_secret_and_bad_door(self):
        c = make()
        self.assertFalse(c.apply_source(
            "a", {"name": "x", "cadence_hours": 12,
                  "key_ref": "token=abcdefgh123"}, NOW)["ok"])
        self.assertFalse(c.apply_source(
            "a", {"name": "x", "cadence_hours": 12, "door": "wechat"},
            NOW)["ok"])
        self.assertFalse(c.apply_source(
            "a", {"name": "alpha", "cadence_hours": 12}, NOW)["ok"])

    def test_retire_needs_replacement_or_gap_evidence(self):
        c = make()
        r = c.retire_source("alpha", "op1")
        self.assertFalse(r["ok"])
        self.assertEqual(r["verdict"], "待补")
        self.assertFalse(c.retire_source("alpha", "op1",
                                         replacement="nope")["ok"])
        self.assertTrue(c.retire_source("alpha", "op1",
                                        replacement="beta")["ok"])
        self.assertFalse(c._eng.sources["alpha"].enabled)
        self.assertFalse(c.activate_source("alpha", "op1")["ok"])

    def test_retired_blocked_from_run_lake_kept(self):
        c = make()
        c.run_and_record({"alpha": lambda: [
            {"metric": "m", "ts": "2026-12-20", "value": 1}]}, NOW)
        points_before = len(c._eng.points)
        c.retire_source("alpha", "op1", accept_gap_evidence="缺口接受#1")
        r = c.run_and_record({"alpha": lambda: [
            {"metric": "m2", "ts": "2026-12-20", "value": 2}]}, NOW)
        self.assertEqual(r["summary"]["alpha"]["reason"], "retired")
        self.assertEqual(len(c._eng.points), points_before)  # 旧点保留

    def test_notifications_dedupe_claim_clear(self):
        c = make()
        c.run_and_record({"alpha": lambda: (_ for _ in ()).throw(
            RuntimeError("boom"))}, NOW)                     # high 案
        # run_and_record 已自动同步通知；重复同步零新增（去重）
        self.assertEqual(len(c.outbox), 1)
        self.assertEqual(c.sync_notifications(NOW)["opened"], [])
        nid = c.outbox[0]["id"]
        with self.assertRaises(PermissionError):
            c.claim_notification(nid, "bot", actor_role="ai")
        self.assertTrue(c.claim_notification(nid, "op1")["ok"])
        self.assertFalse(c.claim_notification(nid, "op2")["ok"])
        cid = c.ops.incidents[0]["id"]
        c.ops.claim_incident(cid, "op1")
        c.ops.resolve_incident(cid, "op1", "补跑回执#1")
        cleared = c.sync_notifications(NOW)["cleared"]
        self.assertIn(nid, cleared)

    def test_sla_overdue_notification_once(self):
        c = make()
        c.ops.scan_incidents(NOW)                            # medium 案
        # medium 开案不通知；SLA 24h 超时才通知且只一条
        self.assertEqual(c.sync_notifications(NOW)["opened"], [])
        late = c.sync_notifications(NOW + timedelta(hours=25))
        self.assertEqual(len(late["opened"]), 2)
        self.assertEqual(
            c.sync_notifications(NOW + timedelta(hours=26))["opened"], [])

    def test_duty_suggestion_lightest_only_suggests(self):
        c = make()
        self.assertEqual(c.assignment_suggestion()["verdict"], "待补")
        with self.assertRaises(PermissionError):
            c.set_duty("bot", True, role="ai")
        c.set_duty("op1", True)
        c.set_duty("op2", True)
        cid = c.ops.scan_incidents(NOW)["opened"][0]
        c.ops.claim_incident(cid, "op1")
        s = c.assignment_suggestion()
        self.assertEqual(s["suggested"], "op2")
        self.assertIsNone(c.ops.incidents[1]["claimed_by"])  # 不自动认领

    def test_threshold_proposal_dual_approval_versions(self):
        c = make()
        p = c.propose_threshold("op1", "quarantine_backlog", 5)
        self.assertTrue(p["ok"])
        self.assertFalse(c.approve_threshold(p["id"], "op1")["ok"])
        r = c.approve_threshold(p["id"], "op2")
        self.assertEqual(r["version"], 1)
        self.assertEqual(c.thresholds["quarantine_backlog"]["value"], 5)
        self.assertFalse(c.propose_threshold("op1", "bogus", 1)["ok"])
        self.assertFalse(c.propose_threshold("op1", "sla_high_h", -1)["ok"])

    def test_public_board_redacted_rate_and_lang(self):
        c = make()
        board = c.public_board("u1", NOW)
        self.assertEqual(board["verdict"], "待补")
        blob = json.dumps(board)
        self.assertNotIn("key_ref", blob)
        self.assertNotIn("health_score", blob)
        self.assertNotIn("quarantine", blob)
        self.assertEqual(c.public_board("u1", NOW, lang="fr")["verdict"],
                         "待补")
        for _ in range(19):
            c.public_board("u1", NOW)
        self.assertEqual(c.public_board("u1", NOW)["reason"], "rate_limited")

    def test_coverage_plan_and_handover_no_secrets(self):
        c = make()
        plan = c.coverage_plan(NOW)
        self.assertEqual(plan["category_blank_sources"], ["alpha", "beta"])
        self.assertEqual(plan["never_sources"], ["alpha", "beta"])
        self.assertIn("mcp", plan["missing_doors"])
        self.assertEqual(plan["verdict"], "待补")
        pack = c.handover_pack(NOW)
        self.assertEqual(pack["slo_verdict"], "待补")
        self.assertNotIn("evidence", json.dumps(pack))
        self.assertTrue(pack["hash"])

    def test_checkpoint_restore_tamper_and_drain(self):
        c = make()
        app = apply_gamma(c)
        c.review_source(app, "rev1", "legality", True)
        c.review_source(app, "rev2", "value", True)
        c.retire_source("alpha", "op1", replacement="beta")
        blob = c.checkpoint()
        restored = Collect6.restore(blob)
        self.assertEqual(restored.retired, ["alpha"])
        self.assertIn("gamma", restored._eng.sources)
        self.assertFalse(restored._eng.sources["gamma"].enabled)
        pkg = json.loads(blob)
        pkg["state"]["retired"] = []
        with self.assertRaises(ValueError):
            Collect6.restore(json.dumps(pkg))
        first = c.audit_drain()
        self.assertTrue(first["rows"])
        self.assertTrue(c.verify_audit())
        self.assertEqual(c.audit_drain(first["next_cursor"])["rows"], [])


if __name__ == "__main__":
    unittest.main()
