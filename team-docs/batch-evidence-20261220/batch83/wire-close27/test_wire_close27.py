import unittest

from wire_close27 import WireClose27


class WireClose27Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose27()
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
        for k in ("eco21_wired", "security23_wired", "pricing29_wired",
                  "eco20_wired", "security22_wired",
                  "pricing28_wired"):
            self.assertTrue(h[k], k)
        self.assertEqual(h["gen_close27_layers"],
                         ["eco21", "security23", "pricing29"])
        inv = self.h("tok-user", "security", "closeout27_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertTrue(inv["result"]["eco21_wired"])
        self.assertTrue(inv["result"]["pricing29_wired"])
        self.assertTrue(inv["result"]["security23_wired"])
        self.assertIs(self.w.security23.sealed22, self.w.security22)
        self.assertIs(self.w.security23.guard, self.w.security22.guard)
        self.assertIs(self.w.eco21.base, self.w.eco20)
        self.assertIs(self.w.survival_oversight_review29.p,
                      self.w.survival_review_oversight28)
        self.assertIs(self.w.survival_oversight_review29.ops,
                      self.w.survival_review_oversight28.ops)

    def test_eco21_pack_pending_honest(self):
        pack = self.h("tok-user", "eco_service", "eco21_closure_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertIsNone(pack["result"]["amount"])
        un = self.h("tok-user", "eco_service",
                    "eco21_unsupervised_scan_reviews")
        self.assertTrue(un["ok"], un)
        for action, payload in (
                ("eco21_supervise_scan_review",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco21_review_dispute_supervision",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco21_supervise_amount_review",
                 {"decision_id": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)
        user_bad = self.h("tok-user", "eco_service",
                          "eco21_supervise_scan_review",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_security23_report_pending_honest(self):
        rep = self.h(
            "tok-user", "security",
            "sec23_sealed_re_review_review_review_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        bad = self.h(
            "tok-admin", "security",
            "sec23_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"], bad)
        user_bad = self.h(
            "tok-user", "security",
            "sec23_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_pricing29_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p29_oversight_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        st = self.h("tok-user", "pricing",
                    "p29_completion_review_status",
                    {"month": "2026-12"})
        self.assertTrue(st["ok"], st)
        bad = self.h("tok-admin", "pricing",
                     "p29_review_completion_oversight",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"], bad)
        user_bad = self.h("tok-user", "pricing",
                          "p29_review_sla_oversight",
                          {"evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_enforce_gate_security_exempt_eco_gated(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service", "eco21_closure_pack", {}),
                ("pricing", "p29_daily_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        inv = self.h("tok-user", "security", "closeout27_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h(
            "tok-user", "security",
            "sec23_sealed_re_review_review_review_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_secret_idempotent(self):
        for organ, action in (("eco_service", "eco21_checkpoint"),
                              ("pricing", "p29_checkpoint"),
                              ("security", "sec23_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], (action, cp))
            self.assertTrue(cp["result"]["checkpoint"])
        dr = self.h("tok-admin", "eco_service", "eco21_audit_drain",
                    {"cursor": 0})
        self.assertTrue(dr["ok"], dr)
        self.assertIn("rows", dr["result"])
        self.assertIn("cursor", dr["result"])
        bad = self.h("tok-admin", "eco_service",
                     "eco21_supervise_scan_review",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)
        first = self.h("tok-user", "security", "closeout27_inventory",
                       {}, idem="inv-1")
        again = self.h("tok-user", "security", "closeout27_inventory",
                       {}, idem="inv-1")
        self.assertTrue(first["ok"] and again["ok"])
        self.assertEqual(first["result"]["verdict"],
                         again["result"]["verdict"])


if __name__ == "__main__":
    unittest.main()
