#!/usr/bin/env python3
import unittest
from guanshi_qa import ask, screen, QALedger

E3 = [
    {"route": "aladdin", "claim": "采集量上升", "stance": "support",
     "value": 12, "source_tag": "aladdin-daily", "freshness_days": 0},
    {"route": "semantic", "claim": "语义面同向", "stance": "support",
     "source_tag": "semantic-blind", "freshness_days": 1},
    {"route": "brain", "claim": "正本口径一致", "stance": "neutral",
     "source_tag": "aad60807", "freshness_days": 2},
]


class TestGuanshiQA(unittest.TestCase):
    def test_public_rejected(self):
        with self.assertRaises(PermissionError):
            ask("方向?", "public", E3)

    def test_empty_question(self):
        with self.assertRaises(ValueError):
            ask("  ", "commander", E3)

    def test_triangulation_pass(self):
        r = ask("势头成立?", "commander", E3)
        self.assertEqual(r["verdict"], "过")
        self.assertEqual(len(r["citations"]), 3)

    def test_two_routes_pending(self):
        r = ask("势头成立?", "liudi", E3[:2])
        self.assertEqual(r["verdict"], "待补")
        self.assertTrue(any("缺路" in m for m in r["missing"]))

    def test_untagged_number_rejected(self):
        bad = E3 + [{"route": "external", "claim": "涨50%", "value": 50}]
        r = ask("涨多少?", "commander", bad)
        self.assertEqual(r["rejected"], 1)
        self.assertEqual(r["verdict"], "待补")

    def test_conflict_needs_seats_judgment(self):
        ev = E3 + [{"route": "external", "claim": "反向信号",
                    "stance": "oppose", "source_tag": "ext-1"}]
        self.assertEqual(ask("成立?", "commander", ev)["verdict"], "待补")
        r = ask("成立?", "commander", ev, seats_judgment="过: 反向为噪声")
        self.assertEqual(r["verdict"], "过")
        self.assertTrue(r["conflict"])

    def test_scorecard_pending_blocks(self):
        r = ask("资产可入?", "commander", E3,
                scorecard_result={"verdict": "待补", "missing": ["inst_13f"]})
        self.assertEqual(r["verdict"], "待补")

    def test_direction_final_ruling_owner(self):
        r = ask("方向定不定?", "owner", E3, direction=True)
        self.assertEqual(r["final_ruling"], "掌舵人")

    def test_screening_only_ranks(self):
        ranked = screen(list(reversed(E3)))
        self.assertEqual(ranked[0]["freshness_days"], 0)

    def test_ledger_hash_chain(self):
        led = QALedger()
        led.append(ask("势头成立?", "commander", E3))
        led.append(ask("势头成立?", "liudi", E3[:1]))
        self.assertTrue(led.verify())
        led.rows[0]["result"]["verdict"] = "改"
        self.assertFalse(led.verify())


if __name__ == "__main__":
    unittest.main(verbosity=2)
