import copy
import unittest

from pricing9 import SurvivalCloseout


class TestPricing9(unittest.TestCase):
    def setUp(self):
        self.c = SurvivalCloseout()
        self.pack = self.c.ops.gov.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        self.c.ops.gov.raise_alerts(self.pack)
        for p in ("alice", "bob", "carol", "dave"):
            self.c.ops.register_duty(p)

    def test_handover_pack_honest(self):
        self.c.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        self.c.g.sync_chase("2026-12-20")
        h = self.c.handover_pack("2026-12-20", "2026-12-20T09:00:00")
        self.assertEqual(h["on_duty"], ["alice"])
        self.assertGreater(h["chase_open"], 0)
        self.assertFalse(h["auto_scheduled"])
        self.assertTrue(h["pack_hash"])

    def test_swap_request_guards(self):
        self.c.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        with self.assertRaises(ValueError):
            self.c.request_swap("alice", "mallory", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")
        with self.assertRaises(ValueError):
            self.c.request_swap("alice", "alice", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")
        with self.assertRaises(ValueError):
            self.c.request_swap("bob", "carol", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")  # 原班不存在
        with self.assertRaises(ValueError):
            self.c.request_swap("alice", "bob", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "", actor_kind="ai")
        s = self.c.request_swap("alice", "bob", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")
        self.assertEqual(self.c.g.on_duty("2026-12-20T09:00:00"), ["alice"])  # 批准前不变
        self.assertEqual(s["status"], "pending")

    def test_swap_approve_third_human(self):
        self.c.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        s = self.c.request_swap("alice", "bob", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")
        with self.assertRaises(ValueError):
            self.c.approve_swap(s["sid"], "alice")
        with self.assertRaises(ValueError):
            self.c.approve_swap(s["sid"], "bob")
        with self.assertRaises(ValueError):
            self.c.approve_swap(s["sid"], "carol", actor_kind="ai")
        out = self.c.approve_swap(s["sid"], "carol")
        self.assertEqual(out["status"], "approved")
        self.assertEqual(self.c.g.on_duty("2026-12-20T09:00:00"), ["bob"])

    def test_swap_approve_overlap_keeps_original(self):
        self.c.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        self.c.g.add_shift("bob", "2026-12-20T12:00:00", "2026-12-20T20:00:00")
        s = self.c.request_swap("alice", "bob", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")
        with self.assertRaises(ValueError):  # 替班与 bob 自有班重叠
            self.c.approve_swap(s["sid"], "carol")
        self.assertIn("alice", self.c.g.on_duty("2026-12-20T09:00:00"))  # 原班不动

    def test_chase_sla_warn_breach_dedupe(self):
        self.assertEqual(self.c.sync_chase_sla("2026-12-20"), [])  # 首见未到预警
        warn = self.c.sync_chase_sla("2026-12-23")
        self.assertTrue(warn)
        self.assertTrue(all(self.c.notices[n]["level"] == "warn" for n in warn))
        self.assertEqual(self.c.sync_chase_sla("2026-12-23"), [])  # 同档去重
        breach = self.c.sync_chase_sla("2026-12-27")
        self.assertTrue(breach)
        self.assertTrue(all(self.c.notices[n]["level"] == "breach" for n in breach))

    def test_notice_ack_and_retry_cap(self):
        self.c.sync_chase_sla("2026-12-20")
        nid = self.c.sync_chase_sla("2026-12-23")[0]
        with self.assertRaises(ValueError):
            self.c.ack_notice(nid, "bot", actor_kind="ai")
        self.c.fail_notice(nid)
        self.c.fail_notice(nid)
        out = self.c.fail_notice(nid)
        self.assertEqual(out["status"], "escalated")  # 封顶升级
        acked = self.c.ack_notice(nid, "alice")
        self.assertEqual(acked["status"], "acked")
        with self.assertRaises(ValueError):
            self.c.fail_notice(nid)

    def test_close_readiness_three_gates(self):
        r = self.c.close_readiness("2026-12", "2026-12-20")
        self.assertEqual(r["verdict"], "待补")
        self.assertTrue(r["gates"]["archived"])
        self.assertFalse(r["gates"]["dual_signed"])
        self.assertFalse(r["gates"]["inputs_fresh"])
        self.assertIn("input:S", r["freshness_pending"])
        r2 = self.c.close_readiness("2026-11", "2026-12-20")
        self.assertFalse(r2["gates"]["archived"])

    def _approved_rollback(self):
        p = self.c.ops.gov.propose_price("member", 39, "rh", "alice")
        self.c.ops.gov.approve_price(p["pid"], "bob")
        e = self.c.ops.plan_price_effect(p["pid"], "2027-02", "cohort", "bob")
        self.c.ops.execute_price_effect(e["eid"], "carol", "ev", "2027-02-01")
        r = self.c.g.review_effect(e["eid"], "dave", "ev", "rollback")
        return r["rollback_id"]

    def test_rollback_receipt_guards(self):
        rid = self._approved_rollback()
        with self.assertRaises(ValueError):  # 未批准
            self.c.register_rollback_receipt(rid, "erin", "rcpt")
        self.c.g.approve_rollback(rid, "erin")
        with self.assertRaises(ValueError):  # 申请/复核人 dave
            self.c.register_rollback_receipt(rid, "dave", "rcpt")
        with self.assertRaises(ValueError):  # 批准人 erin
            self.c.register_rollback_receipt(rid, "erin", "rcpt")
        with self.assertRaises(ValueError):
            self.c.register_rollback_receipt(rid, "frank", "rcpt", actor_kind="ai")
        out = self.c.register_rollback_receipt(rid, "frank", "rcpt")
        self.assertFalse(out["running_price_changed_by_prototype"])
        with self.assertRaises(ValueError):  # 重复登记
            self.c.register_rollback_receipt(rid, "grace", "rcpt2")

    def test_annual_sign_requires_complete_and_dual(self):
        with self.assertRaises(ValueError):
            self.c.sign_annual(2026, "alice")  # 年报未齐
        for m in range(1, 12):
            self.c.ops.gov.close_and_archive(f"2026-{m:02d}", {"member": 11},
                                             f"2026-{m:02d}-20")
        with self.assertRaises(ValueError):
            self.c.sign_annual(2026, "bot", actor_kind="ai")
        r = self.c.sign_annual(2026, "alice")
        self.assertEqual(r["status"], "pending")
        with self.assertRaises(ValueError):
            self.c.sign_annual(2026, "alice")
        r = self.c.sign_annual(2026, "bob")
        self.assertEqual(r["status"], "signed")

    def test_capacity_budget_pending_and_verdicts(self):
        self.assertEqual(self.c.capacity_budget()["verdict"], "待补")
        self.assertEqual(self.c.capacity_budget({"alerts_per_day": 1})["verdict"], "待补")
        ok = self.c.capacity_budget({"alerts_per_day": 10, "notices_per_day": 10,
                                     "chase_per_day": 5, "reads_per_case": 100,
                                     "writes_per_case": 10})
        self.assertEqual(ok["verdict"], "过")
        self.assertEqual(ok["writes_per_day"], 250)
        over = self.c.capacity_budget({"alerts_per_day": 100000, "notices_per_day": 0,
                                       "chase_per_day": 0, "reads_per_case": 100,
                                       "writes_per_case": 10})
        self.assertEqual(over["verdict"], "不过")

    def test_transparency_pack_honest(self):
        self.c.g.sync_chase("2026-12-20")
        t = self.c.transparency_pack("2026-12", "2026-12-20")
        self.assertTrue(t["archived"])
        self.assertEqual(t["operating"], "过")
        self.assertEqual(t["team"], "待补")
        self.assertTrue(t["amounts_are_suggestions"])
        self.assertFalse(t["ai_final_money"])
        self.assertTrue(t["pack_hash"])
        t2 = self.c.transparency_pack("2026-11", "2026-12-20")
        self.assertFalse(t2["archived"])
        self.assertIsNone(t2["operating"])

    def test_checkpoint_restore_tamper_and_audit(self):
        self.c.g.add_shift("alice", "2026-12-20T08:00:00", "2026-12-20T16:00:00")
        s = self.c.request_swap("alice", "bob", "2026-12-20T08:00:00",
                                "2026-12-20T16:00:00", "rh")
        self.c.sync_chase_sla("2026-12-20")
        self.c.sync_chase_sla("2026-12-23")
        snap = self.c.checkpoint()
        c2 = SurvivalCloseout()
        self.assertTrue(c2.restore(copy.deepcopy(snap)))
        self.assertEqual(c2.swaps[s["sid"]]["status"], "pending")
        self.assertEqual(c2.g.on_duty("2026-12-20T09:00:00"), ["alice"])
        self.assertTrue(c2.notices)
        bad = copy.deepcopy(snap)
        bad["body"]["swaps"] = {}
        with self.assertRaises(ValueError):
            c2.restore(bad)
        d = self.c.audit_drain(0)
        self.assertEqual(d["rows"][0]["event_id"], "pricing9:1")
        self.assertEqual(self.c.audit_drain(d["cursor"])["rows"], [])
        self.assertTrue(self.c.verify_audit())

    def test_empty_ledger_honest_pending(self):
        self.assertEqual(self.pack["operating"], "过")
        self.assertEqual(self.pack["team"], "待补")
        self.assertIsNone(self.pack["compute_quote"])


if __name__ == "__main__":
    unittest.main()
