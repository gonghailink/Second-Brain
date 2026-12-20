import time
import unittest

from wire_close7 import WireClose7


class WireClose7Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose7()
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

    def _ready(self):
        app = self.h("tok-admin", "security", "propose_policy",
                     {"organ": "pricing",
                      "target_action": "close_month",
                      "roles": ["user", "admin", "platform"]})
        self.h("tok-plat", "security", "approve_policy",
               {"proposal_id": app["result"]["proposal_id"]})
        prop = self.h("tok-admin", "security",
                      "gov_propose_threshold",
                      {"sla_warn": 900, "sla_breach": 3600,
                       "reason_hash": "r" * 16})
        self.h("tok-plat", "security", "gov_approve_threshold",
               {"proposal_id": prop["result"]["proposal_id"]})
        self.h("tok-admin", "security", "gov_apply_threshold",
               {"version": 1})
        d = self.h("tok-admin", "security", "gov_register_drill",
                   {"scope": "global", "plan_hash": "p" * 16})
        self.h("tok-plat", "security", "gov_review_drill",
               {"drill_id": d["result"]["drill_id"], "result": "过",
                "evidence_hash": "e" * 16})

    def _open_close_enforce(self):
        self._ready()
        self.h("tok-admin", "security", "close_request_enforce",
               {"evidence_hash": "e" * 16,
                "expected": ["pricing:close_month"]})
        ok = self.h("tok-plat", "security",
                    "close_approve_enforce")
        self.assertEqual(ok["result"]["state"], "on")

    def test_health_inventory_shared_ledger(self):
        h = self.w.health()
        self.assertTrue(h["security_guard_wired"])
        self.assertTrue(h["pricing9_wired"])
        self.assertTrue(h["pricing10_wired"])
        self.assertTrue(h["pricing11_wired"])
        self.assertTrue(h["security_assurance_wired"])  # 收口六不破
        self.assertEqual(h["gen_close7_layers"],
                         ["security6", "pricing9", "pricing10",
                          "pricing11"])
        inv = self.h("tok-user", "security", "closeout7_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertIs(self.w.security_guard.assurance,
                      self.w.security_assurance)
        self.assertIs(self.w.security_guard.core, self.w.security)
        self.assertIs(self.w.survival_closeout.g,
                      self.w.survival_governance)
        self.assertIs(self.w.survival_rhythm.c,
                      self.w.survival_closeout)
        self.assertIs(self.w.survival_assurance.r,
                      self.w.survival_rhythm)
        self.assertIs(self.w.survival_assurance.ops,
                      self.w.survival_ops)

    def test_deviation_flow_drift_blocks_resolve(self):
        self._open_close_enforce()
        self.h("tok-admin", "security", "set_freeze",
               {"frozen": True})
        wd = self.h("tok-user", "security", "assure_watchdog",
                    {"expected": ["pricing:close_month"]})
        self.assertEqual(wd["result"]["verdict"], "不过")
        key = next(iter(self.w.security_assurance.deviations))
        claim = self.h("tok-admin", "security",
                       "guard_claim_deviation",
                       {"key": key, "claimer": "mallory"})
        self.assertTrue(claim["ok"], claim)
        self.assertEqual(claim["result"]["claimer"], "boss")
        steal = self.h("tok-plat", "security",
                       "guard_claim_deviation", {"key": key})
        self.assertFalse(steal["ok"])  # 已被他人认领
        same = self.h("tok-admin", "security",
                      "guard_resolve_deviation",
                      {"key": key, "evidence_hash": "e" * 16,
                       "expected": ["pricing:close_month"]})
        self.assertFalse(same["ok"])  # 处置须异于认领人
        blocked = self.h("tok-plat", "security",
                         "guard_resolve_deviation",
                         {"key": key, "evidence_hash": "e" * 16,
                          "expected": ["pricing:close_month"]})
        self.assertEqual(blocked["result"]["verdict"], "不过")
        self.h("tok-admin", "security", "set_freeze",
               {"frozen": False})
        ok = self.h("tok-plat", "security",
                    "guard_resolve_deviation",
                    {"key": key, "evidence_hash": "e" * 16,
                     "expected": ["pricing:close_month"]})
        self.assertEqual(ok["result"]["verdict"], "过", ok)
        opened = self.h("tok-user", "security",
                        "guard_open_deviations")
        self.assertEqual(opened["result"]["unresolved"], 0)

    def test_patrol_recheck_report(self):
        cad = self.h("tok-user", "security",
                     "guard_patrol_cadence", {})
        self.assertEqual(cad["result"]["verdict"], "待补")
        rec = self.h("tok-admin", "security", "guard_record_patrol",
                     {"expected": ["pricing:close_month"]})
        self.assertTrue(rec["ok"], rec)
        self.assertEqual(rec["result"]["patroller"], "boss")
        cad2 = self.h("tok-user", "security",
                      "guard_patrol_cadence",
                      {"interval_hours": 24})
        self.assertEqual(cad2["result"]["verdict"], "过")
        recheck = self.h("tok-user", "security",
                         "guard_wiring_recheck",
                         {"interval_days": 30})
        self.assertEqual(recheck["result"]["verdict"], "待补")
        rep = self.h("tok-user", "security", "guard_report",
                     {"interval_days": 30, "interval_hours": 24})
        self.assertTrue(rep["result"]["hash"])
        user_claim = self.h("tok-user", "security",
                            "guard_record_patrol", {})
        self.assertFalse(user_claim["ok"])  # 仅 admin/platform

    def test_extension_governance(self):
        # 复盘行动项经收口六登记, 延期经收口七双人批
        inc = self.w.security.evaluate(
            "mallory", "user", "pricing", "refund")["incident"]
        iid = inc["incident_id"]
        self.w.security.claim_incident(iid, "boss")
        self.w.security.close_incident(iid, "boss", "ev-close")
        self.w.security_close.postmortem(iid, "platform", "ev-pm")
        act = self.h("tok-plat", "security", "assure_add_action",
                     {"incident_id": iid, "action_owner": "boss",
                      "due_at": time.time() - 86400,
                      "title_hash": "t" * 16})
        self.assertTrue(act["ok"], act)
        aid = act["result"]["action_id"]
        prop = self.h("tok-admin", "security",
                      "guard_propose_extension",
                      {"action_id": aid,
                       "new_due_at": time.time() + 86400,
                       "reason_hash": "r" * 16})
        self.assertTrue(prop["ok"], prop)
        ext = prop["result"]["extension"]
        self.assertTrue(ext["was_overdue"])  # 逾期史不洗白
        self.assertEqual(ext["proposer"], "boss")
        owner_approve = self.h(
            "tok-admin", "security", "guard_approve_extension",
            {"extension_id": ext["extension_id"]})
        self.assertFalse(owner_approve["ok"])  # 异于提案人与负责人
        ok = self.h("tok-third", "security",
                    "guard_approve_extension",
                    {"extension_id": ext["extension_id"]})
        self.assertEqual(ok["result"]["verdict"], "过", ok)

    def test_pricing9_readiness_and_pack(self):
        ready = self.h("tok-user", "pricing",
                       "p9_close_readiness",
                       {"month": "2026-12", "today": "2026-12-20"})
        self.assertTrue(ready["ok"], ready)
        self.assertEqual(ready["result"]["verdict"], "待补")
        cap = self.h("tok-user", "pricing", "p9_capacity_budget",
                     {})
        self.assertEqual(cap["result"]["verdict"], "待补")
        pack = self.h("tok-user", "pricing",
                      "p9_transparency_pack",
                      {"month": "2026-12", "today": "2026-12-20"})
        self.assertTrue(pack["result"]["pack_hash"])
        self.assertTrue(pack["result"]["amounts_are_suggestions"])
        user_write = self.h("tok-user", "pricing",
                            "p9_sign_annual", {"year": "2026"})
        self.assertFalse(user_write["ok"])

    def test_pricing9_swap_third_person(self):
        self.h("tok-admin", "pricing", "register_duty")
        self.h("tok-plat", "pricing", "register_duty")
        shift = self.h("tok-admin", "pricing", "add_shift",
                       {"start": "2026-12-21T09:00",
                        "end": "2026-12-21T17:00"})
        self.assertTrue(shift["ok"], shift)
        swap = self.h("tok-admin", "pricing", "p9_request_swap",
                      {"swap_person": "boss",
                       "replacement": "platform",
                       "start": "2026-12-21T09:00",
                       "end": "2026-12-21T17:00",
                       "reason_hash": "r" * 16})
        self.assertTrue(swap["ok"], swap)
        sid = swap["result"]["sid"]
        self_approve = self.h("tok-admin", "pricing",
                              "p9_approve_swap", {"sid": sid})
        self.assertFalse(self_approve["ok"])  # 双方自批拒
        ok = self.h("tok-third", "pricing", "p9_approve_swap",
                    {"sid": sid})
        self.assertEqual(ok["result"]["status"], "approved", ok)
        self.assertEqual(ok["result"]["approved_by"], "carol")

    def test_pricing10_sla_and_publish_blocked(self):
        plan = self.h("tok-user", "pricing", "p10_rhythm_plan",
                      {"month": "2026-12"})
        self.assertFalse(plan["result"]["cron_mounted"])
        prop = self.h("tok-admin", "pricing", "p10_propose_sla",
                      {"warn_days": 1, "breach_days": 3,
                       "reason_hash": "r" * 16})
        pid = prop["result"]["pid"]
        self.assertEqual(prop["result"]["proposed_by"], "boss")
        self_approve = self.h("tok-admin", "pricing",
                              "p10_approve_sla", {"pid": pid})
        self.assertFalse(self_approve["ok"])
        self.h("tok-plat", "pricing", "p10_approve_sla",
               {"pid": pid})
        applied = self.h("tok-admin", "pricing", "p10_apply_sla",
                         {"pid": pid})
        self.assertEqual(applied["result"]["warn_days"], 1)
        pub = self.h("tok-admin", "pricing",
                     "p10_request_publish",
                     {"month": "2026-12", "today": "2026-12-20"})
        self.assertEqual(pub["result"]["status"], "blocked")
        sign = self.h("tok-plat", "pricing", "p10_sign_publish",
                      {"month": "2026-12", "today": "2026-12-20"})
        self.assertFalse(sign["ok"])  # 三门未齐发布闸拒绝

    def test_pricing10_handover_double_sign(self):
        pack = self.h("tok-admin", "pricing", "p9_handover_pack",
                      {"today": "2026-12-20"})
        self.assertTrue(pack["ok"], pack)
        reg = self.h("tok-admin", "pricing",
                     "p10_register_handover",
                     {"pack": pack["result"]})
        self.assertTrue(reg["ok"], reg)
        hid = reg["result"]["hid"]
        self.assertEqual(reg["result"]["registered_by"], "boss")
        self.h("tok-admin", "pricing", "p10_sign_handover",
               {"hid": hid})
        again = self.h("tok-admin", "pricing",
                       "p10_sign_handover", {"hid": hid})
        self.assertFalse(again["ok"])  # 同人不可双签
        ok = self.h("tok-plat", "pricing", "p10_sign_handover",
                    {"hid": hid})
        self.assertEqual(ok["result"]["status"], "signed")

    def test_pricing11_completion_and_pack(self):
        done = self.h("tok-admin", "pricing",
                      "p11_register_completion",
                      {"month": "2026-12", "task": "close_archive",
                       "today": "2027-01-05",
                       "evidence_hash": "e" * 16,
                       "actor": "mallory"})
        self.assertTrue(done["ok"], done)
        self.assertEqual(done["result"]["registered_by"], "boss")
        self.assertTrue(done["result"]["late"])  # 逾期不洗白
        st = self.h("tok-user", "pricing", "p11_rhythm_status",
                    {"month": "2026-12", "today": "2027-01-05"})
        self.assertIn("close_archive", st["result"]["late_done"])
        pack = self.h("tok-user", "pricing", "p11_assurance_pack",
                      {"today": "2026-12-20", "month": "2026-12"})
        self.assertEqual(pack["result"]["verdict"], "待补")
        self.assertTrue(pack["result"]["pack_hash"])

    def test_pricing11_action_item_and_sla_review(self):
        item = self.h("tok-admin", "pricing",
                      "p11_add_action_item",
                      {"action_owner": "boss", "due": "2026-12-21",
                       "title_hash": "t" * 16})
        self.assertTrue(item["ok"], item)
        aid = item["result"]["aid"]
        self_accept = self.h("tok-admin", "pricing",
                             "p11_accept_action_item",
                             {"aid": aid,
                              "evidence_hash": "e" * 16})
        self.assertFalse(self_accept["ok"])  # 验收异于负责人
        ok = self.h("tok-plat", "pricing",
                    "p11_accept_action_item",
                    {"aid": aid, "evidence_hash": "e" * 16})
        self.assertEqual(ok["result"]["status"], "accepted")
        before = self.h("tok-user", "pricing",
                        "p11_sla_review_status",
                        {"today": "2026-12-20"})
        self.assertEqual(before["result"]["verdict"], "待补")
        self.h("tok-admin", "pricing",
               "p11_register_sla_review_cycle",
               {"period_days": 30, "last_reviewed": "2026-12-20"})
        after = self.h("tok-user", "pricing",
                       "p11_sla_review_status",
                       {"today": "2026-12-21"})
        self.assertEqual(after["result"]["verdict"], "过")

    def test_enforce_gate_pricing_fail_closed_guard_exempt(self):
        self._open_close_enforce()
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        # pricing 无生效政策 fail-closed, security guard 豁免可达
        denied = self.h("tok-user", "pricing",
                        "p10_rhythm_plan", {"month": "2026-12"})
        self.assertFalse(denied["ok"], denied)
        guard = self.h("tok-user", "security",
                       "guard_open_deviations")
        self.assertTrue(guard["ok"], guard)

    def test_secret_reject_idem_and_drain(self):
        bad = self.h("tok-admin", "pricing",
                     "p11_register_completion",
                     {"month": "2026-12", "task": "dual_sign",
                      "today": "2026-12-20",
                      "evidence_hash": "e" * 16,
                      "api_key": "synthetic-test-value"})
        self.assertFalse(bad["ok"])  # 秘钥值信封面拒
        env = {"month": "2026-12", "task": "dual_sign",
               "today": "2026-12-20", "evidence_hash": "e" * 16}
        first = self.h("tok-admin", "pricing",
                       "p11_register_completion", env, idem="k1")
        second = self.h("tok-admin", "pricing",
                        "p11_register_completion", env, idem="k1")
        self.assertTrue(first["ok"] and second["ok"])
        self.assertEqual(first["result"], second["result"])
        self.assertEqual(len(self.w.survival_assurance.completions),
                         1)
        drain = self.h("tok-admin", "pricing", "p11_audit_drain",
                       {"cursor": 0})
        self.assertTrue(drain["result"]["rows"])
        again = self.h("tok-admin", "pricing", "p11_audit_drain",
                       {"cursor": drain["result"]["cursor"]})
        self.assertEqual(again["result"]["rows"], [])
        verify = self.h("tok-admin", "pricing", "p11_verify")
        self.assertTrue(verify["result"]["verify"])


if __name__ == "__main__":
    unittest.main()
