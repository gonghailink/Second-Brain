import unittest

from wire_close13 import WireClose13


class WireClose13Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose13()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin"),
                                 ("tok-fourth", "dave", "admin"),
                                 ("tok-fifth", "erin", "admin"),
                                 ("tok-sixth", "frank", "admin")):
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
        self.assertTrue(h["security12_wired"])
        self.assertTrue(h["pricing16_wired"])
        self.assertTrue(h["eco10_wired"])
        self.assertTrue(h["security11_wired"])  # 收口十二
        self.assertTrue(h["eco9_wired"])
        self.assertEqual(h["gen_close13_layers"],
                         ["security12", "pricing16",
                          "eco-service10"])
        inv = self.h("tok-user", "security", "closeout13_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_final_closure.review,
                      self.w.security_review_closure)
        self.assertIs(self.w.security_final_closure.core,
                      self.w.security)
        self.assertIs(self.w.survival_closure_oversight.x,
                      self.w.survival_oversight_closure)
        self.assertIs(self.w.eco_closure_supervision.closure_review,
                      self.w.eco_closure_review)
        self.assertIs(self.w.eco_closure_supervision.bridge,
                      self.w.eco_closure_review.bridge)

    def _handover_chain_to_sec11(self):
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": []})
        self.assertTrue(rec["ok"], rec)
        pack = self.h("tok-user", "security",
                      "oversight_patrol_pack")
        ph = pack["result"]["hash"]
        sign = self.h("tok-admin", "security",
                      "oversight_sign_patrol_handover",
                      {"pack_hash": ph, "receiver": "carol"})
        self.assertTrue(sign["ok"], sign)
        ack = self.h("tok-third", "security",
                     "supervision_acknowledge_handover",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(ack["ok"], ack)
        sup = self.h("tok-plat", "security",
                     "closure_supervise_handover_ack",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(sup["ok"], sup)
        rev = self.h("tok-fourth", "security",
                     "sec10_review_handover_supervision",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(rev["ok"], rev)
        rev11 = self.h("tok-fifth", "security",
                       "sec11_review_handover_closure",
                       {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(rev11["ok"], rev11)
        return ph

    def test_handover_final_review_sixth_person(self):
        ph = self._handover_chain_to_sec11()
        # 交出/接手/监督/收口复核/收口再复核人不可复核, 须第六人
        for tok in ("tok-admin", "tok-third", "tok-plat",
                    "tok-fourth", "tok-fifth"):
            bad = self.h(tok, "security",
                         "sec12_review_handover_final",
                         {"pack_hash": ph,
                          "evidence_hash": "e" * 16,
                          "actor": "mallory"})
            self.assertFalse(bad["ok"], tok)
            # 成功读重置熔断计数(连续失败熔断承收口一)
            self.h("tok-user", "security", "closeout13_inventory")
        ok = self.h("tok-sixth", "security",
                    "sec12_review_handover_final",
                    {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["record"]["actor"], "frank")
        self.assertFalse(ok["result"]["record"]["auto_claim"])
        dup = self.h("tok-sixth", "security",
                     "sec12_review_handover_final",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertFalse(dup["ok"])  # 不重复登记
        rep = self.h("tok-user", "security",
                     "sec12_final_closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "过")

    def test_sec12_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec12_final_closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "待补")
        self.assertTrue(rep["result"]["hash"])
        for action, payload in (
                ("sec12_review_reverify_final",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec12_review_disposition_final",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec12_review_escalation_final",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec12_review_handover_final",
                 {"pack_hash": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def _eco_scan_chain_to_eco9(self):
        rec = self.h("tok-admin", "eco_service",
                     "eco5_record_scan_completion",
                     {"evidence_hash": "e" * 16,
                      "interval_seconds": 3600,
                      "last_scan_ts": 1000, "scanned_ts": 8200})
        self.assertTrue(rec["ok"], rec)
        rev = self.h("tok-plat", "eco_service",
                     "eco6_review_scan_completion",
                     {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(rev["ok"], rev)
        sup = self.h("tok-third", "eco_service",
                     "eco7_supervise_scan_review",
                     {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(sup["ok"], sup)
        rev8 = self.h("tok-fourth", "eco_service",
                      "eco8_review_scan_supervision",
                      {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(rev8["ok"], rev8)
        sup9 = self.h("tok-fifth", "eco_service",
                      "eco9_supervise_scan_closure",
                      {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(sup9["ok"], sup9)

    def test_eco10_scan_review_sixth_person(self):
        self._eco_scan_chain_to_eco9()
        un = self.h("tok-user", "eco_service",
                    "eco10_unreviewed_scan_closure_supervisions")
        self.assertEqual(len(un["result"]["unreviewed"]), 1)
        # 登记/复核/监督/八代复核/九代监督人不可复核, 须第六人
        for tok in ("tok-admin", "tok-plat", "tok-third",
                    "tok-fourth", "tok-fifth"):
            bad = self.h(
                tok, "eco_service",
                "eco10_review_scan_closure_supervision",
                {"index": 0, "evidence_hash": "e" * 16,
                 "reviewer": "mallory"})
            self.assertFalse(bad["ok"], tok)
            self.h("tok-user", "eco_service",
                   "eco10_unreviewed_scan_closure_supervisions")
        ok = self.h("tok-sixth", "eco_service",
                    "eco10_review_scan_closure_supervision",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewer"], "frank")
        self.assertTrue(ok["result"]["late"])  # 复核不洗白
        self.assertEqual(ok["result"]["late_seconds"], 3600)
        un2 = self.h("tok-user", "eco_service",
                     "eco10_unreviewed_scan_closure_supervisions")
        self.assertEqual(un2["result"]["unreviewed"], [])
        user_rev = self.h(
            "tok-user", "eco_service",
            "eco10_review_scan_closure_supervision",
            {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])  # 仅 admin/platform

    def test_eco10_pack_amount_none_pending_honest(self):
        pack = self.h("tok-user", "eco_service",
                      "eco10_closure_supervision_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        for action, payload in (
                ("eco10_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco10_supervise_escalation_review",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco10_supervise_extension_review",
                 {"extension_id": "x-none",
                  "evidence_hash": "e" * 16}),
                ("eco10_review_amount_closure_supervision",
                 {"decision_id": "d-none",
                  "evidence_hash": "e" * 16}),
                ("eco10_review_handover_closure_supervision",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing16_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p16_closure_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p16_completion_oversight_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc_status = self.h("tok-user", "pricing",
                            "p16_escalation_review_status")
        self.assertTrue(esc_status["ok"], esc_status)
        # 无已收口完成/争议/年度不可监督冒充
        for action, payload in (
                ("p16_oversee_completion_closure",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p16_oversee_dispute_closure",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p16_oversee_extension_closure",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p16_oversee_annual_closure",
                 {"evidence_hash": "e" * 16}),
                ("p16_review_escalation_oversight",
                 {"pid": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service",
                 "eco10_unreviewed_scan_closure_supervisions", {}),
                ("pricing", "p16_closure_oversight_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        ok = self.h("tok-user", "security",
                    "sec12_final_closure_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)  # security 豁免前置闸
        inv = self.h("tok-user", "security", "closeout13_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "sec12_checkpoint"),
                ("pricing", "p16_checkpoint"),
                ("eco_service", "eco10_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "sec12_audit_drain"),
                ("pricing", "p16_audit_drain"),
                ("eco_service", "eco10_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p16_verify"),
                              ("eco_service", "eco10_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco10_review_scan_closure_supervision",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "<redacted>"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay_no_double_review(self):
        self._eco_scan_chain_to_eco9()
        first = self.h("tok-sixth", "eco_service",
                       "eco10_review_scan_closure_supervision",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="rev-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-sixth", "eco_service",
                       "eco10_review_scan_closure_supervision",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="rev-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(len(self.w.eco_closure_supervision
                             .scan_reviews), 1)


if __name__ == "__main__":
    unittest.main()
