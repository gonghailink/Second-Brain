import unittest

from wire_close10 import WireClose10


class WireClose10Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose10()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin")):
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
        self.assertTrue(h["security_closure_wired"])
        self.assertTrue(h["eco_oversight_wired"])
        self.assertTrue(h["security_supervision_wired"])  # 收口九
        self.assertTrue(h["eco_supervision_wired"])
        self.assertEqual(h["gen_close10_layers"],
                         ["security9", "eco-service7"])
        inv = self.h("tok-user", "security", "closeout10_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_closure.supervision,
                      self.w.security_supervision)
        self.assertIs(self.w.security_closure.core, self.w.security)
        self.assertIs(self.w.eco_oversight.supervision,
                      self.w.eco_supervision)
        self.assertIs(self.w.eco_oversight.bridge,
                      self.w.eco_supervision.bridge)

    def test_handover_ack_supervision_third_person(self):
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": []})
        self.assertTrue(rec["ok"], rec)
        pack = self.h("tok-user", "security",
                      "oversight_patrol_pack")
        self.assertEqual(pack["result"]["verdict"], "过")
        sign = self.h("tok-admin", "security",
                      "oversight_sign_patrol_handover",
                      {"pack_hash": pack["result"]["hash"],
                       "receiver": "carol"})
        self.assertTrue(sign["ok"], sign)
        # 无交接确认记录不可监督
        early = self.h("tok-plat", "security",
                       "closure_supervise_handover_ack",
                       {"pack_hash": pack["result"]["hash"],
                        "evidence_hash": "e" * 16})
        self.assertFalse(early["ok"])
        ack = self.h("tok-third", "security",
                     "supervision_acknowledge_handover",
                     {"pack_hash": pack["result"]["hash"],
                      "evidence_hash": "e" * 16})
        self.assertTrue(ack["ok"], ack)
        # 交出人/接手人不可监督, 须第三人
        for tok in ("tok-admin", "tok-third"):
            bad = self.h(tok, "security",
                         "closure_supervise_handover_ack",
                         {"pack_hash": pack["result"]["hash"],
                          "evidence_hash": "e" * 16,
                          "actor": "mallory"})
            self.assertFalse(bad["ok"], tok)
        ok = self.h("tok-plat", "security",
                    "closure_supervise_handover_ack",
                    {"pack_hash": pack["result"]["hash"],
                     "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["record"]["actor"], "platform")
        self.assertFalse(ok["result"]["record"]["auto_claim"])
        dup = self.h("tok-plat", "security",
                     "closure_supervise_handover_ack",
                     {"pack_hash": pack["result"]["hash"],
                      "evidence_hash": "e" * 16})
        self.assertFalse(dup["ok"])  # 不重复登记
        rep = self.h("tok-user", "security", "closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "过")

    def test_closure_pending_honest(self):
        rep = self.h("tok-user", "security", "closure_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "待补")
        self.assertTrue(rep["result"]["hash"])
        # 无再验证/处置复核/升级记录不可监督冒充
        for action, payload in (
                ("closure_review_reverification",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("closure_supervise_disposition",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("closure_supervise_escalation",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_eco7_scan_supervision_third_person(self):
        rec = self.h("tok-admin", "eco_service",
                     "eco5_record_scan_completion",
                     {"evidence_hash": "e" * 16,
                      "interval_seconds": 3600,
                      "last_scan_ts": 1000, "scanned_ts": 8200})
        self.assertTrue(rec["ok"], rec)
        rev = self.h("tok-plat", "eco_service",
                     "eco6_review_scan_completion",
                     {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(rev["ok"], rev)
        un = self.h("tok-user", "eco_service",
                    "eco7_unsupervised_late_scans")
        self.assertEqual(len(un["result"]["unsupervised"]), 1)
        # 登记人/复核人不可监督, 须第三人
        for tok in ("tok-admin", "tok-plat"):
            bad = self.h(tok, "eco_service",
                         "eco7_supervise_scan_review",
                         {"index": 0, "evidence_hash": "e" * 16,
                          "supervisor": "mallory"})
            self.assertFalse(bad["ok"], tok)
        ok = self.h("tok-third", "eco_service",
                    "eco7_supervise_scan_review",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["supervisor"], "carol")
        self.assertTrue(ok["result"]["late"])  # 监督不洗白
        self.assertEqual(ok["result"]["late_seconds"], 3600)
        un2 = self.h("tok-user", "eco_service",
                     "eco7_unsupervised_late_scans")
        self.assertEqual(un2["result"]["unsupervised"], [])
        user_sup = self.h("tok-user", "eco_service",
                          "eco7_supervise_scan_review",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_sup["ok"])  # 仅 admin/platform

    def test_eco7_pack_amount_none_pending_honest(self):
        pack = self.h("tok-user", "eco_service",
                      "eco7_oversight_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        # 无已处置争议/已复核金额跟踪/已复核交接不可监督
        for action, payload in (
                ("eco7_review_dispute_resolution",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco7_supervise_amount_review",
                 {"decision_id": "d-none",
                  "evidence_hash": "e" * 16}),
                ("eco7_supervise_handover_review",
                 {"index": 0, "evidence_hash": "e" * 16}),
                ("eco7_review_action_extension",
                 {"extension_id": "x-none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)
        # 无未关跟踪不可升级
        esc = self.h("tok-admin", "eco_service",
                     "eco7_escalate_retest_tracking",
                     {"proposal_id": "none"})
        self.assertFalse(esc["ok"])

    def test_enforce_gate_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-user", "eco_service",
                        "eco7_unsupervised_late_scans")
        self.assertFalse(denied["ok"], denied)
        ok = self.h("tok-user", "security", "closure_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)
        inv = self.h("tok-user", "security", "closeout10_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "closure_checkpoint"),
                ("eco_service", "eco7_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "closure_audit_drain"),
                ("eco_service", "eco7_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        v = self.h("tok-admin", "eco_service", "eco7_verify")
        self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco7_supervise_scan_review",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay_no_double_supervision(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16,
                "interval_seconds": 3600,
                "last_scan_ts": 1000, "scanned_ts": 8200})
        self.h("tok-plat", "eco_service",
               "eco6_review_scan_completion",
               {"index": 0, "evidence_hash": "e" * 16})
        first = self.h("tok-third", "eco_service",
                       "eco7_supervise_scan_review",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="sup-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-third", "eco_service",
                       "eco7_supervise_scan_review",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="sup-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(len(self.w.eco_oversight
                             .scan_supervisions), 1)


if __name__ == "__main__":
    unittest.main()
