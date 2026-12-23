import unittest

from wire_close24 import WireClose24


class WireClose24Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose24()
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
        for k in ("eco18_wired", "pricing26_wired",
                  "security20_wired", "security19_wired",
                  "eco17_wired", "pricing25_wired"):
            self.assertTrue(h[k], k)
        self.assertEqual(h["gen_close24_layers"],
                         ["eco18", "pricing26", "security20"])
        inv = self.h("tok-user", "security", "closeout24_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertTrue(inv["result"]["eco18_wired"])
        self.assertIs(self.w.security20.sealed19, self.w.security19)
        self.assertIs(self.w.security20.guard, self.w.security19.guard)
        self.assertIs(self.w.eco18.base, self.w.eco17)

    def test_eco18_pack_pending_honest(self):
        pack = self.h("tok-user", "eco_service", "eco18_closure_pack")
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        un = self.h("tok-user", "eco_service",
                    "eco18_unreviewed_scan_supervisions")
        self.assertTrue(un["ok"], un)
        for action, payload in (
                ("eco18_review_scan_supervision",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco18_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco18_review_amount_supervision",
                 {"decision_id": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)
        user_bad = self.h("tok-user", "eco_service",
                          "eco18_review_scan_supervision",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_pricing26_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing", "p26_review_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        st = self.h("tok-user", "pricing",
                    "p26_completion_oversight_status",
                    {"month": "2026-12"})
        self.assertTrue(st["ok"], st)
        bad = self.h("tok-admin", "pricing",
                     "p26_oversee_completion_review",
                     {"month": "2026-12", "task": "none",
                      "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"], bad)
        user_bad = self.h("tok-user", "pricing",
                          "p26_oversee_sla_review",
                          {"evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_security20_report_pending_honest(self):
        rep = self.h(
            "tok-user", "security",
            "sec20_sealed_re_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        bad = self.h(
            "tok-admin", "security",
            "sec20_review_reverify_sealed_re_review_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"], bad)
        user_bad = self.h(
            "tok-user", "security",
            "sec20_review_reverify_sealed_re_review_review_review_review_review_review_review",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_bad["ok"])

    def test_enforce_gate_security_exempt_prior_gated(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service", "eco18_closure_pack", {}),
                ("pricing", "p26_daily_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        inv = self.h("tok-user", "security", "closeout24_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h(
            "tok-user", "security",
            "sec20_sealed_re_review_review_review_review_review_review_review_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_secret_idempotent(self):
        for organ, action in (("eco_service", "eco18_checkpoint"),
                              ("pricing", "p26_checkpoint"),
                              ("security", "sec20_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], (action, cp))
            self.assertTrue(cp["result"]["checkpoint"])
        dr = self.h("tok-admin", "eco_service", "eco18_audit_drain",
                    {"cursor": 0})
        self.assertTrue(dr["ok"], dr)
        self.assertIn("rows", dr["result"])
        self.assertIn("cursor", dr["result"])
        bad = self.h("tok-admin", "eco_service",
                     "eco18_review_scan_supervision",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)
        first = self.h("tok-user", "security", "closeout24_inventory",
                       {}, idem="inv-1")
        again = self.h("tok-user", "security", "closeout24_inventory",
                       {}, idem="inv-1")
        self.assertTrue(first["ok"] and again["ok"])
        self.assertEqual(first["result"]["verdict"],
                         again["result"]["verdict"])


if __name__ == "__main__":
    unittest.main()
