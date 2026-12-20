import unittest

from semantic8 import SemanticClose, Semantic8Error

NOW = 1_700_000_000.0
DAY = 86400


def rec(text, source="src-a", kind="official", category="cat01", **kw):
    r = {"text": text, "source": source, "source_kind": kind,
         "category": category, "country": "CN", "user_lang": "zh-CN",
         "original_lang": "zh", "verdict": "过", "fetched_at": NOW - 60}
    r.update(kw)
    return r


class T(unittest.TestCase):
    def setUp(self):
        self.close = SemanticClose()
        gov = self.close.gov
        gov.ops.register_door("src-a", "official_api", "official",
                              category="cat01", cadence_hours=24)
        gov.ops.register_door("src-b", "rss", "community",
                              cadence_hours=12)
        self.a = gov.ingest_via(rec("港口吞吐量本月增长 港口 吞吐"),
                                now=NOW)
        self.b = gov.ingest_via(
            rec("港口吞吐量本月增长 社区统计 港口",
                source="src-b", kind="community"), now=NOW)

    def judge(self, now=NOW):
        return self.close.gov.ops.pipe.judge_metric(
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": 100, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": 105, "source": "src-b",
              "card_id": self.b["card_id"]}], now=now)

    def notice(self):
        self.judge(now=NOW)
        w = self.close.gov.watchdog(now=NOW + 10 * DAY)
        return w["open_notices"][0]["notice_id"]

    def test_duty_roster_human_and_overlap(self):
        with self.assertRaises(Semantic8Error):
            self.close.add_shift("ai-1", NOW, NOW + 3600)
        with self.assertRaises(Semantic8Error):
            self.close.add_shift("human-1", NOW + 3600, NOW)
        self.close.add_shift("human-1", NOW, NOW + 8 * 3600)
        with self.assertRaises(Semantic8Error):
            self.close.add_shift("human-1", NOW + 3600, NOW + 7200)
        self.close.add_shift("human-2", NOW, NOW + 8 * 3600)
        self.assertEqual(self.close.on_duty(NOW + 60),
                         ["human-1", "human-2"])
        self.assertEqual(self.close.on_duty(NOW + 9 * 3600), [])

    def test_suggest_assignee_lightest_no_auto(self):
        empty = self.close.suggest_assignee(NOW)
        self.assertEqual(empty["verdict"], "待补")
        self.assertIsNone(empty["suggested"])
        self.close.add_shift("human-1", NOW, NOW + 8 * 3600)
        self.close.add_shift("human-2", NOW, NOW + 8 * 3600)
        nid = self.notice()
        self.close.gov.claim_notice(nid, "human-1")
        out = self.close.suggest_assignee(NOW + 60)
        self.assertEqual(out["suggested"], "human-2")
        self.assertEqual(out["load"], {"human-1": 1, "human-2": 0})

    def test_delivery_sync_idempotent_and_ack(self):
        nid = self.notice()
        self.assertEqual(self.close.sync_deliveries()["created"], 1)
        self.assertEqual(self.close.sync_deliveries()["created"], 0)
        with self.assertRaises(Semantic8Error):
            self.close.ack_delivery(nid, "ai-1")
        row = self.close.ack_delivery(nid, "human-1")
        self.assertEqual(row["state"], "acked")
        self.assertNotIn("text", row)
        with self.assertRaises(Semantic8Error):
            self.close.ack_delivery(nid, "human-1")
        with self.assertRaises(Semantic8Error):
            self.close.ack_delivery("notice-x", "human-1")

    def test_delivery_retry_cap_escalates(self):
        nid = self.notice()
        self.close.sync_deliveries()
        with self.assertRaises(Semantic8Error):
            self.close.fail_delivery(nid, "")
        self.close.fail_delivery(nid, "rh1")
        self.close.fail_delivery(nid, "rh2")
        row = self.close.fail_delivery(nid, "rh3")
        self.assertEqual(row["state"], "escalated")
        self.assertEqual(row["attempts"], 3)
        with self.assertRaises(Semantic8Error):
            self.close.ack_delivery(nid, "human-1")

    def test_pipeline_params_threshold_wiring(self):
        pack = self.close.pipeline_params(expected_version=1)
        self.assertEqual(pack["verdict"], "过")
        self.assertEqual(pack["params"]["diverge_pct"], 20.0)
        stale = self.close.pipeline_params(expected_version=99)
        self.assertEqual(stale["verdict"], "待补")
        p = self.close.gov.propose_threshold(
            "human-1", {"diverge_pct": 15}, "ev1")
        self.close.gov.approve_threshold(p["proposal_id"], "human-2")
        pack2 = self.close.pipeline_params(expected_version=2)
        self.assertEqual(pack2["verdict"], "过")
        self.assertEqual(pack2["params"]["diverge_pct"], 15)
        self.assertNotEqual(pack["sha256"], pack2["sha256"])

    def test_blind_readiness_pending_no_score(self):
        out = self.close.blind_readiness(now=NOW)
        self.assertEqual(out["verdict"], "待补")
        self.assertIsNone(out["score"])
        self.assertEqual(out["old_baseline"]["ok"], 15)
        self.assertFalse(out["gates"]["cards"]["ok"])
        self.assertFalse(out["gates"]["zero_categories"]["ok"])
        self.assertTrue(out["plan"])

    def test_capacity_missing_assumptions_pending(self):
        self.assertEqual(self.close.capacity()["verdict"], "待补")
        ok = self.close.capacity(daily_ingests=100, daily_answers=100)
        self.assertEqual(ok["verdict"], "过")
        over = self.close.capacity(daily_ingests=100000,
                                   daily_answers=100000)
        self.assertEqual(over["verdict"], "不过")

    def test_daily_report_sealed_no_body(self):
        self.close.add_shift("human-1", NOW, NOW + 8 * 3600)
        nid = self.notice()
        self.close.sync_deliveries()
        rep = self.close.daily_report(now=NOW + 60)
        self.assertEqual(rep["on_duty"], ["human-1"])
        self.assertEqual(rep["deliveries"]["pending"], 1)
        self.assertEqual(rep["blind"], "待补")
        self.assertEqual(len(rep["sha256"]), 64)
        self.assertNotIn("港口吞吐量本月增长", str(rep))

    def test_checkpoint_restore_and_tamper(self):
        self.close.add_shift("human-1", NOW, NOW + 8 * 3600)
        nid = self.notice()
        self.close.sync_deliveries()
        self.close.ack_delivery(nid, "human-1")
        pack = self.close.checkpoint()
        close2 = SemanticClose.restore(pack)
        self.assertEqual(close2.on_duty(NOW + 60), ["human-1"])
        self.assertEqual(close2.deliveries[nid]["state"], "acked")
        self.assertEqual(len(close2.gov.ops.pipe.layer.cards), 2)
        bad = {"sha256": pack["sha256"], "body": pack["body"] + " "}
        with self.assertRaises(Semantic8Error):
            SemanticClose.restore(bad)

    def test_audit_drain_cursor(self):
        self.close.add_shift("human-1", NOW, NOW + 3600)
        rows = self.close.audit_drain()
        self.assertTrue(rows)
        self.assertTrue(rows[0]["event_id"].startswith("semantic8:"))
        self.assertEqual(self.close.audit_drain(), [])

    def test_health(self):
        h = self.close.health(now=NOW)
        self.assertEqual(h["gov"]["threshold_version"], 1)
        self.assertEqual(h["deliveries"], 0)
        self.assertEqual(h["escalated"], 0)

    def test_gov_face_still_works_through_close(self):
        out = self.close.gov.ask("user-1", "港口吞吐量", now=NOW)
        self.assertIn("answer_id", out)
        miss = self.close.gov.ask("user-1", "火星基地人口", now=NOW)
        self.assertEqual(miss["verdict"], "待补")


if __name__ == "__main__":
    unittest.main()
