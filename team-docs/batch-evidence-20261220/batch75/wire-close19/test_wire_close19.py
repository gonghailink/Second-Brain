import unittest

from wire_close19 import WireClose19


class WireClose19Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose19()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform")):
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
        self.assertTrue(h["security16_wired"])
        self.assertTrue(h["pricing22_wired"])
        self.assertTrue(h["eco15_wired"])
        self.assertTrue(h["security15_wired"])  # 收口十八
        self.assertTrue(h["pricing21_wired"])
        self.assertTrue(h["eco14_wired"])
        self.assertEqual(h["gen_close19_layers"],
                         ["security16", "pricing22",
                          "eco-service15"])
        inv = self.h("tok-user", "security", "closeout19_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(
            inv["result"]["eco_unsupervised_scan_reviews"], [])
        self.assertIs(
            self.w.security_sealed_re_review_review_review.sealed15,
            self.w.security_sealed_re_review_review)
        self.assertIs(self.w.survival_review_oversight22.p,
                      self.w.survival_oversight_review21)
        self.assertIs(self.w.survival_review_oversight22.ops,
                      self.w.survival_oversight_review21.ops)
        e15 = self.w.eco_closure_supervision_review_supervision_review_supervision_review
        self.assertIs(
            e15.base,
            self.w.eco_closure_supervision_review_supervision_review_supervision)
        self.assertIs(e15.bridge,
                      self.w.eco_closure_supervision_review_supervision_review_supervision
                      .bridge)

    def test_security16_report_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec16_sealed_re_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        for action, payload in (
                ("sec16_review_reverify_sealed_re_review_review",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec16_review_disposition_sealed_re_review_review",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec16_review_escalation_sealed_re_review_review",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec16_review_handover_sealed_re_review_review",
                 {"pack_hash": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)
        user_rev = self.h(
            "tok-user", "security",
            "sec16_review_reverify_sealed_re_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])

    def test_pricing22_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p22_review_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p22_completion_oversight_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc = self.h("tok-user", "pricing",
                     "p22_escalation_review_status")
        self.assertTrue(esc["ok"], esc)
        for action, payload in (
                ("p22_oversee_completion_review",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p22_oversee_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p22_oversee_extension_review",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p22_oversee_annual_review",
                 {"evidence_hash": "e" * 16}),
                ("p22_review_escalation_oversight",
                 {"pid": "none", "evidence_hash": "e" * 16}),
                ("p22_oversee_sla_review",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_eco15_pack_pending_honest(self):
        pack = self.h(
            "tok-user", "eco_service",
            "eco15_closure_supervision_review_supervision"
            "_review_supervision_review_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        unsup = self.h("tok-user", "eco_service",
                       "eco15_unsupervised_scan_reviews")
        self.assertTrue(unsup["ok"], unsup)
        self.assertEqual(unsup["result"]["unsupervised"], [])
        for action, payload in (
                ("eco15_supervise_scan_review",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco15_review_dispute_supervision",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco15_review_escalation_supervision",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco15_review_extension_supervision",
                 {"extension_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco15_supervise_amount_review",
                 {"decision_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco15_supervise_handover_review",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_fail_closed_security_exempt(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("pricing", "p22_review_oversight_pack",
                 {"today": "2026-12-20", "month": "2026-12"}),
                ("eco_service",
                 "eco15_closure_supervision_review_supervision"
                 "_review_supervision_review_pack", {})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], denied)
        inv = self.h("tok-user", "security", "closeout19_inventory")
        self.assertTrue(inv["ok"], inv)  # security 豁免前置闸
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h("tok-user", "security",
                     "sec16_sealed_re_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_drain_verify(self):
        for organ, action in (("security", "sec16_checkpoint"),
                              ("pricing", "p22_checkpoint"),
                              ("eco_service", "eco15_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("security", "sec16_audit_drain"),
                              ("pricing", "p22_audit_drain"),
                              ("eco_service", "eco15_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p22_verify"),
                              ("eco_service", "eco15_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "pricing",
                     "p22_oversee_completion_review",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay(self):
        first = self.h("tok-user", "pricing",
                       "p22_review_oversight_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-user", "pricing",
                       "p22_review_oversight_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(first["result"]["pack_hash"],
                         again["result"]["pack_hash"])


if __name__ == "__main__":
    unittest.main()
