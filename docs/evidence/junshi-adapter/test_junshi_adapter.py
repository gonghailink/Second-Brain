#!/usr/bin/env python3
"""军师 adapter 骨架自测: 四层路由/降档诚实/不编答/禁入字段。"""
import unittest

from junshi_adapter import (LAYERS, assess, assemble_answers,
                            build_bus_payload, classify_layer, validate_supply)

GOOD_SUPPLY = {"route": "aladdin", "source": "official-x", "date": "2026-12-24",
               "calibre": "月度", "evidence_tier": "实锤", "gap": "无",
               "freshness": "当日"}


class TestRoute(unittest.TestCase):
    def test_four_layers_explicit(self):
        for layer in ["个人", "普通公司", "上市公司", "国家"]:
            r = classify_layer("任意题面", layer)
            self.assertEqual(r["layer"], layer)

    def test_stack_reuse_and_nation_separate(self):
        self.assertTrue(set(LAYERS["个人"]["stack"]) < set(LAYERS["普通公司"]["stack"]))
        self.assertTrue(set(LAYERS["普通公司"]["stack"]) < set(LAYERS["上市公司"]["stack"]))
        self.assertIn("capital_chain_ten_checks", LAYERS["上市公司"]["stack"])
        self.assertEqual(LAYERS["国家"]["stack"], ["bawei"])

    def test_keyword_and_ambiguous_hold(self):
        self.assertEqual(classify_layer("他的月薪和存款怎样安排")["layer"], "个人")
        self.assertIsNone(classify_layer("今天天气怎样")["layer"])
        self.assertIsNone(classify_layer("任意", "火星层")["layer"])


class TestSupply(unittest.TestCase):
    def test_good_supply_usable(self):
        usable, problems = validate_supply([GOOD_SUPPLY])
        self.assertEqual((len(usable), problems), (1, []))

    def test_unlabeled_and_inference_downgraded(self):
        bad = dict(GOOD_SUPPLY); del bad["source"]
        inf = dict(GOOD_SUPPLY, evidence_tier="推断")
        usable, problems = validate_supply([bad, inf])
        self.assertEqual(len(usable), 0)
        self.assertEqual(len(problems), 2)


class TestAssess(unittest.TestCase):
    def test_no_transport_hold_no_fake_answer(self):
        r = assess({"question_id": "Q1", "layer": "个人", "prompt": "月薪安排",
                    "supply": [GOOD_SUPPLY]})
        self.assertEqual(r["status"], "HOLD_待补")
        self.assertIsNone(r["answer"])
        self.assertEqual(r["model_hops_measured"], 0)
        self.assertEqual(r["true_number"], "0/31")
        self.assertIsNone(r["price"])
        self.assertFalse(r["sold"])
        self.assertEqual(r["helmsman_final"], "pending")
        self.assertEqual(r["bus_payload"]["path"], "/engines/junshi/assess")
        self.assertEqual(r["bus_payload"]["nodes"],
                         ["alchemy.collect", "verdict.gate"])

    def test_forbidden_fields_rejected(self):
        for req in ({"prompt": "x", "rubric": {}},
                    {"prompt": "x", "api_key": "should-not-echo"},
                    {"prompt": "x", "nested": {"token": "y"}}):
            r = assess(req)
            self.assertEqual(r["status"], "REJECT")
            self.assertNotIn("should-not-echo", str(r))

    def test_undecided_layer_hold(self):
        r = assess({"prompt": "今天天气怎样"})
        self.assertEqual(r["status"], "HOLD_待补")
        self.assertIsNone(r["layer"])

    def test_fake_transport_trace_and_hops_split(self):
        seen = {}

        def transport(payload):
            seen.update(payload)
            return {"answer": "管线答文", "model_hops_measured": 0,
                    "model_hops_declared": 1,
                    "trace": [{"node": "verdict.gate", "state": "ok"}]}

        r = assess({"question_id": "Q9", "layer": "国家", "prompt": "汇率与外储"},
                   transport=transport)
        self.assertEqual(r["status"], "OK")
        self.assertEqual(seen["stack"], ["bawei"])
        self.assertEqual(r["model_hops_measured"], 0)
        self.assertEqual(r["model_hops_declared"], 1)
        self.assertTrue(r["downgraded"])  # 无供数明标降档
        self.assertEqual(len(r["input_sha256"]), 64)

    def test_empty_pipeline_output_hold(self):
        r = assess({"layer": "个人", "prompt": "月薪"},
                   transport=lambda p: {"answer": "  "})
        self.assertEqual(r["status"], "HOLD_待补")
        self.assertIsNone(r["answer"])


