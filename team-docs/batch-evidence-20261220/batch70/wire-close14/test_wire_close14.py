import unittest

from wire_close14 import WireClose14


class WireClose14Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose14()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin"),
                                 ("tok-fourth", "dave", "admin"),
                                 ("tok-fifth", "erin", "admin"),
                                 ("tok-sixth", "frank", "admin"),
                                 ("tok-seventh", "grace", "admin")):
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
        self.assertTrue(h["security13_wired"])
        self.assertTrue(h["pricing17_wired"])
        self.assertTrue(h["eco11_wired"])
        self.assertTrue(h["security12_wired"])  # 收口十三
        self.assertTrue(h["eco10_wired"])
        self.assertEqual(h["gen_close14_layers"],
                         ["security13", "pricing17",
                          "eco-service11"])
        inv = self.h("tok-user", "security", "closeout14_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_sealed_closure.final,
                      self.w.security_final_closure)
        self.assertIs(self.w.security_sealed_closure.core,
                      self.w.security)
        self.assertIs(
            self.w.survival_closure_oversight_review.y,
            self.w.survival_closure_oversight)
        self.assertIs(
            self.w.eco_closure_supervision_review
            .closure_supervision,
            self.w.eco_closure_supervision)
        self.assertIs(
            self.w.eco_closure_supervision_review.bridge,
            self.w.eco_closure_supervision.bridge)

    def _handover_chain_to_sec12(self):
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": []})
        self.assertTrue(rec["ok"], rec)
        pack = self.h("tok-user", "security",
                      "oversight_patrol_pack")
        ph = pack["result"]["hash"]
        for tok, action in (
                ("tok-admin", "oversight_sign_patrol_handover"),
                ("tok-third", "supervision_acknowledge_handover"),
                ("tok-plat", "closure_supervise_handover_ack"),
                ("tok-fourth", "sec10_review_handover_supervision"),
                ("tok-fifth", "sec11_review_handover_closure"),
                ("tok-sixth", "sec12_review_handover_final")):
            payload = {"pack_hash": ph, "evidence_hash": "e" * 16}
            if action == "oversight_sign_patrol_handover":
                payload = {"pack_hash": ph, "receiver": "carol"}
            r = self.h(tok, "security", action, payload)
            self.assertTrue(r["ok"], (action, r))
        return ph

    def test_handover_sealed_review_seventh_person(self):
        ph = self._handover_chain_to_sec12()
        for tok in ("tok-admin", "tok-third", "tok-plat",
                    "tok-fourth", "tok-fifth", "tok-sixth"):
            bad = self.h(tok, "security",
                         "sec13_review_handover_sealed",
                         {"pack_hash": ph,
                          "evidence_hash": "e" * 16,
                          "actor": "mallory"})
            self.assertFalse(bad["ok"], tok)
            self.h("tok-user", "security", "closeout14_inventory")
        ok = self.h("tok-seventh", "security",
                    "sec13_review_handover_sealed",
                    {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["record"]["actor"], "grace")
        self.assertFalse(ok["result"]["record"]["auto_claim"])
        dup = self.h("tok-seventh", "security",
                     "sec13_review_handover_sealed",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertFalse(dup["ok"])
        rep = self.h("tok-user", "security",
                     "sec13_sealed_closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "过")

    def test_sec13_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec13_sealed_closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "待补")
        self.assertTrue(rep["result"]["hash"])
        for action, payload in (
                ("sec13_review_reverify_sealed",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec13_review_disposition_sealed",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec13_review_escalation_sealed",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec13_review_handover_sealed",
                 {"pack_hash": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def _eco_scan_chain_to_eco10(self):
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
                 "eco10_review_scan_closure_supervision")):
            r = self.h(tok, "eco_service", action,
                       {"index": 0, "evidence_hash": "e" * 16})
            self.assertTrue(r["ok"], (action, r))

    def test_eco11_scan_supervise_seventh_person(self):
        self._eco_scan_chain_to_eco10()
        un = self.h("tok-user", "eco_service",
                    "eco11_unsupervised_scan_closure_reviews")
        self.assertEqual(len(un["result"]["unsupervised"]), 1)
        for tok in ("tok-admin", "tok-plat", "tok-third",
                    "tok-fourth", "tok-fifth", "tok-sixth"):
            bad = self.h(
                tok, "eco_service",
                "eco11_supervise_scan_closure_review",
                {"index": 0, "evidence_hash": "e" * 16,
                 "supervisor": "mallory"})
            self.assertFalse(bad["ok"], tok)
            self.h("tok-user", "eco_service",
                   "eco11_unsupervised_scan_closure_reviews")
        ok = self.h("tok-seventh", "eco_service",
                    "eco11_supervise_scan_closure_review",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["supervisor"], "grace")
        self.assertTrue(ok["result"]["late"])  # 监督不洗白
        self.assertEqual(ok["result"]["late_seconds"], 3600)
        un2 = self.h("tok-user", "eco_service",
                     "eco11_unsupervised_scan_closure_reviews")
        self.assertEqual(un2["result"]["unsupervised"], [])
        user_rev = self.h(
            "tok-user", "eco_service",
            "eco11_supervise_scan_closure_review",
            {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])

    def test_eco11_pack_amount_none_pending_honest(self):
        pack = self.h("tok-user", "eco_service",
                      "eco11_closure_supervision_review_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        for action, payload in (
                ("eco11_review_dispute_supervision",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco11_review_escalation_supervision",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco11_review_extension_supervision",
                 {"extension_id": "x-none",
                  "evidence_hash": "e" * 16}),
                ("eco11_supervise_amount_closure_review",
                 {"decision_id": "d-none",
                  "evidence_hash": "e" * 16}),
                ("eco11_supervise_handover_closure_review",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing17_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p17_oversight_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p17_completion_review_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        esc_status = self.h("tok-user", "pricing",
                            "p17_escalation_oversight_status")
        self.assertTrue(esc_status["ok"], esc_status)
        for action, payload in (
                ("p17_review_completion_oversight",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p17_review_dispute_oversight",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p17_review_extension_oversight",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p17_review_annual_oversight",
                 {"evidence_hash": "e" * 16}),
                ("p17_oversee_escalation_review",
                 {"pid": "none", "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service",
                 "eco11_unsupervised_scan_closure_reviews", {}),
                ("pricing", "p17_oversight_review_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        ok = self.h("tok-user", "security",
                    "sec13_sealed_closure_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)  # security 豁免前置闸
        inv = self.h("tok-user", "security", "closeout14_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "sec13_checkpoint"),
                ("pricing", "p17_checkpoint"),
                ("eco_service", "eco11_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "sec13_audit_drain"),
                ("pricing", "p17_audit_drain"),
                ("eco_service", "eco11_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p17_verify"),
                              ("eco_service", "eco11_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco11_supervise_scan_closure_review",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "dummy-not-a-real-key"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay_no_double_supervise(self):
        self._eco_scan_chain_to_eco10()
        first = self.h("tok-seventh", "eco_service",
                       "eco11_supervise_scan_closure_review",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="sup-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-seventh", "eco_service",
                       "eco11_supervise_scan_closure_review",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="sup-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(
            len(self.w.eco_closure_supervision_review
                .scan_supervisions), 1)


if __name__ == "__main__":
    unittest.main()
