import unittest

from wire_close8 import WireClose8


class WireClose8Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose8()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin")):
            self.w.register_token(tok, actor, role)

    def h(self, tok, organ, action, payload=None, idem=None,
          confirm=None):
        env = {"token": tok, "organ": organ, "action": action,
               "payload": payload or {}, "idempotency_key": idem}
        if confirm:
            env["confirm_token"] = confirm
        return self.w.handle(env)

    def test_health_inventory_shared_ledger(self):
        h = self.w.health()
        self.assertTrue(h["security_oversight_wired"])
        self.assertTrue(h["pricing12_wired"])
        self.assertTrue(h["eco_assurance_wired"])
        self.assertTrue(h["security_guard_wired"])  # 收口七不破
        self.assertEqual(h["gen_close8_layers"],
                         ["security7", "pricing12", "eco-service5"])
        inv = self.h("tok-user", "security", "closeout8_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_oversight.guard,
                      self.w.security_guard)
        self.assertIs(self.w.security_oversight.core,
                      self.w.security)
        self.assertIs(self.w.survival_review.a,
                      self.w.survival_assurance)
        self.assertIs(self.w.survival_review.ops,
                      self.w.survival_ops)
        self.assertIs(self.w.eco_assurance.closeout,
                      self.w.eco_closeout)
        self.assertIs(self.w.eco_assurance.bridge,
                      self.w.eco_closeout.bridge)

    def test_patrol_handover_double_sign(self):
        pack0 = self.h("tok-user", "security",
                       "oversight_patrol_pack")
        self.assertEqual(pack0["result"]["verdict"], "待补")
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": []})
        self.assertTrue(rec["ok"], rec)
        pack = self.h("tok-user", "security",
                      "oversight_patrol_pack")
        self.assertEqual(pack["result"]["verdict"], "过")
        same = self.h("tok-admin", "security",
                      "oversight_sign_patrol_handover",
                      {"pack_hash": pack["result"]["hash"],
                       "receiver": "boss"})
        self.assertFalse(same["ok"])  # 交接须两位不同真人
        bad = self.h("tok-admin", "security",
                     "oversight_sign_patrol_handover",
                     {"pack_hash": "0" * 64, "receiver": "carol"})
        self.assertFalse(bad["ok"])  # 哈希不符篡改拒签
        ok = self.h("tok-admin", "security",
                    "oversight_sign_patrol_handover",
                    {"pack_hash": pack["result"]["hash"],
                     "receiver": "carol", "giver": "mallory"})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["handover"]["giver"], "boss")
        self.assertFalse(ok["result"]["handover"]["auto_claim"])
        user_sign = self.h("tok-user", "security",
                           "oversight_sign_patrol_handover",
                           {"pack_hash": pack["result"]["hash"],
                            "receiver": "carol"})
        self.assertFalse(user_sign["ok"])  # 仅 admin/platform

    def test_wiring_recheck_bus_state_self_read(self):
        # 无接线验收登记不可复核
        none = self.h("tok-third", "security",
                      "oversight_record_wiring_recheck",
                      {"evidence_hash": "e" * 16,
                       "bus_state": "on"})
        self.assertFalse(none["ok"])
        cad = self.h("tok-user", "security",
                     "oversight_wiring_cadence", {})
        self.assertEqual(cad["result"]["verdict"], "待补")
        rep = self.h("tok-user", "security", "oversight_report",
                     {"interval_days": 30})
        self.assertTrue(rep["result"]["hash"])

    def test_pricing12_completion_review(self):
        reg = self.h("tok-admin", "pricing",
                     "p11_register_completion",
                     {"month": "2026-12", "task": "dual_sign",
                      "today": "2027-01-08",
                      "evidence_hash": "e" * 16})
        self.assertTrue(reg["ok"], reg)
        self.assertTrue(reg["result"]["late"])
        st = self.h("tok-user", "pricing",
                    "p12_completion_review_status",
                    {"month": "2026-12"})
        self.assertEqual(st["result"]["verdict"], "不过")
        same = self.h("tok-admin", "pricing",
                      "p12_review_completion",
                      {"month": "2026-12", "task": "dual_sign",
                       "evidence_hash": "e" * 16,
                       "reviewer": "mallory"})
        self.assertFalse(same["ok"])  # 复核须异于登记人
        ok = self.h("tok-plat", "pricing", "p12_review_completion",
                    {"month": "2026-12", "task": "dual_sign",
                     "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewed_by"], "platform")
        self.assertFalse(ok["result"]["record_changed"])
        st2 = self.h("tok-user", "pricing",
                     "p12_completion_review_status",
                     {"month": "2026-12"})
        self.assertEqual(st2["result"]["verdict"], "过")

    def test_pricing12_extension_governance(self):
        item = self.h("tok-admin", "pricing", "p11_add_action_item",
                      {"action_owner": "alice",
                       "due": "2026-12-25",
                       "title_hash": "t" * 16})
        self.assertTrue(item["ok"], item)
        aid = item["result"]["aid"]
        prop = self.h("tok-admin", "pricing",
                      "p12_propose_extension",
                      {"aid": aid, "new_due": "2027-01-05",
                       "reason_hash": "r" * 16,
                       "today": "2026-12-27"})
        self.assertTrue(prop["ok"], prop)
        self.assertTrue(prop["result"]["was_overdue"])
        eid = prop["result"]["eid"]
        self_approve = self.h("tok-admin", "pricing",
                              "p12_approve_extension",
                              {"eid": eid})
        self.assertFalse(self_approve["ok"])  # 异于提案人
        ok = self.h("tok-plat", "pricing", "p12_approve_extension",
                    {"eid": eid})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["status"], "approved")
        self.assertTrue(
            self.w.survival_assurance.action_items[aid]
            ["was_overdue"])  # 留痕不洗白

    def test_pricing12_packs_pending_honest(self):
        pack = self.h("tok-user", "pricing", "p12_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        disp = self.h("tok-user", "pricing", "p12_dispute_status")
        self.assertEqual(disp["result"]["verdict"], "过")
        annual = self.h("tok-user", "pricing",
                        "p12_annual_review_status",
                        {"today": "2026-12-20"})
        self.assertEqual(annual["result"]["verdict"], "待补")
        self.assertFalse(annual["result"]["cron_mounted"])

    def test_eco5_scan_completion_late_not_washed(self):
        rec = self.h("tok-admin", "eco_service",
                     "eco5_record_scan_completion",
                     {"evidence_hash": "e" * 16,
                      "interval_seconds": 3600,
                      "last_scan_ts": 1000, "scanned_ts": 8200,
                      "actor": "mallory"})
        self.assertTrue(rec["ok"], rec)
        self.assertEqual(rec["result"]["actor"], "boss")
        self.assertTrue(rec["result"]["late"])
        self.assertEqual(rec["result"]["late_seconds"], 3600)
        self.assertFalse(rec["result"]["cron_mounted"])
        user_rec = self.h("tok-user", "eco_service",
                          "eco5_record_scan_completion",
                          {"evidence_hash": "e" * 16})
        self.assertFalse(user_rec["ok"])  # 仅 admin/platform

    def test_eco5_publish_receipt_blocked_refused(self):
        # 未 published 月报回执拒登记, 不冒充已发布
        bad = self.h("tok-admin", "eco_service",
                     "eco5_record_publish_receipt",
                     {"month": "2026-12",
                      "receipt_hash": "r" * 16})
        self.assertFalse(bad["ok"])
        rhythm = self.h("tok-user", "eco_service",
                        "eco5_handover_rhythm", {})
        self.assertEqual(rhythm["result"]["verdict"], "待补")
        self.assertFalse(rhythm["result"]["auto_schedule"])
        pack = self.h("tok-user", "eco_service",
                      "eco5_assurance_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])

    def test_eco5_amount_followup_not_opened(self):
        # 无金额复核登记不可挂跟踪
        bad = self.h("tok-admin", "eco_service",
                     "eco5_add_amount_followup",
                     {"decision_id": "d-none",
                      "title_hash": "t" * 16})
        self.assertFalse(bad["ok"])
        overdue = self.h("tok-user", "eco_service",
                         "eco5_overdue_review_actions", {})
        self.assertEqual(overdue["result"]["overdue"], [])

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        # pricing/eco 无生效政策 fail-closed, security 豁免可达
        denied_p = self.h("tok-user", "pricing", "p12_dispute_status")
        self.assertFalse(denied_p["ok"], denied_p)
        denied_e = self.h("tok-user", "eco_service",
                          "eco5_handover_rhythm", {})
        self.assertFalse(denied_e["ok"], denied_e)
        ok = self.h("tok-user", "security", "oversight_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)
        inv = self.h("tok-user", "security", "closeout8_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "oversight_checkpoint"),
                ("pricing", "p12_checkpoint"),
                ("eco_service", "eco5_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "oversight_audit_drain"),
                ("pricing", "p12_audit_drain"),
                ("eco_service", "eco5_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p12_verify"),
                              ("eco_service", "eco5_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco5_record_scan_completion",
                     {"evidence_hash": "e" * 16,
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"], bad)


if __name__ == "__main__":
    unittest.main()
