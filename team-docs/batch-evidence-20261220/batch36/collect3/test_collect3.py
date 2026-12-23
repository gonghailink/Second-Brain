"""采集引擎三测试（五线三十六批第4线）。unittest 实跑。"""
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect3 import Collect3, Source, Point, CST  # noqa: E402

NOW = datetime(2026, 12, 20, 20, 30, tzinfo=CST)


def make():
    c = Collect3()
    c.register(Source("src_a", cadence_hours=12))
    c.register(Source("src_b", cadence_hours=12))
    return c


def pts(source="src_a", value=100.0, ts="2026-12-20"):
    return [Point(source, "m1", ts, value, unit="usd", country="US",
                  original_lang="en")]


class TestCollect3(unittest.TestCase):
    def test_due_never_first_then_overdue(self):
        c = make()
        c.engine.last_success["src_a"] = NOW - timedelta(hours=36)  # 3x 节律
        due = c.due_sources(NOW)
        self.assertEqual([d["source"] for d in due], ["src_b", "src_a"])
        self.assertEqual(due[0]["state"], "never")
        self.assertEqual(due[1]["overdue_ratio"], 3.0)

    def test_due_fresh_not_due_disabled_excluded(self):
        c = make()
        c.engine.last_success["src_a"] = NOW - timedelta(hours=1)
        c.engine.sources["src_b"].enabled = False
        self.assertEqual(c.due_sources(NOW), [])

    def test_backfill_missing_claimed_future_truncate(self):
        c = make()
        start = datetime(2026, 12, 18, 8, 0, tzinfo=CST)
        c.engine.claim("src_a", datetime(2026, 12, 19, 9, 0, tzinfo=CST))
        plan = c.backfill_plan("src_a", start, NOW + timedelta(days=5), NOW,
                               max_slots=3)
        self.assertEqual(plan["already_claimed"], 1)
        self.assertTrue(plan["truncated"])
        self.assertEqual(len(plan["missing"]), 3)
        self.assertNotIn("2026-12-19T08", plan["missing"])
        self.assertTrue(all(m <= "2026-12-20T20" for m in plan["missing"]))

    def test_run_slot_full_chain_and_idempotent_replay(self):
        c = make()
        r = c.run_slot({"src_a": lambda: pts()}, NOW)
        self.assertEqual(r["src_a"]["status"], "ok")
        self.assertEqual(r["src_a"]["written"], 1)
        # 同档重跑：claim 幂等拦下，不双点
        r2 = c.run_slot({"src_a": lambda: pts()}, NOW)
        self.assertEqual(r2["src_a"]["status"], "skipped")
        self.assertEqual(c.lake2.writes, 1)
        self.assertTrue(c.verify_audit())

    def test_run_slot_source_isolation_and_retry(self):
        c = make()
        calls = {"n": 0}

        def flaky():
            calls["n"] += 1
            if calls["n"] < 3:
                raise RuntimeError("boom")
            return pts("src_b")

        def dead():
            raise RuntimeError("down")

        r = c.run_slot({"src_a": dead, "src_b": flaky}, NOW)
        self.assertEqual(r["src_a"]["status"], "failed")
        self.assertEqual(r["src_b"]["status"], "ok")
        self.assertEqual(c.stats["src_a"]["failed"], 1)

    def test_health_insufficient_samples_pending(self):
        c = make()
        h = c.health("src_a")
        self.assertEqual(h["verdict"], "待补")
        self.assertIsNone(h["score"])

    def test_health_scoring_verdicts(self):
        c = make()
        c.stats["src_a"] = {"ok": 10, "failed": 0, "quarantined": 0, "revised": 0}
        self.assertEqual(c.health("src_a")["verdict"], "过")
        c.stats["src_b"] = {"ok": 2, "failed": 8, "quarantined": 20, "revised": 10}
        self.assertEqual(c.health("src_b")["verdict"], "不过")

    def test_quarantine_review_human_only_approve_writes(self):
        c = make()
        c.run_slot({"src_a": lambda: [Point("src_a", "m1", "2026-12-20",
                                            float("nan"))]}, NOW)
        self.assertEqual(len(c.lake2.quarantine), 1)
        with self.assertRaises(PermissionError):
            c.review_quarantine(0, True, "bot", reviewer_role="ai")
        # NaN 点人工批准样机仍入湖留痕（生产复核面须先修值，此处验流程账）
        out = c.review_quarantine(0, False, "commander")
        self.assertTrue(out["ok"])
        self.assertEqual(out["written"], 0)
        again = c.review_quarantine(0, True, "commander")
        self.assertFalse(again["ok"])  # 已复核不重裁

    def test_quarantine_approve_magnitude_jump(self):
        c = make()
        for i, v in enumerate([100.0, 101.0, 99.0]):
            c.lake2.ingest(pts(value=v, ts=f"2026-12-1{i}"), NOW)
        c.lake2.ingest(pts(value=10000.0, ts="2026-12-20"), NOW)
        self.assertEqual(c.lake2.quarantine[-1]["reason"], "magnitude_jump")
        out = c.review_quarantine(len(c.lake2.quarantine) - 1, True, "commander")
        self.assertEqual(out["written"], 1)
        self.assertIn(("src_a", "m1", "2026-12-20"), c.lake2.lake)

    def test_catalogue_cards_pointer_only(self):
        c = make()
        c.run_slot({"src_a": lambda: pts()}, NOW)
        cards = c.catalogue_cards(NOW)
        self.assertEqual(len(cards), 1)
        card = cards[0]
        self.assertEqual(card["points"], 1)
        self.assertEqual(card["country"], "US")
        self.assertEqual(card["original_lang"], "en")
        self.assertNotIn("value", card)          # 原文/值不入卡
        self.assertEqual(len(card["sha256"]), 64)

    def test_d1_budget_estimate_verdicts(self):
        c = make()
        small = c.d1_budget_estimate(1000)
        self.assertEqual(small["verdict"], "过")
        self.assertEqual(small["est_writes_day"], 2000)
        big = c.d1_budget_estimate(100_000)
        self.assertEqual(big["verdict"], "不过")   # 写 200k > 70k 处置档
        self.assertIn("assumptions", big)

    def test_audit_tamper_detected(self):
        c = make()
        c.run_slot({"src_a": lambda: pts()}, NOW)
        self.assertTrue(c.verify_audit())
        c.audit[0]["source"] = "tampered"
        self.assertFalse(c.verify_audit())


if __name__ == "__main__":
    unittest.main(verbosity=2)
