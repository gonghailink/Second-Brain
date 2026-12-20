import copy
import hashlib
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                "..", "..", "batch381", "slot-table-reserve"))
import refill_watch_check as rw  # noqa: E402
import slot_table as st  # noqa: E402

REAL_TABLE = rw.DEFAULT_TABLE
REAL_QUEUE = rw.DEFAULT_QUEUE


def card(cid, layer="hot", reserved=False):
    return {"card_id": cid, "layer": layer, "line": "test", "task": "t",
            "output_path": "batchX/%s/" % cid, "acceptance": "tests pass",
            "estimate_tier": "S", "reserved": reserved, "next_pointer": "next"}


def full_table():
    table = st.new_table()
    for i, slot in enumerate(st.WORK_SLOTS):
        st.assign(table, slot, card("gen-%d" % i), at="2026-12-20T17:52:00+08:00")
    return table


def queue(n=6):
    return {"cards": [card("q-%d" % i) for i in range(n)]}


class SlotTableWireTest(unittest.TestCase):
    def _write(self, table, q):
        d = tempfile.mkdtemp()
        tp, qp = os.path.join(d, "t.json"), os.path.join(d, "q.json")
        st.save_json(tp, table)
        st.save_json(qp, q)
        return tp, qp

    def test_full_seven_silent(self):
        tp, qp = self._write(full_table(), queue())
        r = rw.check(tp, qp)
        self.assertEqual(r["action"], "silent")
        self.assertEqual(r["empty_slots"], [])
        self.assertEqual(r["running"], 7)

    def test_partial_empty_refill_lists_missing(self):
        table = full_table()
        st.complete(table, "S3", "batchX/a/", 100, "12/12", "过",
                    at="2026-12-20T17:53:00+08:00")
        st.complete(table, "S6", "batchX/b/", 200, "12/12", "过",
                    at="2026-12-20T17:53:00+08:00")
        tp, qp = self._write(table, queue())
        r = rw.check(tp, qp, at="2026-12-20T17:53:30+08:00")
        self.assertEqual(r["action"], "refill")
        self.assertEqual(r["empty_slots"], ["S3", "S6"])
        self.assertEqual(r["stuck_slots"], [])

    def test_empty_over_120s_stuck(self):
        table = full_table()
        st.complete(table, "S1", "batchX/a/", 1, "1/1", "过",
                    at="2026-12-20T17:50:00+08:00")
        tp, qp = self._write(table, queue())
        r = rw.check(tp, qp, at="2026-12-20T17:53:00+08:00")
        self.assertEqual([s["slot"] for s in r["stuck_slots"]], ["S1"])
        self.assertEqual(r["stuck_slots"][0]["empty_seconds"], 180)

    def test_check_only_no_write_no_dispatch(self):
        tp, qp = self._write(full_table(), queue())
        before = {p: hashlib.sha256(open(p, "rb").read()).hexdigest() for p in (tp, qp)}
        r = rw.check(tp, qp)
        after = {p: hashlib.sha256(open(p, "rb").read()).hexdigest() for p in (tp, qp)}
        self.assertEqual(before, after)
        self.assertTrue(r["inputs_unchanged"])
        self.assertFalse(r["dispatch"] or r["construct"] or r["writes"])
        self.assertFalse(r["dedicated_counted"])

    def test_reserve_below_floor_reported(self):
        tp, qp = self._write(full_table(), queue(3))
        r = rw.check(tp, qp)
        self.assertTrue(r["reserve"]["below_floor"])
        self.assertEqual(r["reserve"]["usable"], 3)

    def test_duplicate_generation_fail_closed(self):
        table = full_table()
        table["slots"][1]["generation_id"] = table["slots"][0]["generation_id"]
        tp, qp = self._write(table, queue())
        with self.assertRaises(ValueError):
            rw.check(tp, qp)
        self.assertEqual(rw.main(["x", tp, qp]), 2)

    def test_missing_file_fail_closed(self):
        self.assertEqual(rw.main(["x", "/nonexistent/t.json", REAL_QUEUE]), 2)

    def test_real_table_round(self):
        r = rw.check(REAL_TABLE, REAL_QUEUE)
        self.assertIn(r["action"], ("silent", "refill"))
        self.assertEqual(r["running"] + len(r["empty_slots"]), 7)
        self.assertTrue(r["inputs_unchanged"])
        self.assertLess(r["elapsed_ms"], 30000)


if __name__ == "__main__":
    unittest.main(verbosity=2)
