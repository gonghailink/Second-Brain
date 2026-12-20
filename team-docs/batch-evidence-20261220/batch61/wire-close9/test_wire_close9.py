import unittest

from wire_close9 import WireClose9


class WireClose9Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose9()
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
        self.assertTrue(h["security_supervision_wired"])
        self.assertTrue(h["pricing13_wired"])
        self.assertTrue(h["eco_supervision_wired"])
        self.assertTrue(h["security_oversight_wired"])  # 收口八不破
        self.assertEqual(h["gen_close9_layers"],
                         ["security8", "pricing13", "eco-service6"])
        inv = self.h("tok-user", "security", "closeout9_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_supervision.oversight,
                      self.w.security_oversight)
        self.assertIs(self.w.security_supervision.core,
                      self.w.security)
        self.assertIs(self.w.survival_oversight.v,
                      self.w.survival_review)
        self.assertIs(self.w.survival_oversight.ops,
                      self.w.survival_ops)
        self.assertIs(self.w.eco_supervision.assurance,
                      self.w.eco_assurance)
        self.assertIs(self.w.eco_supervision.bridge,
                      self.w.eco_assurance.bridge)

    def test_handover_ack_receiver_self_only(self):
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": []})
        self.assertTrue(rec["ok"], rec)
        pack = self.h("tok-user", "security",
                      "oversight_patrol_pack")
        self.assertEqual(pack["result"]["verdict"], "过")
        sign = self.h("tok-admin", "security",
                      "oversight_sign_patrol_handover",
                      {"pack_hash": pack["result"]["hash"],
                       "receiver": "carol"})
        self.assertTrue(sign["ok"], sign)
        # 交出人冒充接手确认拒, 须接手人本人令牌
        bad = self.h("tok-admin", "security",
                     "supervision_acknowledge_handover",
                     {"pack_hash": pack["result"]["hash"],
                      "evidence_hash": "e" * 16,
                      "receiver": "carol"})
        self.assertFalse(bad["ok"])
        ok = self.h("tok-third", "security",
                    "supervision_acknowledge_handover",
                    {"pack_hash": pack["result"]["hash"],
                     "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["ack"]["receiver"], "carol")
        self.assertFalse(ok["result"]["ack"]["auto_claim"])
        cad0 = self.h("tok-user", "security",
                      "supervision_handover_ack_cadence", {})
        self.assertEqual(cad0["result"]["verdict"], "待补")
        cad = self.h("tok-user", "security",
                     "supervision_handover_ack_cadence",
                     {"interval_days": 30})
        self.assertEqual(cad["result"]["verdict"], "过")
        self.assertEqual(cad["result"]["acked"], 1)

    def test_supervision_pending_honest(self):
        # 节律待补不登记逾期处置冒充
        rec = self.h("tok-admin", "security",
                     "supervision_record_overdue_disposition",
                     {"evidence_hash": "e" * 16})
        self.assertTrue(rec["ok"], rec)
        self.assertEqual(rec["result"]["verdict"], "待补")
        # 无复核不过记录不可再验证
        bad = self.h("tok-third", "security",
                     "supervision_reverify_deviation",
                     {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"])
        # 无在办跟踪不可升级
        esc = self.h("tok-admin", "security",
                     "supervision_escalate_followup",
                     {"followup_id": "none",
                      "evidence_hash": "e" * 16,
                      "max_age_days": 7})
        self.assertFalse(esc["ok"])
        rep = self.h("tok-user", "security", "supervision_report",
                     {"interval_days": 30})
        self.assertTrue(rep["result"]["hash"])

    def test_pricing13_completion_oversight_third_person(self):
        reg = self.h("tok-admin", "pricing",
                     "p11_register_completion",
                     {"month": "2026-12", "task": "dual_sign",
                      "today": "2027-01-08",
                      "evidence_hash": "e" * 16})
        self.assertTrue(reg["ok"], reg)
        rev = self.h("tok-plat", "pricing", "p12_review_completion",
                     {"month": "2026-12", "task": "dual_sign",
                      "evidence_hash": "e" * 16})
        self.assertTrue(rev["ok"], rev)
        st = self.h("tok-user", "pricing",
                    "p13_completion_oversight_status",
                    {"month": "2026-12"})
        self.assertEqual(st["result"]["verdict"], "不过")
        # 登记人/复核人不可监督, 须第三人
        for tok in ("tok-admin", "tok-plat"):
            bad = self.h(tok, "pricing", "p13_oversee_completion",
                         {"month": "2026-12", "task": "dual_sign",
                          "evidence_hash": "e" * 16,
                          "actor": "mallory"})
            self.assertFalse(bad["ok"], tok)
        ok = self.h("tok-third", "pricing",
                    "p13_oversee_completion",
                    {"month": "2026-12", "task": "dual_sign",
                     "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["oversight_by"], "carol")
        self.assertFalse(ok["result"]["record_changed"])
        self.assertTrue(ok["result"]["late"])  # late 不洗白
        st2 = self.h("tok-user", "pricing",
                     "p13_completion_oversight_status",
                     {"month": "2026-12"})
        self.assertEqual(st2["result"]["verdict"], "过")

    def test_pricing13_packs_pending_honest(self):
        pack = self.h("tok-user", "pricing", "p13_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        # 年度周期未登记不可登记完成冒充
        bad = self.h("tok-admin", "pricing",
                     "p13_register_annual_review_done",
                     {"today": "2026-12-20",
                      "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"])
        # 复测未判不过不开跟踪
        bad2 = self.h("tok-admin", "pricing",
                      "p13_open_retest_tracking", {"pid": "none"})
        self.assertFalse(bad2["ok"])

    def test_eco6_scan_review_not_washed(self):
        rec = self.h("tok-admin", "eco_service",
                     "eco5_record_scan_completion",
                     {"evidence_hash": "e" * 16,
                      "interval_seconds": 3600,
                      "last_scan_ts": 1000, "scanned_ts": 8200})
        self.assertTrue(rec["ok"], rec)
        un = self.h("tok-user", "eco_service",
                    "eco6_unreviewed_late_scans")
        self.assertEqual(len(un["result"]["unreviewed"]), 1)
        self.assertEqual(
            un["result"]["unreviewed"][0]["late_seconds"], 3600)
        same = self.h("tok-admin", "eco_service",
                      "eco6_review_scan_completion",
                      {"index": 0, "evidence_hash": "e" * 16,
                       "reviewer": "mallory"})
        self.assertFalse(same["ok"])  # 复核须异于登记人
        ok = self.h("tok-plat", "eco_service",
                    "eco6_review_scan_completion",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewer"], "platform")
        self.assertTrue(ok["result"]["late"])  # 复核不洗白
        un2 = self.h("tok-user", "eco_service",
                     "eco6_unreviewed_late_scans")
        self.assertEqual(un2["result"]["unreviewed"], [])
        user_rev = self.h("tok-user", "eco_service",
                          "eco6_review_scan_completion",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])  # 仅 admin/platform

    def test_eco6_supervision_pack_amount_none(self):
        pack = self.h("tok-user", "eco_service",
                      "eco6_supervision_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        # 无已复核回执不可争议; 无已关闭跟踪不可金额复核
        bad = self.h("tok-admin", "eco_service",
                     "eco6_dispute_publish_receipt",
                     {"month": "2026-12", "reason_hash": "r" * 16})
        self.assertFalse(bad["ok"])
        bad2 = self.h("tok-admin", "eco_service",
                      "eco6_review_amount_followup",
                      {"decision_id": "d-none",
                       "evidence_hash": "e" * 16})
        self.assertFalse(bad2["ok"])

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied_p = self.h("tok-user", "pricing",
                          "p13_completion_oversight_status",
                          {"month": "2026-12"})
        self.assertFalse(denied_p["ok"], denied_p)
        denied_e = self.h("tok-user", "eco_service",
                          "eco6_unreviewed_late_scans")
        self.assertFalse(denied_e["ok"], denied_e)
        ok = self.h("tok-user", "security", "supervision_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)
        inv = self.h("tok-user", "security", "closeout9_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "supervision_checkpoint"),
                ("pricing", "p13_checkpoint"),
                ("eco_service", "eco6_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "supervision_audit_drain"),
                ("pricing", "p13_audit_drain"),
                ("eco_service", "eco6_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p13_verify"),
                              ("eco_service", "eco6_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco6_review_scan_completion",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"], bad)


if __name__ == "__main__":
    unittest.main()
