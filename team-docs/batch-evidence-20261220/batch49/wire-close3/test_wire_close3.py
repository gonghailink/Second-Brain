import unittest

from wire_close3 import WireClose3


class WireClose3Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose3()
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

    def test_health_inventory(self):
        h = self.w.health()
        self.assertTrue(h["eco_service_wired"])
        self.assertTrue(h["security_wired"])  # 收口二不破
        self.assertIn("pricing8", h["gen_close3_layers"])
        inv = self.h("tok-user", "security", "closeout3_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")

    def test_security_ops_coverage_and_duty(self):
        cov = self.h("tok-user", "security", "coverage",
                     {"expected": ["pricing:close_month"]})
        self.assertTrue(cov["ok"], cov)
        self.assertEqual(cov["result"]["verdict"], "待补")  # 未登记
        denied = self.h("tok-user", "security", "sec_add_human")
        self.assertFalse(denied["ok"])  # 运营面仅 admin/platform
        add = self.h("tok-admin", "security", "sec_add_human",
                     {"human": "mallory"})
        self.assertEqual(add["result"]["human"], "boss")  # 自报剥离
        shift = self.h("tok-admin", "security", "sec_add_shift",
                       {"start": 100, "end": 200})
        self.assertTrue(shift["ok"], shift)
        sug = self.h("tok-admin", "security", "sec_suggest",
                     {"now": 150})
        self.assertEqual(sug["result"]["assignee"], "boss")
        cal = self.h("tok-admin", "security", "calibration")
        self.assertEqual(cal["result"]["verdict"], "待补")  # 样本不足

    def test_security_ops_shared_ledger(self):
        # 政策经收口二登记, 覆盖盘点同账可见
        app = self.h("tok-admin", "security", "propose_policy",
                     {"organ": "pricing",
                      "target_action": "close_month",
                      "roles": ["user", "admin", "platform"]})
        pid = app["result"]["proposal_id"]
        self.h("tok-plat", "security", "approve_policy",
               {"proposal_id": pid})
        cov = self.h("tok-user", "security", "coverage",
                     {"expected": ["pricing:close_month"]})
        self.assertTrue(cov["result"]["enforce_ready"])

    def test_pricing78_chase_and_sign(self):
        denied = self.h("tok-user", "pricing", "sync_chase",
                        {"today": "2026-12-20"})
        self.assertFalse(denied["ok"])
        chase = self.h("tok-admin", "pricing", "sync_chase",
                       {"today": "2026-12-20"})
        self.assertTrue(chase["ok"], chase)
        self.assertGreaterEqual(len(chase["result"]), 1)
        cid = chase["result"][0]
        claim = self.h("tok-admin", "pricing", "claim_chase",
                       {"cid": cid, "actor": "mallory"})
        self.assertTrue(claim["ok"], claim)
        close = self.h("tok-admin", "pricing", "close_chase",
                       {"cid": cid, "evidence_hash": "e" * 16,
                        "today": "2026-12-20"})
        self.assertFalse(close["ok"])  # 仍待补不许关案冒充补齐
        fresh = self.h("tok-admin", "pricing", "freshness_board",
                       {"today": "2026-12-20"})
        self.assertTrue(fresh["ok"], fresh)
        annual = self.h("tok-admin", "pricing", "annual_rollup",
                        {"year": 2026})
        self.assertEqual(annual["result"]["verdict"], "待补")

    def test_pricing_duty_shared_gov(self):
        reg = self.h("tok-admin", "pricing", "register_duty",
                     {"person": "mallory"})
        self.assertTrue(reg["ok"], reg)
        self.assertIn("boss", self.w.survival_ops.roster)
        self.assertIs(self.w.survival_ops.gov, self.w.survival_gov)
        self.assertIs(self.w.survival_governance.ops,
                      self.w.survival_ops)

    def test_eco_ticket_owner_from_token(self):
        t = self.h("tok-user", "eco_service", "submit_ticket",
                   {"event_id": "ev1", "owner": "mallory",
                    "email": "alice@example.com",
                    "eco_kind": "general", "text": "节点连不上",
                    "ts": 1000})
        self.assertTrue(t["ok"], t)
        link = t["result"]["link_id"]
        self.assertEqual(self.w.eco_bridge.links[link]["owner"],
                         "alice")  # 自报剥离
        st = self.h("tok-user", "eco_service", "status_for_owner",
                    {"link_id": link})
        self.assertTrue(st["result"]["found"])
        other = self.h("tok-admin", "eco_service", "status_for_owner",
                       {"link_id": link})
        self.assertFalse(other["result"]["found"])  # 防枚举

    def test_eco_ops_sync_and_sla_double_approve(self):
        denied = self.h("tok-user", "eco_service", "run_sync",
                        {"scan_id": "s1", "ts": 1000})
        self.assertFalse(denied["ok"])  # 运营面仅 admin/platform
        sync = self.h("tok-admin", "eco_service", "run_sync",
                      {"scan_id": "s1", "ts": 1000})
        self.assertTrue(sync["ok"], sync)
        replay = self.h("tok-admin", "eco_service", "run_sync",
                        {"scan_id": "s1", "ts": 1000})
        self.assertTrue(replay["result"]["replayed"])
        prop = self.h("tok-admin", "eco_service", "propose_sla",
                      {"proposal_id": "p1", "priority": "high",
                       "seconds": 7200, "reason_hash": "r" * 16,
                       "proposer": "mallory"})
        self.assertTrue(prop["ok"], prop)
        self.assertEqual(prop["result"]["proposer"], "boss")
        self_approve = self.h("tok-admin", "eco_service",
                              "approve_sla", {"proposal_id": "p1"})
        self.assertFalse(self_approve["ok"])  # 自批拒
        ok = self.h("tok-plat", "eco_service", "approve_sla",
                    {"proposal_id": "p1"})
        self.assertTrue(ok["ok"], ok)

    def test_enforce_gate_covers_new_organs(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-admin", "pricing", "sync_chase",
                        {"today": "2026-12-20"})
        self.assertFalse(denied["ok"])  # 无政策 fail-closed
        self.assertIn("policy", denied["security"]["failed_gates"])
        denied2 = self.h("tok-user", "eco_service", "submit_ticket",
                         {"event_id": "ev2",
                          "email": "alice@example.com",
                          "eco_kind": "general", "text": "hi",
                          "ts": 1000})
        self.assertFalse(denied2["ok"])
        cov = self.h("tok-user", "security", "coverage")
        self.assertTrue(cov["ok"])  # security 豁免前置闸

    def test_idem_and_audit_drain(self):
        a = self.h("tok-admin", "pricing", "sync_chase",
                   {"today": "2026-12-20"}, idem="req-9")
        b = self.h("tok-admin", "pricing", "sync_chase",
                   {"today": "2026-12-20"}, idem="req-9")
        self.assertEqual(a["result"], b["result"])
        drain = self.h("tok-admin", "pricing", "pricing8_audit_drain")
        self.assertTrue(drain["ok"], drain)
        drain2 = self.h("tok-admin", "eco_service",
                        "eco_ops_audit_drain")
        self.assertTrue(drain2["ok"], drain2)
        verify = self.h("tok-admin", "pricing", "pricing8_verify")
        self.assertTrue(verify["result"]["verify"])


if __name__ == "__main__":
    unittest.main()
