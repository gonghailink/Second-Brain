import copy
import unittest

from pricing6 import SurvivalGov


class TestPricing6(unittest.TestCase):
    def setUp(self):
        self.g = SurvivalGov()

    def test_archive_versions_keep_old(self):
        p1 = self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        p2 = self.g.close_and_archive("2026-12", {"member": 12}, "2026-12-21")
        self.assertEqual((p1["version"], p2["version"]), (1, 2))
        self.assertEqual(len(self.g.archive["2026-12"]), 2)
        self.assertEqual(self.g.latest("2026-12")["paying"], 12)

    def test_bad_month_rejected(self):
        with self.assertRaises(ValueError):
            self.g.close_and_archive("202612", {"member": 1}, "2026-12-20")

    def test_trend_pending_single_month(self):
        self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        self.assertEqual(self.g.trend()["verdict"], "待补")

    def test_trend_delta_and_pending_not_zero(self):
        self.g.close_and_archive("2026-11", {"member": 5}, "2026-11-20")
        self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        t = self.g.trend()
        self.assertEqual(t["verdict"], "过")
        row = t["rows"][0]
        self.assertEqual(row["paying_delta"], 6)
        self.assertIsNone(row["runway_delta"])  # 待补不填零
        self.assertEqual(row["team"], ["待补", "待补"])

    def test_alerts_open_dedupe(self):
        p = self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        first = self.g.raise_alerts(p)
        self.assertTrue(first)
        self.assertEqual(self.g.raise_alerts(p), [])  # 未结案去重

    def test_alert_claim_close_human_only(self):
        p = self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        cid = self.g.raise_alerts(p)[0]
        with self.assertRaises(ValueError):
            self.g.claim_alert(cid, "bot", actor_kind="ai")
        self.g.claim_alert(cid, "alice")
        with self.assertRaises(ValueError):
            self.g.close_alert(cid, "bob", "evhash")       # 非认领人
        with self.assertRaises(ValueError):
            self.g.close_alert(cid, "alice", "")           # 无证据
        with self.assertRaises(ValueError):
            self.g.close_alert(cid, "alice", "ev", actor_kind="ai")
        self.g.close_alert(cid, "alice", "evhash")
        self.assertNotIn(cid, [c["case_id"] for c in self.g.open_alerts()])

    def test_price_proposal_governance(self):
        with self.assertRaises(ValueError):
            self.g.propose_price("member", 39, "rh", "bot", by_kind="ai")
        with self.assertRaises(ValueError):
            self.g.propose_price("member", 39, "", "alice")
        p = self.g.propose_price("member", 39, "rh", "alice")
        self.assertTrue(p["grandfather"])
        with self.assertRaises(ValueError):
            self.g.approve_price(p["pid"], "alice")        # 自批拒
        with self.assertRaises(ValueError):
            self.g.approve_price(p["pid"], "bob", actor_kind="ai")
        out = self.g.approve_price(p["pid"], "bob")
        self.assertEqual(out["registered_version"], 2)
        self.assertEqual(self.g.price_version, 2)

    def test_checkpoint_restore_and_tamper(self):
        self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        snap = self.g.checkpoint()
        g2 = SurvivalGov()
        self.assertTrue(g2.restore(copy.deepcopy(snap)))
        self.assertEqual(g2.latest("2026-12")["paying"], 11)
        bad = copy.deepcopy(snap)
        bad["body"]["price_version"] = 99
        with self.assertRaises(ValueError):
            g2.restore(bad)

    def test_audit_drain_idempotent(self):
        self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        d1 = self.g.audit_drain(0)
        self.assertTrue(d1["rows"])
        self.assertEqual(d1["rows"][0]["event_id"], "pricing6:1")
        self.assertEqual(self.g.audit_drain(d1["cursor"])["rows"], [])
        self.assertTrue(self.g.verify_audit())

    def test_empty_ledger_honest_pending(self):
        p = self.g.close_and_archive("2026-12", {"member": 11}, "2026-12-20")
        self.assertEqual(p["operating"], "过")
        self.assertEqual(p["team"], "待补")
        self.assertIsNone(p["compute_quote"])
        self.assertFalse(p["ai_final_money"])


if __name__ == "__main__":
    unittest.main()
