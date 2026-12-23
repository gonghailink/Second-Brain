#!/usr/bin/env python3
"""合成夹具测试（非盲评、非语料）：验可比子集口径与防漂移闸。"""
import copy
import json
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import semantic_subset as ss


class TestSubset(unittest.TestCase):
    def setUp(self):
        self.qs, self.base, self.res = ss._fixture()

    def test_baseline_comparable_19_all_pass(self):
        s = ss.score(self.qs, self.base, self.res)
        self.assertEqual((s["total_questions"], s["comparable_total"],
                          s["comparable_pass"], s["excluded_missing_corpus"]),
                         (32, 19, 19, 13))
        self.assertEqual(s["comparable_rate"], 1.0)
        self.assertEqual(s["pass_delta_vs_baseline"], 0)

    def test_missing_corpus_excluded_from_denominator(self):
        # 缺语料题无命中不拉低可比通过率（旧口径 15/32 的漂移防法）
        s = ss.score(self.qs, self.base, self.res)
        self.assertNotEqual(s["comparable_rate"], round(15 / 32, 4))

    def test_regression_counted(self):
        res = copy.deepcopy(self.res)
        res[0]["hits"] = []
        s = ss.score(self.qs, self.base, res)
        self.assertEqual(s["comparable_pass"], 18)
        self.assertEqual(s["pass_delta_vs_baseline"], -1)

    def test_refusal_contamination_flagged(self):
        res = copy.deepcopy(self.res)
        for r in res:
            if r["qid"] == "Q021":
                r["hits"] = ["leaked"]
        s = ss.score(self.qs, self.base, res)
        self.assertEqual(s["refusal_contamination"], ["Q021"])
        self.assertEqual(s["comparable_pass"], 18)

    def test_missing_unexpected_hit_not_scored(self):
        res = copy.deepcopy(self.res)
        for r in res:
            if r["qid"] == "Q025":
                r["hits"] = ["surprise"]
        s = ss.score(self.qs, self.base, res)
        self.assertEqual(s["missing_unexpected_hits"], ["Q025"])
        self.assertEqual(s["comparable_pass"], 19)  # 只标记待复核，不偷分

    def test_count_drift_rejected(self):
        base = copy.deepcopy(self.base)
        base[0]["class"] = "missing_corpus"  # 14/4/14，分母漂移
        with self.assertRaises(ValueError):
            ss.score(self.qs, base, self.res)

    def test_refusal_identity_rejected(self):
        base = copy.deepcopy(self.base)
        for r in base:
            if r["qid"] == "Q021":
                r["class"] = "comparable_ok"
            if r["qid"] == "Q001":
                r["class"] = "refusal"  # 计数仍 15/4/13，但拒答组身份错
        with self.assertRaises(ValueError):
            ss.score(self.qs, base, self.res)

    def test_misaligned_or_duplicate_rejected(self):
        with self.assertRaises(ValueError):
            ss.score(self.qs, self.base, self.res[:-1])  # results 缺题
        with self.assertRaises(ValueError):
            ss.score(self.qs + [self.qs[0]], self.base, self.res)  # qid 重复

    def test_blind_pack_only_comparable(self):
        with tempfile.TemporaryDirectory() as d:
            info = ss.blind_pack(self.qs, self.base, self.res, d)
            self.assertEqual(info["pack_items"], 19)
            pack = json.loads((pathlib.Path(d) / "blind-pack.json").read_text(encoding="utf-8"))
            self.assertEqual(len(pack), 19)
            self.assertTrue(all(set(p["scores"]) == set(ss.NINE_DIMS) for p in pack))
            self.assertTrue(all("qid" not in p for p in pack))  # 去标识
            self.assertEqual(len(info["sealed_key_sha256"]), 64)


if __name__ == "__main__":
    unittest.main(verbosity=2)
