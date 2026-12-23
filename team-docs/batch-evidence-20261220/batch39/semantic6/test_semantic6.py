import unittest

from semantic6 import SemanticOps, Semantic6Error

NOW = 1_700_000_000.0
DAY = 86400


def rec(text, source="src-a", kind="official", category="cat01", **kw):
    r = {"text": text, "source": source, "source_kind": kind,
         "category": category, "country": "CN", "user_lang": "zh-CN",
         "original_lang": "zh", "verdict": "过",
         "fetched_at": NOW - 60}
    r.update(kw)
    return r


class T(unittest.TestCase):
    def setUp(self):
        self.ops = SemanticOps()
        self.ops.register_door("src-a", "official_api", "official",
                               category="cat01", cadence_hours=24)
        self.ops.register_door("src-b", "rss", "community",
                               cadence_hours=12)
        self.a = self.ops.ingest_via(
            rec("港口吞吐量本月增长 港口 吞吐"), now=NOW)
        self.b = self.ops.ingest_via(
            rec("港口吞吐量本月增长 社区统计 港口",
                source="src-b", kind="community"), now=NOW)

    def judge(self, va=100, vb=105, now=NOW):
        return self.ops.pipe.judge_metric(
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": va, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": vb, "source": "src-b",
              "card_id": self.b["card_id"]}], now=now)

    def test_door_registration_guards(self):
        with self.assertRaises(Semantic6Error):
            self.ops.register_door("src-x", "wall_bypass", "official")
        with self.assertRaises(Semantic6Error):
            self.ops.register_door("src-a", "rss", "official")
        with self.assertRaises(Semantic6Error):
            self.ops.register_door("src-y", "rss", "official",
                                   category="编造类")
        with self.assertRaises(Semantic6Error):
            self.ops.register_door("sk-1234567890abcdefghij", "rss",
                                   "official")
        ok = self.ops.register_door("src-c", "open_data", "derived",
                                    key_fingerprint="fp-abc")
        self.assertEqual(ok["key_fingerprint"], "fp-abc")

    def test_ingest_requires_registered_door_and_alignment(self):
        with self.assertRaises(Semantic6Error):
            self.ops.ingest_via(rec("未登记来源证据", source="src-z"),
                                now=NOW)
        with self.assertRaises(Semantic6Error):
            self.ops.ingest_via(rec("类不符证据", kind="community"),
                                now=NOW)
        with self.assertRaises(Semantic6Error):
            self.ops.ingest_via(rec("类目不符证据", category="cat02"),
                                now=NOW)
        self.assertEqual(self.ops.doors["src-a"]["ingests"], 1)

    def test_coverage_gaps_and_stale_doors(self):
        cov = self.ops.coverage(now=NOW)
        self.assertEqual(cov["cards"], 2)
        self.assertEqual(cov["by_category"]["cat01"], 2)
        self.assertEqual(len(cov["zero_categories"]), 16)
        self.assertEqual(cov["stale_doors"], [])
        late = self.ops.coverage(now=NOW + 3 * DAY)
        self.assertEqual(sorted(late["stale_doors"]), ["src-a", "src-b"])
        self.assertEqual(late["by_freshness_now"], {"stale": 2})

    def test_recheck_task_tiers_and_latest_only(self):
        self.judge(now=NOW)
        self.assertEqual(self.ops.recheck_tasks(now=NOW), [])
        due = self.ops.recheck_tasks(now=NOW + 7 * DAY + 3600)
        self.assertEqual(len(due), 1)
        self.assertEqual(due[0]["tier"], "due")
        esc = self.ops.recheck_tasks(now=NOW + 10 * DAY)
        self.assertEqual(esc[0]["tier"], "escalate")
        crit = self.ops.recheck_tasks(now=NOW + 20 * DAY)
        self.assertEqual(crit[0]["tier"], "critical")
        # 重判后旧判定不再重复闹
        self.judge(now=NOW + 20 * DAY)
        self.assertEqual(self.ops.recheck_tasks(now=NOW + 20 * DAY), [])

    def test_claim_lock_and_resolve_requires_fresh_obs(self):
        self.judge(now=NOW)
        t = self.ops.recheck_tasks(now=NOW + 8 * DAY)[0]
        with self.assertRaises(Semantic6Error):
            self.ops.resolve_recheck(t["task_id"], "liudi", [],
                                     now=NOW + 8 * DAY)
        self.ops.claim_recheck(t["task_id"], "liudi", now=NOW + 8 * DAY)
        with self.assertRaises(Semantic6Error):
            self.ops.claim_recheck(t["task_id"], "deeprhys",
                                   now=NOW + 8 * DAY)
        with self.assertRaises(Semantic6Error):
            self.ops.resolve_recheck(t["task_id"], "liudi", [],
                                     now=NOW + 8 * DAY)
        j = self.ops.resolve_recheck(
            t["task_id"], "liudi",
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": 110, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": 112, "source": "src-b",
              "card_id": self.b["card_id"]}], now=NOW + 8 * DAY)
        self.assertEqual(j["verdict"], "过")
        self.assertEqual(self.ops.recheck_tasks(now=NOW + 8 * DAY), [])

    def test_answer_feedback_calibration_pending_then_rates(self):
        ans = self.ops.answer("港口吞吐", now=NOW)
        self.assertEqual(ans["verdict"], "过")
        with self.assertRaises(Semantic6Error):
            self.ops.add_feedback(ans["answer_id"], "过", "ai-1", "h1")
        with self.assertRaises(Semantic6Error):
            self.ops.add_feedback(ans["answer_id"], "过", "human-1", "")
        self.ops.add_feedback(ans["answer_id"], "不过", "human-1", "h1")
        with self.assertRaises(Semantic6Error):
            self.ops.add_feedback(ans["answer_id"], "过", "human-1", "h2")
        cal = self.ops.calibration()
        self.assertEqual(cal["verdict"], "待补")
        self.assertEqual(cal["samples"], 1)
        for i in range(9):
            a = self.ops.answer("港口吞吐", now=NOW)
            self.ops.add_feedback(a["answer_id"], "过", "human-1",
                                  f"h{i + 2}")
        cal = self.ops.calibration()
        self.assertEqual(cal["verdict"], "过")
        self.assertEqual(cal["samples"], 10)
        self.assertEqual(cal["false_pass_rate"], 0.1)
        self.assertFalse(cal["applied"])

    def test_d1_budget_pending_and_tiers(self):
        self.assertEqual(self.ops.d1_budget()["verdict"], "待补")
        ok = self.ops.d1_budget(daily_ingests=1000, daily_answers=5000,
                                daily_judgments=100)
        self.assertEqual(ok["verdict"], "过")
        self.assertEqual(ok["writes_est"], 4300)
        self.assertEqual(ok["reads_est"], 31000)
        over = self.ops.d1_budget(daily_ingests=100000,
                                  daily_answers=5000)
        self.assertEqual(over["verdict"], "不过")

    def test_health_overview(self):
        self.judge(now=NOW)
        h = self.ops.health_overview(now=NOW + 20 * DAY)
        self.assertEqual(h["cards"], 2)
        self.assertEqual(h["recheck_by_tier"]["critical"], 1)
        self.assertEqual(len(h["zero_categories"]), 16)
        self.assertTrue(h["pipeline"]["index_aligned"])

    def test_checkpoint_restore_and_tamper(self):
        self.judge(now=NOW)
        ans = self.ops.answer("港口吞吐", now=NOW)
        pack = self.ops.checkpoint()
        q = SemanticOps.restore(pack)
        self.assertEqual(sorted(q.doors), ["src-a", "src-b"])
        self.assertIn(ans["answer_id"], q.answers)
        self.assertEqual(len(q.recheck_tasks(now=NOW + 8 * DAY)), 1)
        again = q.ingest_via(rec("港口吞吐量本月增长 港口 吞吐"),
                             now=NOW)
        self.assertEqual(again["card_id"], self.a["card_id"])
        bad = {"sha256": pack["sha256"], "body": pack["body"] + "x"}
        with self.assertRaises(Semantic6Error):
            SemanticOps.restore(bad)

    def test_audit_drain_cursor_idempotent(self):
        rows = self.ops.audit_drain()
        self.assertTrue(rows)
        self.assertEqual(rows[0]["event_id"], "semantic6:0")
        self.assertEqual(self.ops.audit_drain(), [])
        self.ops.answer("港口吞吐", now=NOW)
        # answer 本层不记审计, 登记新门才新增一行
        self.ops.register_door("src-d", "archive", "derived")
        self.assertEqual(len(self.ops.audit_drain()), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
