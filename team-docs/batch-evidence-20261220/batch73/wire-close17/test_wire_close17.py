import unittest

from wire_close17 import WireClose17


class WireClose17Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose17()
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
        self.assertTrue(h["pricing20_wired"])
        self.assertTrue(h["eco13_wired"])
        self.assertTrue(h["security14_wired"])  # 收口十六
        self.assertTrue(h["pricing19_wired"])
        self.assertEqual(h["gen_close17_layers"],
                         ["pricing20", "eco-service13"])
        inv = self.h("tok-user", "security", "closeout17_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(
            inv["result"]["eco_unsupervised_scan_reviews"], [])
        self.assertIs(self.w.survival_review_oversight20.p,
                      self.w.survival_oversight_review19)
        self.assertIs(self.w.survival_review_oversight20.ops,
                      self.w.survival_oversight_review19.ops)
        eco13 = self.w.eco_closure_supervision_review_supervision_review
        self.assertIs(
            eco13.closure_supervision_review_supervision,
            self.w.eco_closure_supervision_review_supervision)
        self.assertIs(eco13.bridge,
                      self.w.eco_closure_supervision_review_supervision
                      .bridge)

    def test_pricing20_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p20_review_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p20_completion_oversight_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc = self.h("tok-user", "pricing",
                     "p20_escalation_review_status")
        self.assertTrue(esc["ok"], esc)
        for action, payload in (
                ("p20_oversee_completion_review",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p20_oversee_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p20_oversee_extension_review",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p20_oversee_annual_review",
                 {"evidence_hash": "e" * 16}),
                ("p20_review_escalation_oversight",
                 {"pid": "none", "evidence_hash": "e" * 16}),
                ("p20_oversee_sla_review",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)
        user_rev = self.h(
            "tok-user", "pricing", "p20_oversee_completion_review",
            {"month": "2026-12", "task": "none",
             "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])

    def test_eco13_pack_pending_honest(self):
        pack = self.h(
            "tok-user", "eco_service",
            "eco13_closure_supervision_review_supervision"
            "_review_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        unsup = self.h("tok-user", "eco_service",
                       "eco13_unsupervised_scan_reviews")
        self.assertTrue(unsup["ok"], unsup)
        self.assertEqual(unsup["result"]["unsupervised"], [])
        for action, payload in (
                ("eco13_supervise_scan_review",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco13_review_dispute_supervision",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco13_review_escalation_supervision",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco13_review_extension_supervision",
                 {"extension_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco13_supervise_amount_review",
                 {"decision_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco13_supervise_handover_review",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_fail_closed_inventory_exempt(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("pricing", "p20_review_oversight_pack",
                 {"today": "2026-12-20", "month": "2026-12"}),
                ("eco_service",
                 "eco13_closure_supervision_review_supervision"
                 "_review_pack", {})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], denied)
        inv = self.h("tok-user", "security", "closeout17_inventory")
        self.assertTrue(inv["ok"], inv)  # security 豁免前置闸
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        for organ, action in (("pricing", "p20_checkpoint"),
                              ("eco_service", "eco13_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("pricing", "p20_audit_drain"),
                              ("eco_service", "eco13_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p20_verify"),
                              ("eco_service", "eco13_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "pricing",
                     "p20_oversee_completion_review",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay(self):
        first = self.h("tok-user", "pricing",
                       "p20_review_oversight_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-user", "pricing",
                       "p20_review_oversight_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(first["result"]["pack_hash"],
                         again["result"]["pack_hash"])


if __name__ == "__main__":
    unittest.main()
