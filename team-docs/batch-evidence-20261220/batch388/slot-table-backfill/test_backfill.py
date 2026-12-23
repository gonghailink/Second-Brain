import copy
import os
import unittest

import backfill as bf
import slot_table as st

BASE = os.path.dirname(os.path.abspath(__file__))
SEED = os.path.join(BASE, "..", "..", "batch381", "slot-table-reserve", "slot-table.json")


def card(cid="eco-service166", **kw):
    c = {"card_id": cid, "layer": "hot", "line": "eco-service", "task": "下一代",
         "output_path": "batch228/eco-service166/", "acceptance": "测试12/12",
         "estimate_tier": "M", "reserved": False, "next_pointer": "eco-service167"}
    c.update(kw)
    return c


def full_table(at="2026-12-20T17:52:00+08:00"):
    t = st.new_table()
    for i, slot in enumerate(st.WORK_SLOTS):
        bf.backfill_assign(t, slot, card(cid="line%d" % i,
                                         output_path="batchX/line%d/" % i), at=at)
    return t


class BackfillTest(unittest.TestCase):
    def test_seed_table_audit_fails_with_real_gaps(self):
        table = st.load_json(SEED)
        audit = bf.audit_table(table)
        self.assertEqual(audit["verdict"], "不过")
        self.assertEqual(audit["occupancy"], "6/7")
        kinds = [g["kind"] for g in audit["gaps"]]
        # S1-S6 各缺 started_at/output_path/last_artifact_at + 无 assign 事件，S7 空槽无时钟
        self.assertEqual(kinds.count("running_missing"), 18)
        self.assertEqual(kinds.count("running_without_assign_event"), 6)
        self.assertEqual(kinds.count("empty_without_emptied_at"), 1)
        self.assertEqual(audit["gap_count"], 25)

    def test_placeholder_detection(self):
        for v in (None, "", "见各线交付回报（主会话回填）", "{batch}/eco{gen}/", "待补"):
            self.assertTrue(bf.is_placeholder(v), v)
        self.assertFalse(bf.is_placeholder("batch228/eco-service166/"))

    def test_assign_placeholder_path_rejected(self):
        t = st.new_table()
        with self.assertRaises(ValueError):
            bf.backfill_assign(t, "S1", card(output_path="{batch}/eco-service166/"))

    def test_backfill_running_fills_seed_slot(self):
        table = st.load_json(SEED)
        slot = bf.backfill_running(table, "S1", "2026-12-20T17:45:00+08:00",
                                   "batch227/eco-service165/",
                                   at="2026-12-20T17:53:00+08:00")
        self.assertEqual(slot["started_at"], "2026-12-20T17:45:00+08:00")
        self.assertTrue(any(e["kind"] == "backfill_assign" for e in table["events"]))
        audit = bf.audit_table(table)
        self.assertFalse([g for g in audit["gaps"] if g.get("slot") == "S1"])

    def test_backfill_refuses_overwrite_real_value(self):
        table = st.load_json(SEED)
        bf.backfill_running(table, "S1", "2026-12-20T17:45:00+08:00",
                            "batch227/eco-service165/", at="2026-12-20T17:53:00+08:00")
        with self.assertRaises(ValueError):
            bf.backfill_running(table, "S1", "2026-12-20T17:50:00+08:00",
                                "batch227/eco-service165/",
                                at="2026-12-20T17:54:00+08:00")

    def test_complete_and_refill_same_round_zero_delay(self):
        t = full_table()
        ev = bf.complete_and_refill(
            t, "S1", "batchX/line0/", 51234, "12/12", "过",
            next_card=card(cid="line0-next", output_path="batchY/line0-next/"),
            at="2026-12-20T17:55:00+08:00")
        self.assertEqual(ev["refill_delay_seconds"], 0)
        self.assertEqual(st.running_count(t), 7)
        self.assertEqual(st.refill_decision(t), ("silent", []))
        self.assertEqual(bf.audit_table(t, at="2026-12-20T17:55:30+08:00")["verdict"], "过")

    def test_complete_without_refill_needs_reason_and_clock_runs(self):
        t = full_table()
        with self.assertRaises(ValueError):
            bf.complete_and_refill(t, "S1", "batchX/line0/", 1, "12/12", "过",
                                   at="2026-12-20T17:55:00+08:00")
        bf.complete_and_refill(t, "S1", "batchX/line0/", 1, "12/12", "过",
                               pending_reason="储备水位<5补卡线在制",
                               at="2026-12-20T17:55:00+08:00")
        self.assertEqual(st.stuck_slots(t, at="2026-12-20T17:56:30+08:00"), [])
        stuck = st.stuck_slots(t, at="2026-12-20T17:58:00+08:00")
        self.assertEqual(stuck, [{"slot": "S1", "empty_seconds": 180}])

    def test_complete_placeholder_artifact_rejected(self):
        t = full_table()
        with self.assertRaises(ValueError):
            bf.complete_and_refill(t, "S1", "待补", 0, "12/12", "过",
                                   next_card=card(cid="n1"))

    def test_refill_delays_violation_detected(self):
        t = full_table()
        st.complete(t, "S2", "batchX/line1/", 100, "12/12", "过",
                    at="2026-12-20T17:55:00+08:00")
        bf.backfill_assign(t, "S2", card(cid="late-next", output_path="batchY/late/"),
                           at="2026-12-20T18:00:00+08:00")
        r = bf.refill_delays(t)
        self.assertEqual(r["max_delay_seconds"], 300)
        self.assertEqual(len(r["violations"]), 1)
        self.assertEqual(r["still_empty"], [])

    def test_reconcile_unbackfilled_delivery(self):
        t = full_table()
        bf.complete_and_refill(t, "S1", "batchX/line0/", 10, "12/12", "过",
                               next_card=card(cid="n1", output_path="batchY/n1/"),
                               at="2026-12-20T17:55:00+08:00")
        ok = bf.reconcile_deliveries(t, [{"generation_id": "line0"}])
        self.assertEqual(ok["verdict"], "过")
        bad = bf.reconcile_deliveries(
            t, [{"generation_id": "line0"}, {"generation_id": "pricing236"}])
        self.assertEqual(bad["verdict"], "不过")
        self.assertEqual(bad["unbackfilled"], ["pricing236"])

    def test_stale_table_flagged(self):
        t = full_table(at="2026-12-20T17:52:00+08:00")
        audit = bf.audit_table(t, at="2026-12-20T17:56:00+08:00")
        self.assertEqual(audit["verdict"], "不过")
        self.assertTrue(any(g["kind"] == "table_stale" for g in audit["gaps"]))

    def test_save_gate_refuses_seed_accepts_full(self):
        seed = st.load_json(SEED)
        path = os.path.join(BASE, "_gate.json")
        try:
            with self.assertRaises(ValueError):
                bf.save_backfilled(path, seed)
            self.assertFalse(os.path.exists(path))
            t = full_table()
            audit = bf.save_backfilled(path, t, at="2026-12-20T17:52:30+08:00")
            self.assertEqual(audit["verdict"], "过")
            self.assertEqual(st.load_json(path)["mode"], "7-work+1-dedicated")
            self.assertFalse([f for f in os.listdir(BASE) if f.endswith(".tmp")])
        finally:
            if os.path.exists(path):
                os.unlink(path)

    def test_audit_report_landed_matches_seed(self):
        report = st.load_json(os.path.join(BASE, "audit-report.json"))
        self.assertEqual(report["audit"]["verdict"], "不过")
        self.assertEqual(report["audit"]["gap_count"], 25)
        self.assertEqual(report["audit"]["occupancy"], "6/7")


if __name__ == "__main__":
    unittest.main(verbosity=2)
