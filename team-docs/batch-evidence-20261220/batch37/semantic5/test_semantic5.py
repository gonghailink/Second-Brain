import time
import unittest

from semantic5 import SemanticPipeline, Semantic5Error

NOW = 1_700_000_000.0


def rec(text, source="src-a", kind="official", verdict="过", **kw):
    r = {"text": text, "source": source, "source_kind": kind,
         "category": "cat01", "country": "CN", "user_lang": "zh-CN",
         "original_lang": "zh", "verdict": verdict,
         "fetched_at": NOW - 60}
    r.update(kw)
    return r


class T(unittest.TestCase):
    def setUp(self):
        self.p = SemanticPipeline()
        self.a = self.p.ingest(rec("港口吞吐量本月增长 港口 吞吐"),
                               now=NOW)
        self.b = self.p.ingest(rec("港口吞吐量本月增长 社区统计 港口",
                                   source="src-b", kind="community"),
                               now=NOW)

    def test_ingest_index_aligned_and_idempotent(self):
        h = self.p.health(now=NOW)
        self.assertTrue(h["index_aligned"])
        self.assertEqual(h["cards"], 2)
        again = self.p.ingest(rec("港口吞吐量本月增长 港口 吞吐"),
                              now=NOW)
        self.assertEqual(again["card_id"], self.a["card_id"])
        self.assertEqual(self.p.health(now=NOW)["indexed"], 2)

    def test_ingest_many_isolates_bad(self):
        out = self.p.ingest_many(
            [rec("新证据一条 港口"), {"text": "缺字段"},
             rec("新证据二条 港口", category="编造类")], now=NOW)
        self.assertEqual(len(out["ok"]), 1)
        self.assertEqual(len(out["bad"]), 2)

    def test_judge_requires_ingested_card(self):
        with self.assertRaises(Semantic5Error):
            self.p.judge_metric([{"entity": "港口", "metric": "吞吐",
                                  "route": "official", "value": 100,
                                  "source": "s", "card_id": "sem-不存在"}],
                                now=NOW)

    def test_answer_grounded_pass(self):
        ans = self.p.answer("港口吞吐", now=NOW)
        self.assertEqual(ans["verdict"], "过")
        self.assertTrue(ans["citations"])
        for c in ans["citations"]:
            self.assertIn(f"[{c}]", ans["text"])

    def test_answer_no_evidence_pending(self):
        ans = self.p.answer("火星基地人口", now=NOW)
        self.assertEqual(ans["verdict"], "待补")
        self.assertEqual(ans["citations"], [])

    def test_diverge_overlay_downgrades(self):
        j = self.p.judge_metric(
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": 100, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": 200, "source": "src-b",
              "card_id": self.b["card_id"]}], now=NOW)
        self.assertEqual(j["verdict"], "不过")
        ans = self.p.answer("港口吞吐", now=NOW)
        self.assertEqual(ans["verdict"], "待补")
        self.assertTrue(ans["judge_overlay"]["conflict_cards"])

    def test_overdue_overlay_downgrades(self):
        self.p.judge_metric(
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": 100, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": 105, "source": "src-b",
              "card_id": self.b["card_id"]}], now=NOW)
        fresh = self.p.answer("港口吞吐", now=NOW)
        self.assertEqual(fresh["verdict"], "过")
        late = self.p.answer("港口吞吐", now=NOW + 8 * 86400)
        self.assertEqual(late["verdict"], "待补")
        self.assertTrue(late["judge_overlay"]["overdue_cards"])
        self.assertEqual(self.p.health(now=NOW + 8 * 86400)
                         ["due_rechecks"], 1)

    def test_blind_adapter_and_corpus_gate(self):
        qs = [{"qid": "q1", "question": "港口吞吐", "category": "cat01",
               "user_lang": "zh-CN",
               "expect": {"verdict": "pass",
                          "cards": [self.a["card_id"]]}},
              {"qid": "q2", "question": "火星基地人口",
               "expect": {"verdict": "pending", "cards": []}}]
        out = self.p.blind(qs)
        self.assertEqual(out["metrics"]["fake_cites"], 0)
        self.assertEqual(out["metrics"]["refusal_acc"], 1.0)
        gate = self.p.blind(qs, min_cards=99)
        self.assertEqual(gate["verdict"], "pending")
        self.assertIsNone(gate["metrics"])

    def test_checkpoint_restore_and_tamper(self):
        self.p.judge_metric(
            [{"entity": "港口", "metric": "吞吐", "route": "official",
              "value": 100, "source": "src-a",
              "card_id": self.a["card_id"]},
             {"entity": "港口", "metric": "吞吐", "route": "community",
              "value": 200, "source": "src-b",
              "card_id": self.b["card_id"]}], now=NOW)
        pack = self.p.checkpoint()
        q = SemanticPipeline.restore(pack)
        self.assertTrue(q.health(now=NOW)["index_aligned"])
        self.assertEqual(q.answer("港口吞吐", now=NOW)["verdict"],
                         "待补")
        again = q.ingest(rec("港口吞吐量本月增长 港口 吞吐"), now=NOW)
        self.assertEqual(again["card_id"], self.a["card_id"])
        bad = {"sha256": pack["sha256"], "body": pack["body"] + "x"}
        with self.assertRaises(Semantic5Error):
            SemanticPipeline.restore(bad)

    def test_audit_drain_cursor_idempotent(self):
        rows1 = self.p.audit_drain()
        self.assertTrue(rows1)
        self.assertEqual(rows1[0]["event_id"], "semantic5:0")
        self.assertEqual(self.p.audit_drain(), [])
        self.p.answer("港口吞吐", now=NOW)
        rows2 = self.p.audit_drain()
        self.assertEqual(len(rows2), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
