import unittest

from wire_close18 import WireClose18


class WireClose18Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose18()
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
        self.assertTrue(h["security15_wired"])
        self.assertTrue(h["pricing21_wired"])
        self.assertTrue(h["eco14_wired"])
        self.assertTrue(h["pricing20_wired"])  # 收口十七
        self.assertTrue(h["eco13_wired"])
        self.assertEqual(h["gen_close18_layers"],
                         ["security15", "pricing21",
                          "eco-service14"])
        inv = self.h("tok-user", "security", "closeout18_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(
            inv["result"]["eco_unreviewed_scan_supervisions"], [])
        self.assertIs(
            self.w.security_sealed_re_review_review.sealed14,
            self.w.security_sealed_re_review)
        self.assertIs(self.w.survival_oversight_review21.p,
                      self.w.survival_review_oversight20)
        self.assertIs(self.w.survival_oversight_review21.ops,
                      self.w.survival_review_oversight20.ops)
        e14 = self.w.eco_closure_supervision_review_supervision_review_supervision
        self.assertIs(
            e14.closure_supervision_review_supervision_review,
            self.w.eco_closure_supervision_review_supervision_review)
        self.assertIs(e14.bridge,
                      self.w.eco_closure_supervision_review_supervision_review
                      .bridge)

    def test_security15_report_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec15_sealed_re_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        for action, payload in (
                ("sec15_review_reverify_sealed_re_review",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec15_review_disposition_sealed_re_review",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec15_review_escalation_sealed_re_review",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec15_review_handover_sealed_re_review",
                 {"pack_hash": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)
        user_rev = self.h(
            "tok-user", "security",
            "sec15_review_reverify_sealed_re_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])

    def test_pricing21_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p21_oversight_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p21_completion_review_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc = self.h("tok-user", "pricing",
                     "p21_escalation_oversight_status")
        self.assertTrue(esc["ok"], esc)
        for action, payload in (
                ("p21_review_completion_oversight",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p21_review_dispute_oversight",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p21_review_extension_oversight",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p21_review_annual_oversight",
                 {"evidence_hash": "e" * 16}),
                ("p21_oversee_escalation_review",
                 {"pid": "none", "evidence_hash": "e" * 16}),
                ("p21_review_sla_oversight",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_eco14_pack_pending_honest(self):
        pack = self.h(
            "tok-user", "eco_service",
            "eco14_closure_supervision_review_supervision"
            "_review_supervision_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        unrev = self.h("tok-user", "eco_service",
                       "eco14_unreviewed_scan_supervisions")
        self.assertTrue(unrev["ok"], unrev)
        self.assertEqual(unrev["result"]["unreviewed"], [])
        for action, payload in (
                ("eco14_review_scan_supervision",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco14_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco14_supervise_escalation_review",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco14_supervise_extension_review",
                 {"extension_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco14_review_amount_supervision",
                 {"decision_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco14_review_handover_supervision",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_fail_closed_security_exempt(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("pricing", "p21_oversight_review_pack",
                 {"today": "2026-12-20", "month": "2026-12"}),
                ("eco_service",
                 "eco14_closure_supervision_review_supervision"
                 "_review_supervision_pack", {})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], denied)
        inv = self.h("tok-user", "security", "closeout18_inventory")
        self.assertTrue(inv["ok"], inv)  # security 豁免前置闸
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h("tok-user", "security",
                     "sec15_sealed_re_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_drain_verify(self):
        for organ, action in (("security", "sec15_checkpoint"),
                              ("pricing", "p21_checkpoint"),
                              ("eco_service", "eco14_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("security", "sec15_audit_drain"),
                              ("pricing", "p21_audit_drain"),
                              ("eco_service", "eco14_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p21_verify"),
                              ("eco_service", "eco14_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "pricing",
                     "p21_review_completion_oversight",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay(self):
        first = self.h("tok-user", "pricing",
                       "p21_oversight_review_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-user", "pricing",
                       "p21_oversight_review_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(first["result"]["pack_hash"],
                         again["result"]["pack_hash"])


if __name__ == "__main__":
    unittest.main()
