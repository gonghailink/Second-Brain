import unittest

from wire_close30 import WireClose30


class WireClose30Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose30()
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
        for k in ("eco24_wired", "security26_wired", "pricing32_wired",
                  "eco23_wired", "security25_wired",
                  "pricing31_wired"):
            self.assertTrue(h[k], k)
        self.assertEqual(h["gen_close30_layers"],
                         ["eco24", "security26", "pricing32"])
        inv = self.h("tok-user", "security", "closeout30_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertTrue(inv["result"]["eco24_wired"])
        self.assertTrue(inv["result"]["pricing32_wired"])
        self.assertTrue(inv["result"]["security26_wired"])
        self.assertIs(self.w.eco24.base, self.w.eco23)
        self.assertIs(self.w.security26.sealed25, self.w.security25)
        self.assertIs(self.w.security26.guard, self.w.security25.guard)
        self.assertIs(self.w.survival_review_oversight32.p,
                      self.w.survival_oversight_review31)
        self.assertIs(self.w.survival_review_oversight32.ops,
                      self.w.survival_oversight_review31.ops)

    def test_eco24_pack_pending_honest(self):
        pack = self.h("tok-user", "eco_service", "eco24_closure_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertIsNone(pack["result"]["amount"])
        un = self.h("tok-user", "eco_service",
                    "eco24_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"], un)
        for action, payload in (
                ("eco24_review_scan_supervision",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco24_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco24_review_amount_supervision",
                 {"decision_id": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)
        user_bad = self.h("tok-user", "eco_service",
                          "eco24_review_scan_supervision",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_security26_report_pending_honest(self):
        rep = self.h(
            "tok-user", "security",
            "sec26_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        bad = self.h(
            "tok-admin", "security",
            "sec26_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"], bad)
        user_bad = self.h(
            "tok-user", "security",
            "sec26_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_pricing32_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p32_review_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        st = self.h("tok-user", "pricing",
                    "p32_completion_oversight_status",
                    {"month": "2026-12"})
        self.assertTrue(st["ok"], st)
        bad = self.h("tok-admin", "pricing",
                     "p32_oversee_completion_review",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"], bad)
        user_bad = self.h("tok-user", "pricing",
                          "p32_oversee_sla_review",
                          {"evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_enforce_gate_security_exempt_eco_gated(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service", "eco24_closure_pack", {}),
                ("pricing", "p32_daily_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        inv = self.h("tok-user", "security", "closeout30_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h(
            "tok-user", "security",
            "sec26_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_secret_idempotent(self):
        for organ, action in (("eco_service", "eco24_checkpoint"),
                              ("pricing", "p32_checkpoint"),
                              ("security", "sec26_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], (action, cp))
            self.assertTrue(cp["result"]["checkpoint"])
        dr = self.h("tok-admin", "eco_service", "eco24_audit_drain",
                    {"cursor": 0})
        self.assertTrue(dr["ok"], dr)
        self.assertIn("rows", dr["result"])
        self.assertIn("cursor", dr["result"])
        bad = self.h("tok-admin", "eco_service",
                     "eco24_review_scan_supervision",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)
        first = self.h("tok-user", "security", "closeout30_inventory",
                       {}, idem="inv-1")
        again = self.h("tok-user", "security", "closeout30_inventory",
                       {}, idem="inv-1")
        self.assertTrue(first["ok"] and again["ok"])
        self.assertEqual(first["result"]["verdict"],
                         again["result"]["verdict"])


if __name__ == "__main__":
    unittest.main()
