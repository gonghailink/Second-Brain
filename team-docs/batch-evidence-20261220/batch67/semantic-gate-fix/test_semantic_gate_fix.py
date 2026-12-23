"""闸面两修测试: 合成文本标注 synthetic, 不冒充真语料/真卡。"""
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from semantic_gate_fix import SemanticGateFix, IngestError, REGISTRY  # noqa: E402


def text_for(tag):
    return (f"synthetic shelf text {tag} for gate fix testing. " * 12).strip()


def manifest(cid="cn-tax", text=None, **over):
    text = text if text is not None else text_for(cid)
    reg = REGISTRY[cid]
    m = {"class_id": cid,
         "url": f"https://www.{reg['domains'][0]}/synthetic/page",
         "country": reg["country"], "original_lang": reg["original_lang"],
         "user_lang": "zh-CN", "checked_date": "2026-12-20",
         "sha256": hashlib.sha256(text.encode()).hexdigest(),
         "shelf_pointer": f"shelf://synthetic/{cid}",
         "category": "cat01", "doc_kind": reg["doc_kind"]}
    m.update(over)
    return m, text


class TestGateFix(unittest.TestCase):
    def setUp(self):
        self.ing = SemanticGateFix()

    # batch64 规格测试一: cn-health 双卡各过其域
    def test_cn_health_dual_cards_each_domain(self):
        self.assertEqual(REGISTRY["cn-health"]["domains"],
                         ["nhsa.gov.cn", "gov.cn"])
        m1, t1 = manifest(cid="cn-health", card_role="primary")
        self.assertFalse(self.ing.ingest(m1, t1)["duplicate"])
        t2 = text_for("cn-health-cross")
        m2, _ = manifest(
            cid="cn-health", text=t2, card_role="cross_check",
            url="https://www.gov.cn/gongbao/content/2020/"
                "content_5547646.htm")
        out = self.ing.ingest(m2, t2)
        self.assertFalse(out["duplicate"])
        self.assertEqual(self.ing.coverage()["real_cards"], 2)

    # 规格测试二: 主源卡填对照域拒 (及对照卡填主源域拒)
    def test_card_role_domain_swap_rejected(self):
        t = text_for("swap1")
        m, _ = manifest(cid="cn-health", text=t, card_role="primary",
                        url="https://www.gov.cn/x")
        with self.assertRaises(IngestError):
            self.ing.ingest(m, t)
        t = text_for("swap2")
        m, _ = manifest(cid="cn-health", text=t, card_role="cross_check",
                        url="https://www.nhsa.gov.cn/x")
        with self.assertRaises(IngestError):
            self.ing.ingest(m, t)
        # 无 role 默认主源, 对照域同样拒; 未知 role 拒; 外域拒
        t = text_for("swap3")
        m, _ = manifest(cid="cn-health", text=t,
                        url="https://www.gov.cn/x")
        with self.assertRaises(IngestError):
            self.ing.ingest(m, t)
        m, t = manifest(card_role="bogus")
        with self.assertRaises(IngestError):
            self.ing.ingest(m, t)
        m, t = manifest(url="https://example.com/x")
        with self.assertRaises(IngestError):
            self.ing.ingest(m, t)

    # 规格测试三: segment 字符串抛 IngestError 且批量隔离好卡照入
    def test_segment_string_ingest_error_and_isolation(self):
        bad, tb = manifest(cid="long-cn", segment="printed_pages_4_32")
        with self.assertRaises(IngestError):
            self.ing.validate_manifest(bad, tb)
        good, tg = manifest(cid="cn-tax")
        out = self.ing.ingest_many([(bad, tb), (good, tg)])
        self.assertEqual(len(out["ok"]), 1)
        self.assertEqual(len(out["bad"]), 1)
        self.assertEqual(out["bad"][0]["class_id"], "long-cn")
        self.assertIn("segment", out["bad"][0]["error"])

    # 规格测试四: segment 字典形态过; 坏形态逐项 IngestError
    def test_segment_dict_passes_bad_forms_rejected(self):
        m, t = manifest(cid="long-cn", card_role="segment",
                        segment={"page_from": 4, "page_to": 32})
        out = self.ing.ingest(m, t)
        self.assertEqual(out["manifest"]["segment"]["page_to"], 32)
        for seg in (None, {}, {"page_from": 4},
                    {"page_from": None, "page_to": None},
                    {"page_from": 0, "page_to": 32},
                    {"page_from": True, "page_to": 32},
                    {"page_from": 4.5, "page_to": 32},
                    {"page_from": 32, "page_to": 4},
                    ["4", "32"]):
            m, t = manifest(cid="long-cn", segment=seg)
            with self.assertRaises(IngestError, msg=f"segment={seg!r}"):
                self.ing.validate_manifest(m, t)

    # batch64 探针重跑: 9 卡合成填满 9/9 兼容, null 模板 9/9 拒
    def test_probe_nine_cards(self):
        cards = []
        for cid in ("cn-tax", "us-labor", "cn-court", "us-housing",
                    "cn-health", "eu-trade", "us-sec"):
            cards.append(manifest(cid=cid))
        t = text_for("cn-health-cross-probe")
        cards.append(manifest(
            cid="cn-health", text=t, card_role="cross_check",
            url="https://www.gov.cn/gongbao/content/2020/"
                "content_5547646.htm"))
        cards.append(manifest(cid="long-cn", card_role="segment",
                              segment={"page_from": 4, "page_to": 32}))
        self.assertEqual(len(cards), 9)
        for m, t in cards:  # 合成填满: 9/9 过闸 (只验闸不入层)
            self.ing.validate_manifest(m, t)
        for m, t in cards:  # 原样 null 模板: 9/9 被拒
            null_m = dict(m, user_lang=None, checked_date=None,
                          sha256=None, shelf_pointer=None, category=None)
            with self.assertRaises(IngestError):
                self.ing.validate_manifest(null_m, t)

    def test_registry_single_domain_classes_unchanged(self):
        for cid, reg in REGISTRY.items():
            if cid != "cn-health":
                self.assertEqual(len(reg["domains"]), 1, cid)
            self.assertEqual(reg["domain"], reg["domains"][0], cid)


if __name__ == "__main__":
    unittest.main()
