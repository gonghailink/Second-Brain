"""采集引擎五测试（五线四十批第4线）：12 项 unittest。"""
import json
import unittest
from datetime import datetime, timedelta, timezone

from collect5 import Collect5  # 先导入：其路径注入使 collect1 可达
from collect1 import Source

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 20, 9, 0, tzinfo=CST)


def make():
    c = Collect5()
    c.register(Source("alpha", 12, door="official_api"))
    c.register(Source("beta", 12, door="rss"))
    return c


def run_alpha(c, now=NOW, value=10):
    return c.run_and_record(
        {"alpha": lambda: [{"metric": "m", "ts": "2026-12-20",
                            "value": value}]}, now)


class TestCollect5(unittest.TestCase):
    def test_slo_never_is_pending_not_failure(self):
        board = make().slo_board(NOW)
        self.assertEqual(board["counts"]["never"], 2)
        self.assertEqual(board["verdict"], "待补")

    def test_slo_stale_is_fail(self):
        c = make()
        run_alpha(c)
        board = c.slo_board(NOW + timedelta(hours=30))  # >1.5×12h
        row = [r for r in board["rows"] if r["source"] == "alpha"][0]
        self.assertEqual(row["state"], "stale")
        self.assertEqual(board["verdict"], "不过")

    def test_scan_incidents_dedupe(self):
        c = make()
        first = c.scan_incidents(NOW)
        self.assertEqual(len(first["opened"]), 2)       # 两源 never_run
        second = c.scan_incidents(NOW)
        self.assertEqual(second["opened"], [])          # 未结案去重
        self.assertEqual(second["open_total"], 2)

    def test_claim_resolve_human_only(self):
        c = make()
        cid = c.scan_incidents(NOW)["opened"][0]
        with self.assertRaises(PermissionError):
            c.claim_incident(cid, "bot", actor_role="ai")
        self.assertTrue(c.claim_incident(cid, "op1")["ok"])
        self.assertFalse(c.claim_incident(cid, "op2")["ok"])   # 认领锁
        self.assertFalse(c.resolve_incident(cid, "op2", "done")["ok"])
        self.assertFalse(c.resolve_incident(cid, "op1", "")["ok"])
        self.assertTrue(c.resolve_incident(cid, "op1", "补跑回执#1")["ok"])
        self.assertFalse(c.resolve_incident(cid, "op1", "again")["ok"])

    def test_watchdog_sla_once(self):
        c = make()
        c.scan_incidents(NOW)                            # medium SLA 24h
        self.assertEqual(c.watchdog(NOW + timedelta(hours=1))["overdue"], [])
        late = c.watchdog(NOW + timedelta(hours=25))
        self.assertEqual(len(late["overdue"]), 2)
        self.assertEqual(c.watchdog(NOW + timedelta(hours=26))["overdue"], [])

    def test_run_record_failure_opens_case_no_values(self):
        c = make()
        r = c.run_and_record(
            {"alpha": lambda: (_ for _ in ()).throw(RuntimeError("boom")),
             "beta": lambda: [{"metric": "m", "ts": "2026-12-20",
                               "value": 42}]}, NOW)
        self.assertEqual(r["summary"]["alpha"]["status"], "failed")
        self.assertEqual(r["summary"]["beta"]["written"], 1)
        kinds = [i["kind"] for i in c.incidents]
        self.assertIn("run_failed", kinds)
        self.assertNotIn("42", json.dumps(c.runs))       # 运行账不记值

    def test_quarantine_backlog_case(self):
        c = make()
        rows = [{"metric": f"m{i}", "ts": "2026-12-20",
                 "value": float("nan")} for i in range(3)]
        c.run_and_record({"alpha": lambda: rows}, NOW)
        board = c.slo_board(NOW)
        row = [r for r in board["rows"] if r["source"] == "alpha"][0]
        self.assertEqual(row["quarantine_unreviewed"], 3)
        c.scan_incidents(NOW)
        self.assertIn("quarantine_backlog",
                      [i["kind"] for i in c.incidents])

    def test_coverage_category_blank_pending(self):
        c = make()
        run_alpha(c)
        cov = c.coverage(NOW)
        self.assertEqual(cov["sources"], 2)
        self.assertEqual(cov["by_door"], {"official_api": 1, "rss": 1})
        self.assertEqual(cov["category_blank"], 2)
        self.assertEqual(cov["catalogue_cards"], 1)
        self.assertEqual(cov["verdict"], "待补")          # 十七类未对齐

    def test_recovery_plan_capped(self):
        c = make()
        plan = c.recovery_plan(NOW, NOW - timedelta(days=30), max_total=5)
        self.assertEqual(plan["due"], 2)
        self.assertLessEqual(plan["planned_slots"], 5)
        self.assertTrue(plan["truncated"])

    def test_budget_guard_gate(self):
        c = make()
        ok = c.budget_guard({"alpha": 100, "beta": 100})
        self.assertEqual(ok["verdict"], "过")
        c.core.core.engine.writes_today = 95_000        # 熔断
        self.assertEqual(c.budget_guard({"alpha": 1})["verdict"], "不过")

    def test_checkpoint_restore_and_tamper(self):
        c = make()
        run_alpha(c)
        c.scan_incidents(NOW)
        blob = c.checkpoint()
        restored = Collect5.restore(blob)
        self.assertEqual(len(restored.incidents), len(c.incidents))
        self.assertEqual(restored.slo_board(NOW)["counts"]["fresh"], 1)
        pkg = json.loads(blob)
        pkg["state"]["incidents"] = []
        with self.assertRaises(ValueError):
            Collect5.restore(json.dumps(pkg))

    def test_audit_drain_cursor_idempotent(self):
        c = make()
        run_alpha(c)
        c.scan_incidents(NOW)
        first = c.audit_drain()
        self.assertTrue(first["rows"])
        self.assertTrue(c.verify_audit())
        second = c.audit_drain(first["next_cursor"])
        self.assertEqual(second["rows"], [])


if __name__ == "__main__":
    unittest.main()
