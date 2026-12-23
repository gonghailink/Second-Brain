"""batch400 槽位表正本切换闸测试。"""
import copy
import os
import sys
import unittest

_HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, _HERE)
for _rel in (("batch381", "slot-table-reserve"),
             ("batch385", "slot-table-wire"),
             ("batch388", "slot-table-backfill")):
    sys.path.insert(0, os.path.join(_HERE, "..", "..", *_rel))
import slot_table as st  # noqa: E402
import switch_gate as sg  # noqa: E402

AT = "2026-12-20T17:56:00+08:00"


def card(cid):
    return {"card_id": cid, "line": "line-" + cid, "task": "task " + cid,
            "output_path": "batch400/out/%s/" % cid,
            "acceptance": "tests pass", "estimate_tier": "S",
            "reserved": False, "next_pointer": "next-" + cid, "layer": "hot"}


def good_table(running=7):
    table = st.new_table()
    for i in range(running):
        st.assign(table, "S%d" % (i + 1), card("gen%d" % (i + 1)), at=AT)
    table["updated_at"] = AT
    return table


def good_queue(n=6):
    return {"cards": [card("reserve%d" % i) for i in range(n)]}


def slot_result(running=7, **over):
    result = {"action": "silent" if running >= 7 else "refill",
              "running": running, "inputs_unchanged": True,
              "dispatch": False, "construct": False, "writes": False,
              "elapsed_ms": 1.0}
    result.update(over)
    return result


def shadow(n=3, running=7):
    return [sg.shadow_compare(running, slot_result(running)) for _ in range(n)]


class SwitchGateTest(unittest.TestCase):
    def test_good_table_three_rounds_passes(self):
        r = sg.evaluate_switch(good_table(), good_queue(), shadow(), at=AT)
        self.assertEqual(r["verdict"], "过")
        self.assertTrue(r["switch_allowed"])
        self.assertEqual(r["canonical_after"], "slot-table")

    def test_seed_table_blocked(self):
        table = st.load_json(sg.rwc.DEFAULT_TABLE)
        queue = st.load_json(sg.rwc.DEFAULT_QUEUE)
        r = sg.evaluate_switch(table, queue, shadow(running=6))
        self.assertEqual(r["verdict"], "不过")
        self.assertFalse(r["switch_allowed"])
        self.assertEqual(r["canonical_after"], "dual-signal")
        self.assertTrue(any(b["gate"] == "audit" for b in r["blockers"]))
        self.assertGreater(r["audit"]["gap_count"], 0)

    def test_shadow_short_is_pending_not_pass(self):
        r = sg.evaluate_switch(good_table(), good_queue(), shadow(2), at=AT)
        self.assertEqual(r["verdict"], "待补")
        self.assertFalse(r["switch_allowed"])

    def test_shadow_disagreement_blocks(self):
        rounds = shadow(2) + [sg.shadow_compare(5, slot_result(7))]
        r = sg.evaluate_switch(good_table(), good_queue(), rounds, at=AT)
        self.assertEqual(r["verdict"], "不过")
        self.assertTrue(any(b["gate"] == "shadow" for b in r["blockers"]))

    def test_old_bad_round_ages_out(self):
        rounds = [sg.shadow_compare(5, slot_result(7))] + shadow(3)
        r = sg.evaluate_switch(good_table(), good_queue(), rounds, at=AT)
        self.assertEqual(r["verdict"], "过")

    def test_reserve_below_floor_blocks(self):
        r = sg.evaluate_switch(good_table(), good_queue(3), shadow(), at=AT)
        self.assertEqual(r["verdict"], "不过")
        self.assertTrue(any(b["gate"] == "reserve" for b in r["blockers"]))

    def test_stale_table_blocks(self):
        r = sg.evaluate_switch(good_table(), good_queue(), shadow(),
                               at="2026-12-20T18:10:00+08:00")
        self.assertEqual(r["verdict"], "不过")
        self.assertTrue(any(b["gate"] == "audit" for b in r["blockers"]))

    def test_partial_occupancy_can_switch(self):
        table = good_table(6)
        for s in table["slots"]:
            if s["state"] == "empty":
                s["emptied_at"] = AT
        r = sg.evaluate_switch(table, good_queue(), shadow(3, running=6), at=AT)
        self.assertEqual(r["verdict"], "过")

    def test_checker_writes_disagree(self):
        rec = sg.shadow_compare(7, slot_result(7, writes=True))
        self.assertFalse(rec["agree"])

    def test_checker_slow_disagree(self):
        rec = sg.shadow_compare(7, slot_result(7, elapsed_ms=45000))
        self.assertFalse(rec["agree"])

    def test_duplicate_generation_fail_closed(self):
        table = good_table()
        table["slots"][1]["generation_id"] = table["slots"][0]["generation_id"]
        with self.assertRaises(ValueError):
            sg.evaluate_switch(table, good_queue(), shadow(), at=AT)

    def test_plan_has_rollback(self):
        plan = sg.switch_plan()
        self.assertTrue(plan["steps"])
        self.assertTrue(plan["rollback_triggers"])
        self.assertIn("双信号", plan["rollback"])

    def test_real_checker_round(self):
        result = sg.rwc.check()
        self.assertTrue(result["inputs_unchanged"])
        self.assertFalse(result["dispatch"])
        self.assertLess(result["elapsed_ms"], sg.ROUND_BUDGET_MS)
        rec = sg.shadow_compare(result["running"], result)
        self.assertTrue(rec["agree"])


if __name__ == "__main__":
    unittest.main()
