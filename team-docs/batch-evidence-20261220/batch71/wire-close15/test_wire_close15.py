import unittest

from wire_close15 import WireClose15


class WireClose15Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose15()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin"),
                                 ("tok-fourth", "dave", "admin"),
                                 ("tok-fifth", "erin", "admin"),
                                 ("tok-sixth", "frank", "admin"),
                                 ("tok-seventh", "grace", "admin"),
                                 ("tok-eighth", "heidi", "admin")):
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
        self.assertTrue(h["pricing18_wired"])
        self.assertTrue(h["eco12_wired"])
        self.assertTrue(h["pricing17_wired"])  # 收口十四
        self.assertTrue(h["eco11_wired"])
        self.assertEqual(h["gen_close15_layers"],
                         ["pricing18", "eco-service12"])
        inv = self.h("tok-user", "security", "closeout15_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.survival_review_oversight.z,
                      self.w.survival_closure_oversight_review)
        self.assertIs(
            self.w.eco_closure_supervision_review_supervision
            .closure_supervision_review,
            self.w.eco_closure_supervision_review)
        self.assertIs(
            self.w.eco_closure_supervision_review_supervision
            .bridge,
            self.w.eco_closure_supervision.bridge)

    def _eco_scan_chain_to_eco11(self):
        rec = self.h("tok-admin", "eco_service",
                     "eco5_record_scan_completion",
                     {"evidence_hash": "e" * 16,
                      "interval_seconds": 3600,
                      "last_scan_ts": 1000, "scanned_ts": 8200})
        self.assertTrue(rec["ok"], rec)
        for tok, action in (
                ("tok-plat", "eco6_review_scan_completion"),
                ("tok-third", "eco7_supervise_scan_review"),
                ("tok-fourth", "eco8_review_scan_supervision"),
                ("tok-fifth", "eco9_supervise_scan_closure"),
                ("tok-sixth",
                 "eco10_review_scan_closure_supervision"),
                ("tok-seventh",
                 "eco11_supervise_scan_closure_review")):
            r = self.h(tok, "eco_service", action,
                       {"index": 0, "evidence_hash": "e" * 16})
            self.assertTrue(r["ok"], (action, r))

    def test_eco12_scan_review_eighth_person(self):
        self._eco_scan_chain_to_eco11()
        un = self.h("tok-user", "eco_service",
                    "eco12_unreviewed_scan_supervisions")
        self.assertEqual(len(un["result"]["unreviewed"]), 1)
        for tok in ("tok-admin", "tok-plat", "tok-third",
                    "tok-fourth", "tok-fifth", "tok-sixth",
                    "tok-seventh"):
            bad = self.h(
                tok, "eco_service",
                "eco12_review_scan_supervision",
                {"index": 0, "evidence_hash": "e" * 16,
                 "reviewer": "mallory"})
            self.assertFalse(bad["ok"], tok)
            self.h("tok-user", "eco_service",
                   "eco12_unreviewed_scan_supervisions")
        ok = self.h("tok-eighth", "eco_service",
                    "eco12_review_scan_supervision",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewer"], "heidi")
        self.assertTrue(ok["result"]["late"])  # 复核不洗白
        self.assertEqual(ok["result"]["late_seconds"], 3600)
        un2 = self.h("tok-user", "eco_service",
                     "eco12_unreviewed_scan_supervisions")
        self.assertEqual(un2["result"]["unreviewed"], [])
        user_rev = self.h(
            "tok-user", "eco_service",
            "eco12_review_scan_supervision",
            {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])

    def test_eco12_pack_amount_none_pending_honest(self):
        pack = self.h(
            "tok-user", "eco_service",
            "eco12_closure_supervision_review_supervision_pack",
            {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        for action, payload in (
                ("eco12_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco12_supervise_escalation_review",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco12_supervise_extension_review",
                 {"extension_id": "x-none",
                  "evidence_hash": "e" * 16}),
                ("eco12_review_amount_supervision",
                 {"decision_id": "d-none",
                  "evidence_hash": "e" * 16}),
                ("eco12_review_handover_supervision",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing18_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p18_review_oversight_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p18_completion_oversight_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc_status = self.h("tok-user", "pricing",
                            "p18_escalation_review_status")
        self.assertTrue(esc_status["ok"], esc_status)
        for action, payload in (
                ("p18_oversee_completion_review",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p18_oversee_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p18_oversee_extension_review",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p18_oversee_annual_review",
                 {"evidence_hash": "e" * 16}),
                ("p18_review_escalation_oversight",
                 {"pid": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service",
                 "eco12_unreviewed_scan_supervisions", {}),
                ("pricing", "p18_review_oversight_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        inv = self.h("tok-user", "security", "closeout15_inventory")
        self.assertTrue(inv["ok"], inv)  # security 豁免前置闸
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (("pricing", "p18_checkpoint"),
                              ("eco_service", "eco12_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (("pricing", "p18_audit_drain"),
                              ("eco_service", "eco12_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p18_verify"),
                              ("eco_service", "eco12_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco12_review_scan_supervision",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay_no_double_review(self):
        self._eco_scan_chain_to_eco11()
        first = self.h("tok-eighth", "eco_service",
                       "eco12_review_scan_supervision",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="rev-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-eighth", "eco_service",
                       "eco12_review_scan_supervision",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="rev-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(
            len(self.w
                .eco_closure_supervision_review_supervision
                .scan_reviews), 1)


if __name__ == "__main__":
    unittest.main()
