"""采集引擎四测试（五线三十八批第4线）：12 项 unittest。"""
import json
import unittest
from datetime import datetime, timedelta, timezone

from collect4 import Collect4  # 先导入：其路径注入使 collect1 可达
from collect1 import Source

CST = timezone(timedelta(hours=8))
NOW = datetime(2026, 12, 20, 9, 0, tzinfo=CST)


def make():
    c = Collect4()
    c.register(Source("alpha", 12, door="official_api"))
    c.register(Source("beta", 12, door="rss"))
    return c


class TestCollect4(unittest.TestCase):
    def test_registry_reconcile_pass_and_gaps(self):
        c = make()
        exp = [{"name": "alpha", "door": "official_api", "cadence_hours": 12},
               {"name": "beta", "door": "rss", "cadence_hours": 12}]
        self.assertEqual(c.registry_reconcile(exp)["verdict"], "过")
        bad = c.registry_reconcile(exp + [{"name": "gamma"}])
        self.assertEqual(bad["verdict"], "不过")
        self.assertEqual(bad["missing"], ["gamma"])
        self.assertEqual(c.registry_reconcile(None)["verdict"], "待补")

    def test_registry_mismatch_door_cadence_extra(self):
        c = make()
        r = c.registry_reconcile([{"name": "alpha", "door": "rss",
                                   "cadence_hours": 6}])
        self.assertEqual(r["extra"], ["beta"])
        self.assertEqual(len(r["door_mismatch"]), 1)
        self.assertEqual(len(r["cadence_mismatch"]), 1)

    def test_adapt_rows_dict_tuple_reject(self):
        c = make()
        r = c.adapt_rows("alpha", [
            {"metric": "m", "ts": "2026-12-20", "value": 3, "unit": "usd",
             "country": "US", "original_lang": "en"},
            ("m2", "2026-12-20", 4.5),
            {"metric": "m", "value": 1},
            {"metric": "m", "ts": "2026-12-20", "value": "x"},
            {"metric": "m", "ts": "2026-12-20", "value": 1,
             "note": "token=abcdefgh123"},
        ])
        self.assertEqual(len(r["points"]), 2)
        self.assertEqual(len(r["rejected"]), 3)
        self.assertEqual(r["points"][0].country, "US")
        self.assertEqual(r["points"][0].original_lang, "en")

    def test_run_adapted_isolation_and_idempotent(self):
        c = make()
        fetchers = {
            "alpha": lambda: [{"metric": "m", "ts": "2026-12-20", "value": 10}],
            "beta": lambda: (_ for _ in ()).throw(RuntimeError("boom")),
        }
        r = c.run_adapted(fetchers, NOW)
        self.assertEqual(r["alpha"]["status"], "ok")
        self.assertEqual(r["alpha"]["written"], 1)
        self.assertEqual(r["beta"]["status"], "failed")
        r2 = c.run_adapted(fetchers, NOW)
        self.assertEqual(r2["alpha"]["status"], "skipped")  # 同档不双点

    def test_run_adapted_over_budget_flag(self):
        c = make()
        ticks = iter([0.0, 100.0])
        r = c.run_adapted(
            {"alpha": lambda: [{"metric": "m", "ts": "2026-12-20", "value": 1}]},
            NOW, budget_ms=1000, clock=lambda: next(ticks))
        self.assertTrue(r["alpha"]["over_budget"])

    def test_quarantine_fixed_review(self):
        c = make()
        c.run_adapted({"alpha": lambda: [
            {"metric": "m", "ts": "2026-12-20", "value": float("nan")}]}, NOW)
        self.assertEqual(len(c.core.lake2.quarantine), 1)
        bad = c.review_quarantine_fixed(0, {"value": float("inf")}, "boss", now=NOW)
        self.assertFalse(bad["ok"])                       # 复检不过不入湖
        ok = c.review_quarantine_fixed(0, {"value": 42.0}, "boss", now=NOW)
        self.assertTrue(ok["ok"])
        self.assertEqual(ok["written"], 1)
        again = c.review_quarantine_fixed(0, {"value": 1.0}, "boss", now=NOW)
        self.assertEqual(again["reason"], "already_reviewed")
        item = c.core.lake2.quarantine[0]
        self.assertNotEqual(item["point"]["value"], 42.0)  # 原记录保留

    def test_quarantine_fixed_ai_rejected(self):
        c = make()
        c.run_adapted({"alpha": lambda: [
            {"metric": "m", "ts": "bad-ts", "value": 1}]}, NOW)
        with self.assertRaises(PermissionError):
            c.review_quarantine_fixed(0, {"ts": "2026-12-20"}, "bot",
                                      reviewer_role="ai", now=NOW)

    def test_health_calibration(self):
        c = make()
        self.assertEqual(c.health_calibration([{"score": 90, "bad": False}])["verdict"],
                         "待补")
        labeled = ([{"score": 95, "bad": False}] * 6
                   + [{"score": 30, "bad": True}] * 6)
        r = c.health_calibration(labeled)
        self.assertEqual(r["verdict"], "过")
        self.assertFalse(r["auto_apply"])
        self.assertEqual(r["false_alarm"] + r["missed_bad"], 0)

    def test_ignition_single_trigger_and_catchup_cap(self):
        c = make()
        missed = [f"2026-12-{d:02d}T08" for d in range(10, 20)]
        r = c.ignition_plan(NOW, missed_slots=missed)
        self.assertTrue(r["ok"])
        self.assertEqual(len(r["catchup_slots"]), 4)
        self.assertTrue(r["catchup_truncated"])
        r2 = c.ignition_plan(NOW, trigger="fallback")
        self.assertEqual(r2["reason"], "slot_already_ignited")

    def test_ignition_fallback_gate(self):
        c = make()
        c.core.engine.last_success["alpha"] = NOW - timedelta(hours=1)
        r = c.ignition_plan(NOW, trigger="fallback")
        self.assertEqual(r["reason"], "primary_active_fallback_blocked")
        c2 = make()
        c2.core.engine.last_success["alpha"] = NOW - timedelta(hours=20)
        r2 = c2.ignition_plan(NOW, trigger="fallback")
        self.assertTrue(r2["ok"])
        self.assertTrue(r2["fallback"])

    def test_d1_budget_by_source(self):
        c = make()
        r = c.d1_budget_by_source({"alpha": 1000, "beta": 3000})
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(r["per_source"]["beta"]["write_share_pct"], 75.0)
        big = c.d1_budget_by_source({"alpha": 100_000})
        self.assertEqual(big["verdict"], "不过")

    def test_checkpoint_restore_tamper_and_drain(self):
        c = make()
        c.run_adapted({"alpha": lambda: [
            {"metric": "m", "ts": "2026-12-20", "value": 10}]}, NOW)
        c.ignition_plan(NOW + timedelta(hours=12))
        blob = c.checkpoint()
        restored = Collect4.restore(blob)
        self.assertEqual(len(restored.core.lake2.lake), 1)
        r = restored.run_adapted({"alpha": lambda: [
            {"metric": "m", "ts": "2026-12-20", "value": 10}]}, NOW)
        self.assertEqual(r["alpha"]["status"], "skipped")  # 恢复后不双点
        pkg = json.loads(blob)
        pkg["state"]["writes_today"] = 999
        with self.assertRaises(ValueError):
            Collect4.restore(json.dumps(pkg))
        d1 = c.audit_drain(0)
        d2 = c.audit_drain(d1["next_cursor"])
        self.assertGreater(len(d1["rows"]), 0)
        self.assertEqual(d2["rows"], [])
        self.assertEqual(d1["rows"][0]["event_id"],
                         c.audit_drain(0)["rows"][0]["event_id"])


if __name__ == "__main__":
    unittest.main()
