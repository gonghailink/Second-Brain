import unittest

from wire_close16 import WireClose16


class WireClose16Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose16()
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
        self.assertTrue(h["security14_wired"])
        self.assertTrue(h["pricing19_wired"])
        self.assertTrue(h["pricing18_wired"])  # 收口十五
        self.assertTrue(h["eco12_wired"])
        self.assertEqual(h["gen_close16_layers"],
                         ["security14", "pricing19"])
        inv = self.h("tok-user", "security", "closeout16_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(
            inv["result"]["sealed_re_review_verdict"], "待补")
        self.assertIs(self.w.security_sealed_re_review.sealed,
                      self.w.security_sealed_closure)
        self.assertIs(self.w.security_sealed_re_review.guard,
                      self.w.security_guard)
        self.assertIs(self.w.survival_oversight_review19.p,
                      self.w.survival_review_oversight)
        self.assertIs(self.w.survival_oversight_review19.ops,
                      self.w.survival_review_oversight.ops)

    def test_security14_report_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec14_sealed_re_review_report")
        self.assertTrue(rep["ok"], rep)
        self.assertEqual(rep["result"]["verdict"], "待补")
        self.assertTrue(rep["result"]["hash"])
        for action, payload in (
                ("sec14_review_reverify_sealed_again",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec14_review_disposition_sealed_again",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec14_review_escalation_sealed_again",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec14_review_handover_sealed_again",
                 {"pack_hash": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)
        user_rev = self.h(
            "tok-user", "security",
            "sec14_review_reverify_sealed_again",
            {"key": "none", "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])

    def test_pricing19_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p19_oversight_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p19_completion_review_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc = self.h("tok-user", "pricing",
                     "p19_escalation_oversight_status")
        self.assertTrue(esc["ok"], esc)
        for action, payload in (
                ("p19_review_completion_oversight",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p19_review_dispute_oversight",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p19_review_extension_oversight",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p19_review_annual_oversight",
                 {"evidence_hash": "e" * 16}),
                ("p19_oversee_escalation_review",
                 {"pid": "none", "evidence_hash": "e" * 16}),
                ("p19_review_sla_oversight",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_pricing_fail_closed_security_exempt(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-user", "pricing",
                        "p19_oversight_review_pack",
                        {"today": "2026-12-20", "month": "2026-12"})
        self.assertFalse(denied["ok"], denied)
        inv = self.h("tok-user", "security", "closeout16_inventory")
        self.assertTrue(inv["ok"], inv)  # security 豁免前置闸
        self.assertTrue(inv["result"]["security_enforce"])
        rep = self.h("tok-user", "security",
                     "sec14_sealed_re_review_report")
        self.assertTrue(rep["ok"], rep)

    def test_checkpoint_audit_drain_verify(self):
        for organ, action in (("security", "sec14_checkpoint"),
                              ("pricing", "p19_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("security", "sec14_audit_drain"),
                              ("pricing", "p19_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        v = self.h("tok-admin", "pricing", "p19_verify")
        self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "security",
                     "sec14_review_reverify_sealed_again",
                     {"key": "none", "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay(self):
        first = self.h("tok-user", "pricing",
                       "p19_oversight_review_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-user", "pricing",
                       "p19_oversight_review_pack",
                       {"today": "2026-12-20", "month": "2026-12"},
                       idem="pack-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(first["result"]["pack_hash"],
                         again["result"]["pack_hash"])


if __name__ == "__main__":
    unittest.main()