class TestAssemble(unittest.TestCase):
    def test_missing_not_faked(self):
        out = assemble_answers([
            {"question_id": "Q1", "status": "OK", "answer": "答"},
            {"question_id": "Q2", "status": "HOLD_待补", "answer": None}])
        self.assertEqual(out["answers"], {"Q1": "答"})
        self.assertEqual(out["missing"], ["Q2"])
        self.assertEqual(out["candidate"], "junshi-pipeline")

    def test_bus_payload_shape(self):
        p = build_bus_payload({"question_id": "Q4", "prompt": "x"},
                              {"layer": "普通公司"}, [])
        self.assertEqual(p["tool"], "junshi__assess")
        self.assertIn("operation", p["stack"])
        self.assertFalse(p["auto_execute"])


if __name__ == "__main__":
    unittest.main(verbosity=2)


class TestExceptionHardening(unittest.TestCase):
    """异常捕获硬化: transport 抛错/畸形返回/循环入参一律 HOLD/REJECT 不编答。"""
    REQ = {"question_id": "Q1", "layer": "个人", "prompt": "月薪安排"}

    def test_transport_timeout_retryable_no_echo(self):
        def boom(p):
            raise TimeoutError("secret-token-xyz at 10.0.0.1")
        r = assess(dict(self.REQ), transport=boom)
        self.assertEqual(r["status"], "HOLD_待补")
        self.assertIsNone(r["answer"])
        self.assertEqual(r["error"], {"type": "TimeoutError", "class": "retryable"})
        self.assertNotIn("secret-token-xyz", str(r))
        self.assertNotIn("10.0.0.1", str(r))
        self.assertTrue(all(e["state"] == "error" for e in r["trace"][-2:]))

    def test_transport_generic_non_retryable(self):
        def boom(p):
            raise ValueError("bad")
        r = assess(dict(self.REQ), transport=boom)
        self.assertEqual(r["error"]["class"], "non_retryable")
        self.assertEqual(r["model_hops_measured"], 0)

    def test_keyboard_interrupt_propagates(self):
        def boom(p):
            raise KeyboardInterrupt
        with self.assertRaises(KeyboardInterrupt):
            assess(dict(self.REQ), transport=boom)

    def test_malformed_raw_variants_hold(self):
        for raw in (None, "答文字符串", 42, ["x"], {"answer": 123},
                    {"answer": None}):
            r = assess(dict(self.REQ), transport=lambda p, raw=raw: raw)
            self.assertEqual(r["status"], "HOLD_待补", raw)
            self.assertIsNone(r["answer"])

    def test_malformed_trace_and_hops_sanitized(self):
        r = assess(dict(self.REQ), transport=lambda p: {
            "answer": "答", "trace": [{"node": "a"}, "junk", 7],
            "model_hops_measured": -1, "model_hops_declared": True})
        self.assertEqual(r["status"], "OK")
        self.assertEqual(r["trace_dropped"], 2)
        self.assertIsNone(r["model_hops_measured"])
        self.assertIsNone(r["model_hops_declared"])

    def test_cyclic_and_deep_request_no_crash(self):
        req = dict(self.REQ)
        req["self"] = req
        r = assess(req)  # 循环键不在 payload 内: 不崩, 无 transport 照 HOLD
        self.assertEqual(r["status"], "HOLD_待补")
        cyc_supply = dict(GOOD_SUPPLY)
        cyc_supply["freshness"] = cyc_supply  # 非 str 标签先被供数校验降档
        r3 = assess(dict(self.REQ, supply=[cyc_supply]))
        self.assertEqual(r3["status"], "HOLD_待补")
        self.assertEqual(r3["supply_usable"], 0)
        deep = cur = {}
        for _ in range(60):
            cur["n"] = {}
            cur = cur["n"]
        r2 = assess({"prompt": "月薪", "layer": "个人", "deep": deep})
        self.assertIn(r2["status"], ("HOLD_待补", "REJECT"))

    def test_non_str_prompt_and_supply_shapes(self):
        self.assertEqual(assess({"prompt": 123})["status"], "REJECT")
        usable, problems = validate_supply("not-a-list")
        self.assertEqual((usable, len(problems)), ([], 1))
        bad = dict(GOOD_SUPPLY, source=123)
        usable, problems = validate_supply([bad])
        self.assertEqual(len(usable), 0)

    def test_assemble_malformed_entries(self):
        out = assemble_answers([{"question_id": "Q1", "status": "OK",
                                 "answer": "答"}, "junk", None,
                                {"question_id": "Q2", "status": "OK",
                                 "answer": 5}])
        self.assertEqual(out["answers"], {"Q1": "答"})
        self.assertEqual(out["missing"], ["Q2"])
        self.assertEqual(out["malformed"], 2)
        self.assertEqual(assemble_answers("nope")["malformed"], 1)
