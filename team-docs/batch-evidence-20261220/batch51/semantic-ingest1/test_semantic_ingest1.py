"""语义入层一测试: 合成文本标注 synthetic, 不冒充真语料。"""
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from semantic_ingest1 import SemanticIngest, IngestError, REGISTRY  # noqa: E402

TEXT = ("synthetic shelf text for ingest gate testing. " * 12).strip()


def manifest(cid="cn-tax", text=TEXT, **over):
    reg = REGISTRY[cid]
    m = {"class_id": cid,
         "url": f"https://www.{reg['domain']}/synthetic/page",
         "country": reg["country"], "original_lang": reg["original_lang"],
         "user_lang": "zh-CN", "checked_date": "2026-12-20",
         "sha256": hashlib.sha256(text.encode()).hexdigest(),
         "shelf_pointer": f"shelf://synthetic/{cid}",
         "category": "cat01", "doc_kind": reg["doc_kind"]}
    m.update(over)
    return m


class TestIngest1(unittest.TestCase):
    def setUp(self):
        self.ing = SemanticIngest()

    def test_ingest_verified_card_pointer_only(self):
        out = self.ing.ingest(manifest(), TEXT)
        card = out["card"]
        self.assertFalse(out["duplicate"])
        self.assertEqual(card["shelf_pointer"], "shelf://synthetic/cn-tax")
        self.assertLessEqual(len(card["excerpt"]), 120)
        self.assertEqual(card["verdict"], "待补")  # 官方 != 真
        self.assertEqual(self.ing.coverage()["real_cards"], 1)

    def test_idempotent_duplicate(self):
        self.ing.ingest(manifest(), TEXT)
        out = self.ing.ingest(manifest(), TEXT)
        self.assertTrue(out["duplicate"])
        self.assertEqual(self.ing.coverage()["real_cards"], 1)

    def test_sha_mismatch_rejected(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(sha256="0" * 64), TEXT)

    def test_domain_and_doc_kind_mismatch_rejected(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(url="https://example.com/x"), TEXT)
        with self.assertRaises(IngestError):  # 说明面冒充原文
            self.ing.ingest(manifest(cid="us-labor", doc_kind="statute"),
                            TEXT)

    def test_mention_only_and_short_rejected(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(mention_only=True), TEXT)
        short = "too short"
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(text=short), short)

    def test_long_cn_segment_required(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(cid="long-cn"), TEXT)
        out = self.ing.ingest(
            manifest(cid="long-cn",
                     segment={"page_from": 4, "page_to": 32}), TEXT)
        self.assertEqual(out["manifest"]["segment"]["page_from"], 4)

    def test_long_en_pending_until_human_ruling(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(cid="long-en"), TEXT)
        with self.assertRaises(IngestError):  # AI 裁定拒
            self.ing.rule_pending("long-en", "semantic_equiv", "ai-1",
                                  "ai", "a" * 64)
        self.ing.rule_pending("long-en", "semantic_equiv", "commander",
                             "human", "a" * 64)
        out = self.ing.ingest(manifest(cid="long-en"), TEXT)
        self.assertIn("long-en",
                      self.ing.coverage()["ingested_classes"])
        self.assertFalse(out["duplicate"])

    def test_verdict_pass_needs_dual_route_evidence(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(verdict="过"), TEXT)
        out = self.ing.ingest(
            manifest(verdict="过", dual_route_evidence_hash="b" * 64),
            TEXT)
        self.assertEqual(out["card"]["verdict"], "过")

    def test_coordinates_not_inferred(self):
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(country="US"), TEXT)
        with self.assertRaises(IngestError):
            self.ing.ingest(manifest(original_lang="en"), TEXT)

    def test_ingest_many_isolates_bad(self):
        out = self.ing.ingest_many([
            (manifest(), TEXT),
            (manifest(cid="cn-court", sha256="0" * 64), TEXT),
            (manifest(cid="us-labor", text=TEXT + " labor"),
             TEXT + " labor")])
        self.assertEqual(len(out["ok"]), 2)
        self.assertEqual(len(out["bad"]), 1)
        self.assertEqual(out["bad"][0]["class_id"], "cn-court")

    def test_coverage_honest_pending(self):
        cov = self.ing.coverage()
        self.assertEqual((cov["classes_total"], cov["verified"],
                          cov["real_cards"]), (9, 8, 0))
        self.assertFalse(cov["blind_ready"])
        self.assertEqual(cov["verdict"], "待补")
        self.ing.ingest(manifest(), TEXT)
        cov = self.ing.coverage()
        self.assertEqual(cov["ingested_classes"], ["cn-tax"])
        self.assertEqual(len(cov["pending_classes"]), 8)

    def test_checkpoint_restore_and_drain(self):
        self.ing.ingest(manifest(), TEXT)
        pack = self.ing.checkpoint()
        back = SemanticIngest.restore(pack)
        self.assertEqual(back.coverage()["real_cards"], 1)
        self.assertTrue(back.ingest(manifest(), TEXT)["duplicate"])
        bad = dict(pack, body=pack["body"] + "x")
        with self.assertRaises(IngestError):
            SemanticIngest.restore(bad)
        rows = self.ing.audit_drain()
        self.assertEqual(rows[0]["event_id"], "semantic-ingest1:0")
        self.assertEqual(self.ing.audit_drain(), [])


if __name__ == "__main__":
    unittest.main()
