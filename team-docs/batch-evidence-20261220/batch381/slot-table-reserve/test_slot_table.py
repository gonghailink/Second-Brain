import copy
import json
import os
import unittest

import slot_table as st

BASE = os.path.dirname(os.path.abspath(__file__))


def card(cid="eco-service166", layer="hot", reserved=False, **kw):
    c = {
        "card_id": cid, "layer": layer, "line": "eco-service", "task": "下一代",
        "output_path": "batchX/eco-service166/", "acceptance": "测试12/12",
        "estimate_tier": "M", "reserved": reserved, "next_pointer": "eco-service167",
    }
    c.update(kw)
    return c


class SlotTableTest(unittest.TestCase):
    def test_seven_work_slots_plus_dedicated(self):
        t = st.new_table()
        self.assertEqual([s["slot"] for s in t["slots"]],
                         ["S1", "S2", "S3", "S4", "S5", "S6", "S7"])
        self.assertEqual(t["dedicated"]["slot"], "D0")
        self.assertFalse(t["dedicated"]["counts_as_development"])
        self.assertEqual(t["trial_until"], "2026-12-20T18:44:00+08:00")

    def test_refill_missing_slots_full_silent(self):
        t = st.new_table()
        action, empty = st.refill_decision(t)
        self.assertEqual(action, "refill")
        self.assertEqual(len(empty), 7)
        for i, slot in enumerate(st.WORK_SLOTS):
            st.assign(t, slot, card(cid="line%d" % i))
        self.assertEqual(st.refill_decision(t), ("silent", []))
        self.assertEqual(st.running_count(t), 7)

    def test_anti_duplicate_generation_rejected(self):
        t = st.new_table()
        st.assign(t, "S1", card(cid="eco-service166"))
        with self.assertRaises(ValueError):
            st.assign(t, "S2", card(cid="eco-service166"))

    def test_reserved_card_not_auto_dispatched(self):
        t = st.new_table()
        with self.assertRaises(ValueError):
            st.assign(t, "S1", card(reserved=True))

    def test_card_missing_field_rejected(self):
        for field in st.CARD_FIELDS:
            c = card()
            del c[field]
            with self.assertRaises(ValueError):
                st.validate_card(c)
        with self.assertRaises(ValueError):
            st.validate_card(card(estimate_tier="XL"))

    def test_complete_empties_slot_and_logs_artifact(self):
        t = st.new_table()
        st.assign(t, "S3", card(), at="2026-12-20T17:52:00+08:00")
        ev = st.complete(t, "S3", "batchX/eco-service166/", 51234, "12/12", "过",
                         at="2026-12-20T17:55:00+08:00")
        self.assertEqual(ev["artifact_bytes"], 51234)
        slot = next(s for s in t["slots"] if s["slot"] == "S3")
        self.assertEqual(slot["state"], "empty")
        self.assertEqual(st.refill_decision(t)[1].count("S3"), 1)
        with self.assertRaises(ValueError):
            st.complete(t, "S3", "x", 1, "1/1", "过")

    def test_empty_slot_stuck_after_one_cycle(self):
        t = st.new_table()
        st.assign(t, "S1", card(), at="2026-12-20T17:52:00+08:00")
        st.complete(t, "S1", "p", 1, "1/1", "过", at="2026-12-20T17:53:00+08:00")
        self.assertEqual(st.stuck_slots(t, at="2026-12-20T17:54:30+08:00"), [])
        stuck = st.stuck_slots(t, at="2026-12-20T17:56:00+08:00")
        self.assertEqual(stuck, [{"slot": "S1", "empty_seconds": 180}])

    def test_reserve_health_and_floor(self):
        q = {"cards": [card(cid="c%d" % i) for i in range(5)]}
        h = st.reserve_health(q)
        self.assertEqual((h["depth"], h["usable"], h["below_floor"]), (5, 5, False))
        q["cards"] = q["cards"][:4]
        self.assertTrue(st.reserve_health(q)["below_floor"])

    def test_pop_next_hot_first_skips_reserved(self):
        q = {"cards": [card(cid="cold1", layer="cold"),
                       card(cid="res1", reserved=True),
                       card(cid="hot1")]}
        self.assertEqual(st.pop_next_card(q)["card_id"], "hot1")
        self.assertEqual(st.pop_next_card(q)["card_id"], "cold1")
        self.assertIsNone(st.pop_next_card(q))
        self.assertEqual([c["card_id"] for c in q["cards"]], ["res1"])

    def test_health_snapshot_token_pending_not_fabricated(self):
        t = st.new_table()
        q = {"cards": [card(cid="c%d" % i) for i in range(10)]}
        snap = st.health_snapshot(t, q, at="2026-12-20T18:00:00+08:00")
        self.assertEqual(snap["token_change"], "待补")
        self.assertEqual(snap["occupancy"], "0/7")

    def test_landed_files_valid(self):
        table = st.load_json(os.path.join(BASE, "slot-table.json"))
        queue = st.load_json(os.path.join(BASE, "reserve-queue.json"))
        st.validate_table(table)
        self.assertEqual(table["mode"], "7-work+1-dedicated")
        self.assertEqual(len(queue["cards"]), 10)
        health = st.reserve_health(queue)
        self.assertGreaterEqual(health["usable"], 5)
        self.assertFalse(health["below_floor"])
        # 保留域卡在队但不可派
        reserved = [c for c in queue["cards"] if c["reserved"]]
        self.assertEqual(len(reserved), 1)
        snap = st.load_json(os.path.join(BASE, "health-snapshot.json"))
        self.assertEqual(snap["occupancy"], "6/7")
        self.assertEqual(snap["empty_slots"], ["S7"])

    def test_atomic_save_roundtrip(self):
        path = os.path.join(BASE, "_roundtrip.json")
        try:
            st.save_json(path, {"a": "槽位"})
            self.assertEqual(st.load_json(path), {"a": "槽位"})
            self.assertFalse([f for f in os.listdir(BASE) if f.endswith(".tmp")])
        finally:
            if os.path.exists(path):
                os.unlink(path)


if __name__ == "__main__":
    unittest.main(verbosity=2)
