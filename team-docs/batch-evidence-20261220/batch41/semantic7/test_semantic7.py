import unittest

from semantic7 import SemanticGovern, Semantic7Error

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
        self.gov = SemanticGovern()
        self.gov.ops.register_door("src-a", "official_api", "official",
                                   category="cat01", cadence_hours=24)
        self.gov.ops.register_door("src-b", "rss", "community",
                                   cadence_hours=12)
        self.a = self.gov.ingest_via(rec("港口吞吐量本月增长 港口 吞吐"),
                                     now=NOW)
        self.b = self.gov.ingest_via(
            rec("港口吞吐量本月增长 社区统计 港口",
                source="src-b", kind="community"), now=NOW)

    def judge(self, now=NOW):
        return self.gov.ops.pipe.judge_metric(
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": 100, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": 105, "source": "src-b",
              "card_id": self.b["card_id"]}], now=now)

    def test_door_application_double_review_registers(self):
        app = self.gov.apply_door("src-c", "open_data", "derived",
                                  applicant="collector-1",
                                  category="cat02")
        self.assertNotIn("src-c", self.gov.ops.doors)
        self.gov.review_door(app["app_id"], "legitimacy", "human-1", True)
        self.assertNotIn("src-c", self.gov.ops.doors)
        done = self.gov.review_door(app["app_id"], "coverage",
                                    "human-2", True)
        self.assertEqual(done["state"], "registered")
        self.assertIn("src-c", self.gov.ops.doors)

    def test_door_review_guards(self):
        app = self.gov.apply_door("src-c", "rss", "community",
                                  applicant="collector-1")
        with self.assertRaises(Semantic7Error):
            self.gov.review_door(app["app_id"], "legitimacy",
                                 "collector-1", True)   # 自审
        with self.assertRaises(Semantic7Error):
            self.gov.review_door(app["app_id"], "legitimacy", "ai-1", True)
        self.gov.review_door(app["app_id"], "legitimacy", "human-1", True)
        with self.assertRaises(Semantic7Error):
            self.gov.review_door(app["app_id"], "coverage",
                                 "human-1", True)       # 同一人双审
        with self.assertRaises(Semantic7Error):
            self.gov.review_door(app["app_id"], "coverage",
                                 "human-2", False)      # 拒绝无理由哈希
        rej = self.gov.review_door(app["app_id"], "coverage", "human-2",
                                   False, reason_hash="h1")
        self.assertEqual(rej["state"], "rejected")
        self.assertNotIn("src-c", self.gov.ops.doors)
        with self.assertRaises(Semantic7Error):
            self.gov.apply_door("src-d", "wall_bypass", "official",
                                applicant="collector-1")

    def test_retire_door_needs_replacement_or_gap(self):
        with self.assertRaises(Semantic7Error):
            self.gov.retire_door("src-b", "human-1", "ev1")
        with self.assertRaises(Semantic7Error):
            self.gov.retire_door("src-b", "human-1", "ev1",
                                 replacement="src-b")
        out = self.gov.retire_door("src-b", "human-1", "ev1",
                                   replacement="src-a")
        self.assertEqual(out["replacement"], "src-a")
        with self.assertRaises(Semantic7Error):
            self.gov.ingest_via(rec("退役后证据", source="src-b",
                                    kind="community"), now=NOW)
        # 已入层卡保留不删
        self.assertEqual(len(self.gov.ops.pipe.layer.cards), 2)
        self.assertEqual(self.gov.coverage_plan(now=NOW)["retired_doors"],
                         ["src-b"])

    def test_watchdog_notices_dedupe_claim_resolve(self):
        self.judge(now=NOW)
        w0 = self.gov.watchdog(now=NOW + 7 * DAY + 3600)  # due 档不通知
        self.assertEqual(w0["created"], 0)
        w1 = self.gov.watchdog(now=NOW + 10 * DAY)  # escalate
        self.assertEqual(w1["created"], 1)
        w2 = self.gov.watchdog(now=NOW + 10 * DAY)  # 去重
        self.assertEqual(w2["created"], 0)
        nid = w1["open_notices"][0]["notice_id"]
        with self.assertRaises(Semantic7Error):
            self.gov.claim_notice(nid, "ai-1")
        self.gov.claim_notice(nid, "human-1")
        with self.assertRaises(Semantic7Error):
            self.gov.claim_notice(nid, "human-2")
        # 重判后任务消失, 通知自动消解
        self.judge(now=NOW + 10 * DAY)
        w3 = self.gov.watchdog(now=NOW + 10 * DAY)
        self.assertEqual(w3["resolved"], 1)
        self.assertEqual(w3["open_notices"], [])

    def test_threshold_proposal_governance(self):
        with self.assertRaises(Semantic7Error):
            self.gov.propose_threshold("ai-1", {"diverge_pct": 15}, "ev")
        with self.assertRaises(Semantic7Error):
            self.gov.propose_threshold("human-1", {"secret_knob": 1}, "ev")
        p = self.gov.propose_threshold("human-1", {"diverge_pct": 15},
                                       "ev1")
        with self.assertRaises(Semantic7Error):
            self.gov.approve_threshold(p["proposal_id"], "human-1")
        done = self.gov.approve_threshold(p["proposal_id"], "human-2")
        self.assertEqual(done["state"], "applied")
        self.assertEqual(self.gov.thresholds["diverge_pct"], 15)
        self.assertEqual(self.gov.threshold_version, 2)

    def test_public_ask_face_and_rate_limit(self):
        out = self.gov.ask("user-1", "港口吞吐量", now=NOW)
        self.assertIn("answer_id", out)
        self.assertIn("verdict", out)
        self.assertNotIn("score", out)
        self.assertNotIn("judgment_overlay", out)
        miss = self.gov.ask("user-1", "火星基地人口", now=NOW)
        self.assertEqual(miss["verdict"], "待补")
        with self.assertRaises(Semantic7Error):
            self.gov.ask("", "港口", now=NOW)
        for i in range(18):
            self.gov.ask("user-1", "港口吞吐量", now=NOW)
        with self.assertRaises(Semantic7Error):
            self.gov.ask("user-1", "港口吞吐量", now=NOW)

    def test_coverage_plan(self):
        plan = self.gov.coverage_plan(now=NOW)
        self.assertEqual(plan["verdict"], "待补")
        fills = [p for p in plan["plan"]
                 if p["action"] == "fill_category"]
        self.assertEqual(len(fills), 16)
        late = self.gov.coverage_plan(now=NOW + 3 * DAY)
        revives = [p["source"] for p in late["plan"]
                   if p["action"] == "revive_or_retire_door"]
        self.assertEqual(sorted(revives), ["src-a", "src-b"])

    def test_checkpoint_restore_and_tamper(self):
        app = self.gov.apply_door("src-c", "rss", "community",
                                  applicant="collector-1")
        self.gov.retire_door("src-b", "human-1", "ev1", accept_gap=True)
        pack = self.gov.checkpoint()
        gov2 = SemanticGovern.restore(pack)
        self.assertIn(app["app_id"], gov2.applications)
        self.assertIn("src-b", gov2.retired)
        self.assertEqual(len(gov2.ops.pipe.layer.cards), 2)
        bad = {"sha256": pack["sha256"], "body": pack["body"] + " "}
        with self.assertRaises(Semantic7Error):
            SemanticGovern.restore(bad)

    def test_audit_drain_cursor(self):
        self.gov.apply_door("src-c", "rss", "community",
                            applicant="collector-1")
        rows = self.gov.audit_drain()
        self.assertTrue(rows)
        self.assertTrue(rows[0]["event_id"].startswith("semantic7:"))
        self.assertEqual(self.gov.audit_drain(), [])

    def test_health(self):
        h = self.gov.health(now=NOW)
        self.assertEqual(h["pending_applications"], 0)
        self.assertEqual(h["threshold_version"], 1)
        self.assertEqual(h["ops"]["cards"], 2)


if __name__ == "__main__":
    unittest.main()
