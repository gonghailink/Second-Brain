#!/usr/bin/env python3
import pathlib
import unittest
from datetime import datetime, timedelta, timezone

from collect_fallback2 import (CST, budget_gate, decide, ignition_plan,
                               next_slot, parse_srcs, reconcile, slot_key)

YML = pathlib.Path.home() / "workspace/repos/second-brain/.github/workflows/aladdin-daily.yml"


class TestFallback2(unittest.TestCase):
    def test_parse_real_yml_25(self):
        srcs = parse_srcs(YML.read_text())
        self.assertEqual(len(srcs), 25)
        self.assertIn("coingecko", srcs)
        self.assertNotIn("ust", srcs)

    def test_parse_missing_refuses(self):
        with self.assertRaises(ValueError):
            parse_srcs("name: x\n")

    def test_reconcile_unknown_is_pending(self):
        r = reconcile(["a", "b"], None)
        self.assertEqual(r["verdict"], "待补")

    def test_reconcile_extra_named(self):
        r = reconcile(["a", "b"], ["a", "b", "ust", "imf"])
        self.assertEqual(r["verdict"], "不过")
        self.assertEqual(r["extra"], ["imf", "ust"])

    def test_reconcile_flat_passes(self):
        self.assertEqual(reconcile(["a"], ["a"])["verdict"], "过")

    def test_slot_key_boundaries(self):
        self.assertEqual(slot_key(datetime(2026, 12, 20, 12, 3, tzinfo=CST)), "2026-12-20-08")
        self.assertEqual(slot_key(datetime(2026, 12, 20, 20, 0, tzinfo=CST)), "2026-12-20-20")
        self.assertEqual(slot_key(datetime(2026, 12, 20, 3, 0, tzinfo=CST)), "2026-12-19-20")

    def test_next_slot(self):
        self.assertEqual(next_slot(datetime(2026, 12, 20, 12, 3, tzinfo=CST)).hour, 20)
        self.assertEqual(next_slot(datetime(2026, 12, 20, 21, 0, tzinfo=CST)).day, 21)

    def test_decide_tree(self):
        self.assertEqual(decide(None, None, False)["path"], "待补")
        self.assertEqual(decide(True, None, False)["path"], "正路")
        self.assertEqual(decide(False, None, False)["path"], "待补")
        self.assertEqual(decide(False, True, True)["path"], "备路-scheduled")
        self.assertEqual(decide(False, True, False)["path"], "手工保档")
        self.assertEqual(decide(False, False, False)["path"], "手工保档")

    def test_budget_gate(self):
        self.assertEqual(budget_gate(None, 0)["verdict"], "待补")
        self.assertEqual(budget_gate(524_464, 2_275)["verdict"], "过")
        self.assertEqual(budget_gate(0, 90_000)["verdict"], "不过")
        self.assertEqual(budget_gate(3_500_000, 0)["verdict"], "待补")

    def test_ignition_plan_antidouble_and_no_secret(self):
        p = ignition_plan(["fred", "sec"], "2026-12-20-20", {"2026-12-20-20:fred"})
        self.assertEqual(p["skipped"], ["fred"])
        self.assertEqual(len(p["plan"]), 1)
        self.assertIn("$ALADDIN_TOKEN", p["plan"][0]["cmd"])
        self.assertEqual(p["plan"][0]["marker"], "fallback-manual")
        self.assertEqual(len(p["plan_hash"]), 64)


if __name__ == "__main__":
    unittest.main(verbosity=1)
