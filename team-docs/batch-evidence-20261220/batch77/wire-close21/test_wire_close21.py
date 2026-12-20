import unittest

from wire_close21 import WireClose21


class WireClose21Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose21()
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
        for k in ("eco16_wired", "security18_wired", "pricing24_wired",
                  "security17_wired", "pricing23_wired", "eco15_wired"):
            self.assertTrue(h[k], k)
        self.assertEqual(h["gen_close21_layers"],
                         ["eco16", "security18", "pricing24"])
        inv = self.h("tok-user", "security", "closeout21_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertTrue(inv["result"]["eco16_wired"])
        self.assertIs(
            self.w.eco16.base,
            self.w.eco_closure_supervision_review_supervision_review_supervision_review)
        self.assertIs(self.w.eco16.ops, self.w.eco16.base.ops)
        self.assertIs(
            self.w.security18.sealed17,
            self.w.security_sealed_re_review_review_review_review)
        self.assertIs(self.w.survival_review_oversight24.p,
                      self.w.survival_oversight_review23)
        self.assertIs(self.w.survival_review_oversight24.ops,
                      self.w.survival_oversight_review23.ops)

    def test_eco16_pack_and_rejections(self):
        pack = self.h("tok-user", "eco_service", "eco16_closure_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertIn(pack["result"]["verdict"], ("待补", "不过"))
        un = self.h("tok-user", "eco_service",
                    "eco16_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"], un)
        for action, payload in (
                ("eco16_review_scan_supervision",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco16_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco16_supervise_escalation_review",
                 {"proposal_id": "none", "evidence_hash": "e" * 16}),
                ("eco16_supervise_extension_review",
                 {"extension_id": "none", "evidence_hash": "e" * 16}),
                ("eco16_review_amount_supervision",
                 {"decision_id": "none", "evidence_hash": "e" * 16}),
                ("eco16_review_handover_supervision",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)
        user_bad = self.h("tok-user", "eco_service",
                          "eco16_review_scan_supervision",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_security18_report_pending_honest(self):
        rep = self.h(
            "tok-user", "security",
            "sec18_sealed_re_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        for action, payload in (
                ("sec18_review_reverify_sealed_re_review_review_review_review",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec18_review_disposition_sealed_re_review_review_review_review",
                 {"disposition_id": "none", "evidence_hash": "e" * 16}),
                ("sec18_review_escalation_sealed_re_review_review_review_review",
                 {"followup_id": "none", "evidence_hash": "e" * 16}),
                ("sec18_review_handover_sealed_re_review_review_review_review",
                 {"pack_hash": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing24_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing", "p24_review_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        for action, payload in (
                ("p24_oversee_completion_review",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p24_oversee_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p24_oversee_extension_review",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p24_oversee_annual_review",
                 {"evidence_hash": "e" * 16}),
                ("p24_review_escalation_oversight",
                 {"pid": "none", "evidence_hash": "e" * 16}),
                ("p24_oversee_sla_review",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_fail_closed_security_exempt(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("pricing", "p24_review_oversight_pack",
                 {"today": "2026-12-20", "month": "2026-12"}),
                ("eco_service", "eco16_closure_pack", {})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        inv = self.h("tok-user", "security", "closeout21_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h(
            "tok-user", "security",
            "sec18_sealed_re_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_drain_verify(self):
        for organ, action in (("eco_service", "eco16_checkpoint"),
                              ("security", "sec18_checkpoint"),
                              ("pricing", "p24_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("eco_service", "eco16_audit_drain"),
                              ("security", "sec18_audit_drain"),
                              ("pricing", "p24_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("eco_service", "eco16_verify"),
                              ("pricing", "p24_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_and_idempotent(self):
        bad = self.h("tok-admin", "pricing",
                     "p24_oversee_completion_review",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)
        first = self.h("tok-user", "pricing", "p24_review_oversight_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        again = self.h("tok-user", "pricing", "p24_review_oversight_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(first["ok"] and again["ok"])
        self.assertEqual(first["result"]["pack_hash"],
                         again["result"]["pack_hash"])


if __name__ == "__main__":
    unittest.main()
