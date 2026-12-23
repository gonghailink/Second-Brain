import unittest

from wire_close23 import WireClose23


class WireClose23Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose23()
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
        self.assertTrue(h["security19_wired"])
        self.assertFalse(h["eco18_wired"])
        for k in ("eco17_wired", "security18b_wired", "pricing25_wired"):
            self.assertTrue(h[k], k)
        self.assertEqual(h["gen_close23_layers"], ["security19"])
        inv = self.h("tok-user", "security", "closeout23_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertTrue(inv["result"]["security19_wired"])
        self.assertFalse(inv["result"]["eco18_wired"])
        self.assertIs(self.w.security19.sealed18b, self.w.security18b)
        self.assertIs(self.w.security19.guard,
                      self.w.security18b.guard)
        self.assertIs(self.w.security19.ops, self.w.security18b.ops)

    def test_security19_report_pending_honest(self):
        rep = self.h(
            "tok-user", "security",
            "sec19_sealed_re_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        for action, payload in (
                ("sec19_review_reverify_sealed_re_review_review_review_review_review_review",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec19_review_disposition_sealed_re_review_review_review_review_review_review",
                 {"disposition_id": "none", "evidence_hash": "e" * 16}),
                ("sec19_review_escalation_sealed_re_review_review_review_review_review_review",
                 {"followup_id": "none", "evidence_hash": "e" * 16}),
                ("sec19_review_handover_sealed_re_review_review_review_review_review_review",
                 {"pack_hash": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)
        user_bad = self.h(
            "tok-user", "security",
            "sec19_review_reverify_sealed_re_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_enforce_gate_security_exempt_prior_gated(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-user", "eco_service", "eco17_closure_pack")
        self.assertFalse(denied["ok"], denied)
        inv = self.h("tok-user", "security", "closeout23_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h(
            "tok-user", "security",
            "sec19_sealed_re_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_drain(self):
        cp = self.h("tok-admin", "security", "sec19_checkpoint")
        self.assertTrue(cp["ok"], cp)
        self.assertTrue(cp["result"]["checkpoint"])
        dr = self.h("tok-admin", "security", "sec19_audit_drain",
                    {"cursor": 0})
        self.assertTrue(dr["ok"], dr)
        self.assertIn("rows", dr["result"])
        self.assertIn("cursor", dr["result"])

    def test_secret_and_idempotent(self):
        bad = self.h(
            "tok-admin", "security",
            "sec19_review_reverify_sealed_re_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16,
             "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)
        first = self.h("tok-user", "security", "closeout23_inventory",
                       {}, idem="inv-1")
        again = self.h("tok-user", "security", "closeout23_inventory",
                       {}, idem="inv-1")
        self.assertTrue(first["ok"] and again["ok"])
        self.assertEqual(first["result"]["verdict"],
                         again["result"]["verdict"])


if __name__ == "__main__":
    unittest.main()
