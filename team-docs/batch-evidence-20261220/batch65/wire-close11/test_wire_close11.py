import unittest

from wire_close11 import WireClose11


class WireClose11Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose11()
        for tok, actor, role in (("tok-user", "alice", "user"),
                                 ("tok-admin", "boss", "admin"),
                                 ("tok-plat", "platform", "platform"),
                                 ("tok-third", "carol", "admin"),
                                 ("tok-fourth", "dave", "admin")):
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
        self.assertTrue(h["security10_wired"])
        self.assertTrue(h["pricing14_wired"])
        self.assertTrue(h["eco8_wired"])
        self.assertTrue(h["security_closure_wired"])  # 收口十
        self.assertTrue(h["eco_oversight_wired"])
        self.assertEqual(h["gen_close11_layers"],
                         ["security10", "pricing14", "eco-service8"])
        inv = self.h("tok-user", "security", "closeout11_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_closure_review.closure,
                      self.w.security_closure)
        self.assertIs(self.w.security_closure_review.core,
                      self.w.security)
        self.assertIs(self.w.survival_oversight_review.o,
                      self.w.survival_oversight)
        self.assertIs(self.w.eco_oversight_review.oversight,
                      self.w.eco_oversight)
        self.assertIs(self.w.eco_oversight_review.bridge,
                      self.w.eco_oversight.bridge)

    def test_handover_supervision_review_fourth_person(self):
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": []})
        self.assertTrue(rec["ok"], rec)
        pack = self.h("tok-user", "security",
                      "oversight_patrol_pack")
        ph = pack["result"]["hash"]
        sign = self.h("tok-admin", "security",
                      "oversight_sign_patrol_handover",
                      {"pack_hash": ph, "receiver": "carol"})
        self.assertTrue(sign["ok"], sign)
        ack = self.h("tok-third", "security",
                     "supervision_acknowledge_handover",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(ack["ok"], ack)
        # 无监督记录不可复核冒充
        early = self.h("tok-fourth", "security",
                       "sec10_review_handover_supervision",
                       {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertFalse(early["ok"])
        sup = self.h("tok-plat", "security",
                     "closure_supervise_handover_ack",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(sup["ok"], sup)
        # 交出人/接手人/监督人不可复核, 须第四人
        for tok in ("tok-admin", "tok-third", "tok-plat"):
            bad = self.h(tok, "security",
                         "sec10_review_handover_supervision",
                         {"pack_hash": ph,
                          "evidence_hash": "e" * 16,
                          "actor": "mallory"})
            self.assertFalse(bad["ok"], tok)
            # 成功读重置熔断计数(连续失败熔断承收口一)
            self.h("tok-user", "security", "closeout11_inventory")
        ok = self.h("tok-fourth", "security",
                    "sec10_review_handover_supervision",
                    {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["record"]["actor"], "dave")
        self.assertFalse(ok["result"]["record"]["auto_claim"])
        dup = self.h("tok-fourth", "security",
                     "sec10_review_handover_supervision",
                     {"pack_hash": ph, "evidence_hash": "e" * 16})
        self.assertFalse(dup["ok"])  # 不重复登记
        rep = self.h("tok-user", "security",
                     "sec10_closure_review_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "过")

    def test_sec10_pending_honest(self):
        rep = self.h("tok-user", "security",
                     "sec10_closure_review_report",
                     {"interval_days": 30})
        self.assertEqual(rep["result"]["verdict"], "待补")
        self.assertTrue(rep["result"]["hash"])
        for action, payload in (
                ("sec10_review_reverify_review",
                 {"key": "none", "evidence_hash": "e" * 16}),
                ("sec10_review_disposition_supervision",
                 {"disposition_id": "none",
                  "evidence_hash": "e" * 16}),
                ("sec10_review_escalation_supervision",
                 {"followup_id": "none",
                  "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "security", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_eco8_scan_supervision_review_fourth_person(self):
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
        sup = self.h("tok-third", "eco_service",
                     "eco7_supervise_scan_review",
                     {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(sup["ok"], sup)
        un = self.h("tok-user", "eco_service",
                    "eco8_unreviewed_scan_supervisions")
        self.assertEqual(len(un["result"]["unreviewed"]), 1)
        # 登记人/复核人/监督人不可复核, 须第四人
        for tok in ("tok-admin", "tok-plat", "tok-third"):
            bad = self.h(tok, "eco_service",
                         "eco8_review_scan_supervision",
                         {"index": 0, "evidence_hash": "e" * 16,
                          "reviewer": "mallory"})
            self.assertFalse(bad["ok"], tok)
            self.h("tok-user", "eco_service",
                   "eco8_unreviewed_scan_supervisions")
        ok = self.h("tok-fourth", "eco_service",
                    "eco8_review_scan_supervision",
                    {"index": 0, "evidence_hash": "e" * 16})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewer"], "dave")
        self.assertTrue(ok["result"]["late"])  # 复核不洗白
        self.assertEqual(ok["result"]["late_seconds"], 3600)
        un2 = self.h("tok-user", "eco_service",
                     "eco8_unreviewed_scan_supervisions")
        self.assertEqual(un2["result"]["unreviewed"], [])
        user_rev = self.h("tok-user", "eco_service",
                          "eco8_review_scan_supervision",
                          {"index": 0, "evidence_hash": "e" * 16})
        self.assertFalse(user_rev["ok"])  # 仅 admin/platform

    def test_eco8_pack_amount_none_pending_honest(self):
        pack = self.h("tok-user", "eco_service",
                      "eco8_oversight_review_pack", {})
        self.assertTrue(pack["ok"], pack)
        self.assertIsNone(pack["result"]["amount"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["ai_final_penalty"])
        for action, payload in (
                ("eco8_supervise_dispute_review",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("eco8_supervise_escalation_confirmation",
                 {"proposal_id": "none",
                  "evidence_hash": "e" * 16}),
                ("eco8_supervise_extension_review",
                 {"extension_id": "x-none",
                  "evidence_hash": "e" * 16}),
                ("eco8_review_amount_supervision",
                 {"decision_id": "d-none",
                  "evidence_hash": "e" * 16}),
                ("eco8_review_handover_supervision",
                 {"index": 0, "evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "eco_service", action, payload)
            self.assertFalse(bad["ok"], action)

    def test_pricing14_pack_pending_honest(self):
        pack = self.h("tok-user", "pricing",
                      "p14_oversight_review_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertTrue(pack["ok"], pack)
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        self.assertFalse(pack["result"]["ai_final_money"])
        self.assertFalse(pack["result"]["cron_mounted"])
        status = self.h("tok-user", "pricing",
                        "p14_completion_review_status",
                        {"month": "2026-12"})
        self.assertTrue(status["ok"], status)
        # 无已监督完成/争议/年度不可复核冒充
        for action, payload in (
                ("p14_review_completion_oversight",
                 {"month": "2026-12", "task": "none",
                  "evidence_hash": "e" * 16}),
                ("p14_review_dispute_oversight",
                 {"month": "2026-12", "evidence_hash": "e" * 16}),
                ("p14_review_extension_oversight",
                 {"eid": "x-none", "evidence_hash": "e" * 16}),
                ("p14_oversee_annual_done",
                 {"evidence_hash": "e" * 16})):
            bad = self.h("tok-admin", "pricing", action, payload)
            self.assertFalse(bad["ok"], action)
        # 无未关跟踪不可升级
        esc = self.h("tok-admin", "pricing",
                     "p14_escalate_retest_tracking",
                     {"pid": "none", "today": "2026-12-20"})
        self.assertFalse(esc["ok"])

    def test_enforce_gate_pricing_eco_fail_closed(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        for organ, action, payload in (
                ("eco_service", "eco8_unreviewed_scan_supervisions",
                 {}),
                ("pricing", "p14_oversight_review_pack",
                 {"today": "2026-12-20", "month": "2026-12"})):
            denied = self.h("tok-user", organ, action, payload)
            self.assertFalse(denied["ok"], (organ, denied))
        ok = self.h("tok-user", "security",
                    "sec10_closure_review_report",
                    {"interval_days": 30})
        self.assertTrue(ok["ok"], ok)  # security 豁免前置闸
        inv = self.h("tok-user", "security", "closeout11_inventory")
        self.assertTrue(inv["result"]["security_enforce"])

    def test_checkpoint_audit_drain_verify(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16})
        for organ, action in (
                ("security", "sec10_checkpoint"),
                ("pricing", "p14_checkpoint"),
                ("eco_service", "eco8_checkpoint")):
            cp = self.h("tok-admin", organ, action)
            self.assertTrue(cp["ok"], cp)
            self.assertTrue(cp["result"]["checkpoint"])
        for organ, action in (
                ("security", "sec10_audit_drain"),
                ("pricing", "p14_audit_drain"),
                ("eco_service", "eco8_audit_drain")):
            dr = self.h("tok-admin", organ, action, {"cursor": 0})
            self.assertTrue(dr["ok"], dr)
            self.assertIn("rows", dr["result"])
            self.assertIn("cursor", dr["result"])
        for organ, action in (("pricing", "p14_verify"),
                              ("eco_service", "eco8_verify")):
            v = self.h("tok-admin", organ, action)
            self.assertTrue(v["result"]["verify"], v)

    def test_secret_payload_rejected(self):
        bad = self.h("tok-admin", "eco_service",
                     "eco8_review_scan_supervision",
                     {"index": 0, "evidence_hash": "e" * 16,
                      "api_key": "<redacted>"})
        self.assertFalse(bad["ok"], bad)

    def test_idempotent_replay_no_double_review(self):
        self.h("tok-admin", "eco_service",
               "eco5_record_scan_completion",
               {"evidence_hash": "e" * 16,
                "interval_seconds": 3600,
                "last_scan_ts": 1000, "scanned_ts": 8200})
        self.h("tok-plat", "eco_service",
               "eco6_review_scan_completion",
               {"index": 0, "evidence_hash": "e" * 16})
        self.h("tok-third", "eco_service",
               "eco7_supervise_scan_review",
               {"index": 0, "evidence_hash": "e" * 16})
        first = self.h("tok-fourth", "eco_service",
                       "eco8_review_scan_supervision",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="rev-1")
        self.assertTrue(first["ok"], first)
        again = self.h("tok-fourth", "eco_service",
                       "eco8_review_scan_supervision",
                       {"index": 0, "evidence_hash": "e" * 16},
                       idem="rev-1")
        self.assertTrue(again["ok"], again)
        self.assertEqual(len(self.w.eco_oversight_review
                             .scan_reviews), 1)


if __name__ == "__main__":
    unittest.main()
