import unittest

from wire_close12 import WireClose12


class WireClose12Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose12()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin"),
                                 ("tok-fourth", "dave", "admin"),
                                 ("tok-fifth", "erin", "admin")):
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
        self.assertTrue(h["security11_wired"])
        self.assertTrue(h["pricing15_wired"])
        self.assertTrue(h["eco9_wired"])
        self.assertTrue(h["security10_wired"])  # 收口十一
        self.assertTrue(h["eco8_wired"])
        self.assertEqual(h["gen_close12_layers"],
                         ["security11", "pricing15", "eco-service9"])
        inv = self.h("tok-user", "security", "closeout12_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_review_closure.review,
                      self.w.security_closure_review)
        self.assertIs(self.w.security_review_closure.core,
                      self.w.security)
        self.assertIs(self.w.survival_oversight_closure.w,
                      self.w.survival_oversight_review)
        self.assertIs(self.w.eco_closure_review.oversight_review,
                      self.w.eco_oversight_review)
        self.assertIs(self.w.eco_closure_review.bridge,
                      self.w.eco_oversight_review.bridge)

    def _handover_chain_to_sec10(self):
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
        return ph

    def test_handover_closure_review_fifth_person(self):
        ph = self._handover_chain_to_sec10()
        # 交出人/接手人/监督人/收口复核人不可复核, 须第五人
        for tok in ("tok-admin", "tok-third", "tok-plat",
                    "tok-fourth"):
            bad = self.h(tok, "security",
                         "sec11_review_handover_closure",
                         {"pack_hash": ph,
                          "evidence_hash": "e" * 16,
                          "actor": "mallory"})
            self.assertFalse(bad["ok"], tok)
            # 成功读重置熔断计数(连续失败熔断承收口一)
            self.h("tok-user", "security", "closeout12_inventory")
        ok = self.h("tok-fifth", "security",
                    "sec11_review_handover_closure",
                    {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["record"]["actor"], "erin")
        self.assertFalse(ok["result"]["record"]["auto_claim"])
        dup = self.h("tok-fifth", "security",
                     "sec11_review_handover_closure",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertFalse(dup["ok"])  # 不重复登记
        rep = self.h("tok-user", "security",
                     "sec11_closure_closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "过")

    def test_sec11_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec11_closure_closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "待补")
        self.assertTrue(rep["result"]["hash"])
        for action, payload in (
                ("sec11_review_reverify_closure",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec11_review_disposition_closure",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec11_review_escalation_closure",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec11_review_handover_closure",
                 {"pack_hash": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def _eco_scan_chain_to_eco8(self):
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

    def test_eco9_scan_closure_supervision_fifth_person(self):
        self._eco_scan_chain_to_eco8()
        un = self.h("tok-user", "eco_service",
                    "eco9_unsupervised_scan_closures")
        self.assertEqual(len(un["result"]["unsupervised"]), 1)
        # 登记人/复核人/监督人/八代复核人不可监督, 须第五人
        for tok in ("tok-admin", "tok-plat", "tok-third",
                    "tok-fourth"):
            bad = self.h(tok, "eco_service",
                         "eco9_supervise_scan_closure",
                         {"index": 0, "evidence_hash": "e" * 16,
                          "supervisor": "mallory"})
            self.assertFalse(bad["ok"], tok)
            self.h("tok-user", "eco_service",
                   "eco9_unsupervised_scan_closures")
        ok = self.h("tok-fifth", "eco_service",
                    "eco9_supervise_scan_closure",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["supervisor"], "erin")
        self.assertTrue(ok["result"]["late"])  # 监督不洗白
        self.assertEqual(ok["result"]["late_seconds"], 3600)
        un2 = self.h("tok-user", "eco_service",
                     "eco9_unsupervised_scan_closures")
        self.assertEqual(un2["result"]["unsupervised"], [])
        user_sup = self.h("tok-user", "eco_service",
                          "eco9_supervise_scan_closure",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_sup["ok"])  # 仅 admin/platform

    def test_eco9_pack_amount_none_pending_honest(self):
        pack = self.h("tok-user", "eco_service",
                      "eco9_closure_review_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        for action, payload in (
                ("eco9_review_dispute_supervision",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco9_review_escalation_supervision",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco9_review_extension_supervision",
                 {"extension_id": "x-none",
                  "evidence_hash": "e" * 16}),
                ("eco9_supervise_amount_closure",
                 {"decision_id": "d-none",
                  "evidence_hash": "e" * 16}),
                ("eco9_supervise_handover_closure",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing15_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p15_closure_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p15_completion_closure_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc_status = self.h("tok-user", "pricing",
                            "p15_escalation_oversight_status")
        self.assertTrue(esc_status["ok"], esc_status)
        # 无已复核完成/争议/年度不可再复核冒充
        for action, payload in (
                ("p15_review_completion_closure",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p15_review_dispute_closure",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p15_review_extension_closure",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p15_review_annual_oversight",
                 {"evidence_hash": "e" * 16}),
                ("p15_oversee_retest_escalation",
                 {"pid": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service", "eco9_unsupervised_scan_closures",
                 {}),
                ("pricing", "p15_closure_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        ok = self.h("tok-user", "security",
                    "sec11_closure_closure_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)  # security 豁免前置闸
        inv = self.h("tok-user", "security", "closeout12_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "sec11_checkpoint"),
                ("pricing", "p15_checkpoint"),
                ("eco_service", "eco9_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "sec11_audit_drain"),
                ("pricing", "p15_audit_drain"),
                ("eco_service", "eco9_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p15_verify"),
                              ("eco_service", "eco9_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco9_supervise_scan_closure",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "<redacted>"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay_no_double_supervision(self):
        self._eco_scan_chain_to_eco8()
        first = self.h("tok-fifth", "eco_service",
                       "eco9_supervise_scan_closure",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="sup-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-fifth", "eco_service",
                       "eco9_supervise_scan_closure",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="sup-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(len(self.w.eco_closure_review
                             .scan_supervisions), 1)


if __name__ == "__main__":
    unittest.main()
