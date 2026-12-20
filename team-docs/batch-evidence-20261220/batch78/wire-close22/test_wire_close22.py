import unittest

from wire_close22 import WireClose22


class WireClose22Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose22()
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
        for k in ("eco17_wired", "security18b_wired",
                  "eco16_wired", "security18_wired", "pricing24_wired"):
            self.assertTrue(h[k], k)
        self.assertTrue(h["pricing25_wired"])
        self.assertEqual(h["gen_close22_layers"],
                         ["eco17", "security18b", "pricing25"])
        inv = self.h("tok-user", "security", "closeout22_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertTrue(inv["result"]["eco17_wired"])
        self.assertTrue(inv["result"]["pricing25_wired"])
        self.assertIs(self.w.eco17.base, self.w.eco16)
        self.assertIs(self.w.eco17.ops, self.w.eco16.ops)
        self.assertIs(self.w.security18b.sealed18, self.w.security18)
        self.assertIs(self.w.security18b.guard,
                      self.w.security18.guard)
        self.assertIs(self.w.survival_oversight_review25.p,
                      self.w.survival_review_oversight24)
        self.assertIs(self.w.survival_oversight_review25.ops,
                      self.w.survival_review_oversight24.ops)

    def test_eco17_pack_and_rejections(self):
        pack = self.h("tok-user", "eco_service", "eco17_closure_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertIn(pack["result"]["verdict"], ("待补", "不过"))
        self.assertIsNone(pack["result"]["amount"])
        un = self.h("tok-user", "eco_service",
                    "eco17_unsupervised_scan_reviews")
        self.assertTrue(un["ok"], un)
        for action, payload in (
                ("eco17_supervise_scan_review",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco17_review_dispute_supervision",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco17_review_escalation_supervision",
                 {"proposal_id": "none", "evidence_hash": "e" * 16}),
                ("eco17_review_extension_supervision",
                 {"extension_id": "none", "evidence_hash": "e" * 16}),
                ("eco17_supervise_amount_review",
                 {"decision_id": "none", "evidence_hash": "e" * 16}),
                ("eco17_supervise_handover_review",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)
        user_bad = self.h("tok-user", "eco_service",
                          "eco17_supervise_scan_review",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_security18b_report_pending_honest(self):
        rep = self.h(
            "tok-user", "security",
            "sec18b_sealed_re_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        for action, payload in (
                ("sec18b_review_reverify_sealed_re_review_review_review_review_review",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec18b_review_disposition_sealed_re_review_review_review_review_review",
                 {"disposition_id": "none", "evidence_hash": "e" * 16}),
                ("sec18b_review_escalation_sealed_re_review_review_review_review_review",
                 {"followup_id": "none", "evidence_hash": "e" * 16}),
                ("sec18b_review_handover_sealed_re_review_review_review_review_review",
                 {"pack_hash": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing25_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p25_oversight_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        for action, payload in (
                ("p25_review_completion_oversight",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p25_review_dispute_oversight",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p25_review_extension_oversight",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p25_review_annual_oversight",
                 {"evidence_hash": "e" * 16}),
                ("p25_oversee_escalation_review",
                 {"pid": "none", "evidence_hash": "e" * 16}),
                ("p25_review_sla_oversight",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_fail_closed_security_exempt(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service", "eco17_closure_pack", {}),
                ("pricing", "p25_oversight_review_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        inv = self.h("tok-user", "security", "closeout22_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h(
            "tok-user", "security",
            "sec18b_sealed_re_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_drain_verify(self):
        for organ, action in (("eco_service", "eco17_checkpoint"),
                              ("security", "sec18b_checkpoint"),
                              ("pricing", "p25_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("eco_service", "eco17_audit_drain"),
                              ("security", "sec18b_audit_drain"),
                              ("pricing", "p25_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("eco_service", "eco17_verify"),
                              ("pricing", "p25_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_and_idempotent(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco17_supervise_scan_review",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)
        first = self.h("tok-user", "eco_service", "eco17_closure_pack",
                       {}, idem="pack-1")
        again = self.h("tok-user", "eco_service", "eco17_closure_pack",
                       {}, idem="pack-1")
        self.assertTrue(first["ok"] and again["ok"])
        self.assertEqual(first["result"]["hash"],
                         again["result"]["hash"])


if __name__ == "__main__":
    unittest.main()
