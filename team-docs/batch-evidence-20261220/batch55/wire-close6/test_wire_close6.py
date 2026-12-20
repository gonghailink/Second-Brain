import copy
import time
import unittest

from wire_close6 import WireClose6


class WireClose6Test(unittest.TestCase):
    def setUp(self):
        self.w = WireClose6()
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

    def _ready(self):
        app = self.h("tok-admin", "security", "propose_policy",
                     {"organ": "pricing",
                      "target_action": "close_month",
                      "roles": ["user", "admin", "platform"]})
        self.h("tok-plat", "security", "approve_policy",
               {"proposal_id": app["result"]["proposal_id"]})
        prop = self.h("tok-admin", "security", "gov_propose_threshold",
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
        ok = self.h("tok-plat", "security", "close_approve_enforce")
        self.assertEqual(ok["result"]["state"], "on")

    def test_health_inventory_shared_ledger(self):
        h = self.w.health()
        self.assertTrue(h["security_assurance_wired"])
        self.assertTrue(h["eco_gov_wired"])
        self.assertTrue(h["eco_closeout_wired"])
        self.assertTrue(h["security_close_wired"])  # 收口五不破
        self.assertEqual(h["gen_close6_layers"],
                         ["security5", "eco-service3", "eco-service4"])
        inv = self.h("tok-user", "security", "closeout6_inventory")
        self.assertTrue(inv["ok"], inv)
        self.assertEqual(inv["result"]["verdict"], "待补")
        self.assertEqual(inv["result"]["wiring_records"], 0)
        # 同账实证: 保障/收口/治理/核心一本账, eco 三四代与一二代同账
        self.assertIs(self.w.security_assurance.close,
                      self.w.security_close)
        self.assertIs(self.w.security_assurance.core, self.w.security)
        self.assertIs(self.w.eco_service_gov.ops,
                      self.w.eco_service_ops)
        self.assertIs(self.w.eco_closeout.gov, self.w.eco_service_gov)
        self.assertIs(self.w.eco_closeout.bridge, self.w.eco_bridge)

    def test_watchdog_drift_dedupe_no_auto_close(self):
        wd = self.h("tok-user", "security", "assure_watchdog",
                    {"expected": ["pricing:close_month"]})
        self.assertEqual(wd["result"]["verdict"], "待补")  # 未开闸不冒充守护
        self.assertEqual(wd["result"]["enforce_state"], "off")
        self._open_close_enforce()
        wd2 = self.h("tok-user", "security", "assure_watchdog",
                     {"expected": ["pricing:close_month"]})
        self.assertEqual(wd2["result"]["verdict"], "过", wd2)
        # 漂移: 期望面扩出未登记政策, 只报偏差不自动关闸
        wd3 = self.h("tok-user", "security", "assure_watchdog",
                     {"expected": ["pricing:close_month",
                                   "pricing:refund"]})
        self.assertEqual(wd3["result"]["verdict"], "不过")
        self.assertTrue(wd3["result"]["deviation_fresh"])
        self.assertFalse(wd3["result"]["auto_close"])
        wd4 = self.h("tok-user", "security", "assure_watchdog",
                     {"expected": ["pricing:close_month",
                                   "pricing:refund"]})
        self.assertFalse(wd4["result"]["deviation_fresh"])  # 去重
        self.assertEqual(self.w.security_close.enforce["state"], "on")

    def test_register_wiring_bus_state_self_read(self):
        self._open_close_enforce()  # 开闸批准人 platform
        # payload 自报 bus_state=on 无效: 总线自读仍 off, 判待补
        reg = self.h("tok-admin", "security", "assure_register_wiring",
                     {"expected": ["pricing:close_month"],
                      "evidence_hash": "e" * 16, "bus_state": "on"})
        self.assertEqual(reg["result"]["verdict"], "待补")
        self.assertEqual(reg["result"]["bus_state"], "off")
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        same = self.h("tok-plat", "security", "assure_register_wiring",
                      {"expected": ["pricing:close_month"],
                       "evidence_hash": "e" * 16})
        self.assertFalse(same["ok"])  # 登记须异于开闸批准人
        ok = self.h("tok-admin", "security", "assure_register_wiring",
                    {"expected": ["pricing:close_month"],
                     "evidence_hash": "e" * 16, "registrar": "mallory"})
        self.assertEqual(ok["result"]["verdict"], "过", ok)
        self.assertEqual(ok["result"]["record"]["registrar"], "boss")
        inv = self.h("tok-user", "security", "closeout6_inventory")
        self.assertEqual(inv["result"]["wiring_records"], 1)
        self.assertTrue(inv["result"]["security_enforce"])

    def test_review_schedule_and_action_flow(self):
        self._ready()
        sched = self.h("tok-user", "security", "assure_review_schedule")
        self.assertEqual(sched["result"]["unknown"],
                         ["pricing:close_month"])  # 未登记判待补
        self.h("tok-admin", "security", "close_register_policy_review",
               {"target_organ": "pricing",
                "target_action": "close_month", "interval_days": 30,
                "last_reviewed_at": time.time()})
        sched2 = self.h("tok-user", "security", "assure_review_schedule")
        self.assertEqual(sched2["result"]["verdict"], "过")
        self.assertFalse(sched2["result"]["auto_review"])
        # 行动项: 未复盘不可挂 -> 复盘后挂 -> 逾期 -> 异人验收
        d = self.h("tok-admin", "security", "evaluate",
                   {"organ": "pricing", "target_action": "refund"})
        inc = d["result"]["incident"]["incident_id"]
        early = self.h("tok-admin", "security", "assure_add_action",
                       {"incident_id": inc, "action_owner": "boss",
                        "due_at": time.time() - 86400,
                        "title_hash": "t" * 16})
        self.assertFalse(early["ok"])
        self.h("tok-admin", "security", "claim_incident",
               {"incident_id": inc})
        self.h("tok-admin", "security", "close_incident",
               {"incident_id": inc, "evidence_hash": "c" * 16})
        self.h("tok-plat", "security", "close_postmortem",
               {"incident_id": inc, "evidence_hash": "e" * 16})
        act = self.h("tok-plat", "security", "assure_add_action",
                     {"incident_id": inc, "action_owner": "boss",
                      "due_at": time.time() - 86400,
                      "title_hash": "t" * 16, "registrar": "mallory"})
        self.assertTrue(act["ok"], act)
        self.assertEqual(act["result"]["registrar"], "platform")
        over = self.h("tok-user", "security", "assure_overdue_actions")
        self.assertEqual(over["result"]["verdict"], "不过")
        self.assertEqual(len(over["result"]["overdue"]), 1)
        same = self.h("tok-admin", "security", "assure_verify_action",
                      {"action_id": act["result"]["action_id"],
                       "evidence_hash": "v" * 16})
        self.assertFalse(same["ok"])  # 负责人自验收拒
        ok = self.h("tok-plat", "security", "assure_verify_action",
                    {"action_id": act["result"]["action_id"],
                     "evidence_hash": "v" * 16})
        self.assertEqual(ok["result"]["status"], "verified")

    def test_switch_governance(self):
        # 渠道样本不足判待补, 不开切换提案
        prop = self.h("tok-admin", "security", "assure_propose_switch",
                      {"reason_hash": "r" * 16})
        self.assertEqual(prop["result"]["verdict"], "待补")
        # 合成种子: 发件箱 5 件全升级 -> 健康判不过(标注 synthetic)
        for i in range(5):
            self.w.security_ops.outbox[f"syn-{i}"] = {
                "status": "escalated"}
        prop2 = self.h("tok-admin", "security", "assure_propose_switch",
                       {"reason_hash": "r" * 16, "proposer": "mallory"})
        sw = prop2["result"]["switch"]
        self.assertEqual(sw["proposer"], "boss")  # 自报剥离
        self.assertFalse(sw["auto_switch"])
        same = self.h("tok-admin", "security", "assure_approve_switch",
                      {"switch_id": sw["switch_id"]})
        self.assertFalse(same["ok"])  # 自批拒
        ok = self.h("tok-plat", "security", "assure_approve_switch",
                    {"switch_id": sw["switch_id"]})
        self.assertEqual(ok["result"]["verdict"], "过")
        bad = self.h("tok-admin", "security", "assure_switch_receipt",
                     {"switch_id": sw["switch_id"],
                      "evidence_hash": "e" * 16})
        self.assertFalse(bad["ok"])  # 执行人须异于提案/批准人
        self.w.register_token("tok-third", "carol", "admin")
        rec = self.h("tok-third", "security", "assure_switch_receipt",
                     {"switch_id": sw["switch_id"],
                      "evidence_hash": "e" * 16})
        self.assertEqual(rec["result"]["switch"]["status"], "executed")

    def test_eco_gov_face(self):
        denied = self.h("tok-user", "eco_service",
                        "gov_register_operator", {"operator": "op1"})
        self.assertFalse(denied["ok"])  # 治理面仅 admin/platform
        reg = self.h("tok-admin", "eco_service",
                     "gov_register_operator", {"operator": "op1"})
        self.assertTrue(reg["ok"], reg)
        now = time.time()
        shift = self.h("tok-admin", "eco_service", "gov_add_shift",
                       {"operator": "op1", "start": now - 3600,
                        "end": now + 3600})
        self.assertTrue(shift["ok"], shift)
        plan = self.h("tok-user", "eco_service", "gov_coverage_plan",
                      {"window_start": now - 3600,
                       "window_end": now + 3600})
        self.assertTrue(plan["ok"], plan)
        health = self.h("tok-user", "eco_service", "gov_channel_health")
        self.assertEqual(health["result"]["verdict"], "待补")  # 样本不足
        review = self.h("tok-admin", "eco_service", "gov_hold_review",
                        {"second": "platform",
                         "decision_hash": "d" * 16})
        self.assertFalse(review["result"]["held"])  # 校准样本不足不开会
        self.assertEqual(review["result"]["verdict"], "待补")
        same = self.h("tok-admin", "eco_service",
                      "gov_register_amount",
                      {"decision_id": "amt-1", "amount_approver": "boss",
                       "evidence_hash": "e" * 16})
        self.assertFalse(same["ok"])  # 定案登记须两位真人
        amt = self.h("tok-admin", "eco_service", "gov_register_amount",
                     {"decision_id": "amt-1", "amount_approver": "platform",
                      "evidence_hash": "e" * 16, "proposer": "mallory"})
        self.assertTrue(amt["ok"], amt)
        self.assertEqual(amt["result"]["proposer"], "boss")
        self.assertIsNone(amt["result"]["amount"])  # 登记不开通
        self.assertFalse(amt["result"]["applied"])

    def test_eco_closeout_face(self):
        rhythm = self.h("tok-user", "eco_service",
                        "closeout_scan_rhythm")
        self.assertEqual(rhythm["result"]["verdict"], "待补")
        self.assertFalse(rhythm["result"]["cron_mounted"])
        now = time.time()
        over = self.h("tok-user", "eco_service",
                      "closeout_scan_rhythm",
                      {"interval_seconds": 3600,
                       "last_scan_ts": now - 7200, "now": now})
        self.assertEqual(over["result"]["verdict"], "不过")
        self.assertEqual(over["result"]["overdue_seconds"], 3600)
        pack = self.h("tok-admin", "eco_service",
                      "closeout_handover_pack")
        self.assertTrue(pack["ok"], pack)
        same = self.h("tok-admin", "eco_service",
                      "closeout_sign_handover",
                      {"pack": pack["result"], "incoming": "boss",
                       "pack_hash": pack["result"]["hash"]})
        self.assertFalse(same["ok"])  # 双签须两位真人
        bad_pack = copy.deepcopy(pack["result"])
        bad_pack["pending_notices"] = 999
        bad = self.h("tok-admin", "eco_service",
                     "closeout_sign_handover",
                     {"pack": bad_pack, "incoming": "platform",
                      "pack_hash": pack["result"]["hash"]})
        self.assertFalse(bad["ok"])  # 包哈希不符拒签收
        signed = self.h("tok-admin", "eco_service",
                        "closeout_sign_handover",
                        {"pack": pack["result"], "incoming": "platform",
                         "pack_hash": pack["result"]["hash"],
                         "from_op": "mallory"})
        self.assertTrue(signed["ok"], signed)
        self.assertEqual(signed["result"]["from_op"], "boss")  # 自报剥离
        self.assertFalse(signed["result"]["auto_claim"])
        # 失败线治理: 提案/自批拒/异人批/版本对账 apply
        prop = self.h("tok-admin", "eco_service",
                      "closeout_propose_fail_line",
                      {"proposal_id": "fl-1", "line": 0.7,
                       "reason_hash": "r" * 16})
        self.assertEqual(prop["result"]["proposer"], "boss")
        self.assertEqual(self.w.eco_closeout.effective_fail_line, 0.5)
        same2 = self.h("tok-admin", "eco_service",
                       "closeout_approve_fail_line",
                       {"proposal_id": "fl-1"})
        self.assertFalse(same2["ok"])
        app = self.h("tok-plat", "eco_service",
                     "closeout_approve_fail_line",
                     {"proposal_id": "fl-1"})
        self.assertEqual(app["result"]["status"], "approved")
        stale = self.h("tok-admin", "eco_service",
                       "closeout_apply_fail_line",
                       {"proposal_id": "fl-1", "expect_version": 99})
        self.assertFalse(stale["result"]["applied"])  # 版本对账拒旧参数
        applied = self.h("tok-admin", "eco_service",
                         "closeout_apply_fail_line",
                         {"proposal_id": "fl-1",
                          "expect_version": app["result"]["version"]})
        self.assertTrue(applied["result"]["applied"])
        self.assertEqual(applied["result"]["line"], 0.7)
        # 月报发布闸: 三门未齐 blocked 不冒充 published
        monthly = self.h("tok-admin", "eco_service",
                         "closeout_publish_monthly",
                         {"month": "2026-12", "second": "platform"})
        self.assertEqual(monthly["result"]["status"], "blocked")
        self.assertIsNone(monthly["result"]["amount"])
        report = self.h("tok-user", "eco_service", "closeout_report")
        self.assertTrue(report["ok"], report)
        self.assertEqual(report["result"]["monthly"],
                         {"2026-12": "blocked"})

    def test_eco_amount_review_third_person(self):
        self.h("tok-admin", "eco_service", "gov_register_amount",
               {"decision_id": "amt-1", "amount_approver": "platform",
                "evidence_hash": "e" * 16})
        bad = self.h("tok-admin", "eco_service",
                     "closeout_review_amount",
                     {"decision_id": "amt-1",
                      "evidence_hash": "v" * 16})
        self.assertFalse(bad["ok"])  # 提案人不可复核
        self.w.register_token("tok-third", "carol", "admin")
        ok = self.h("tok-third", "eco_service",
                    "closeout_review_amount",
                    {"decision_id": "amt-1",
                     "evidence_hash": "v" * 16, "reviewer": "mallory"})
        self.assertTrue(ok["ok"], ok)
        self.assertEqual(ok["result"]["reviewer"], "carol")
        self.assertIsNone(ok["result"]["amount"])  # 复核不开通
        self.assertFalse(ok["result"]["applied"])

    def test_bus_enforce_gates_eco_exempts_assure(self):
        on = self.h("tok-admin", "security", "set_enforce",
                    {"on": True}, confirm="tok-plat")
        self.assertTrue(on["ok"], on)
        denied = self.h("tok-admin", "eco_service", "gov_report")
        self.assertFalse(denied["ok"])  # 无政策 fail-closed 承收口二
        wd = self.h("tok-user", "security", "assure_watchdog",
                    {"expected": ["pricing:close_month"]})
        self.assertTrue(wd["ok"], wd)  # security 豁免前置闸

    def test_secret_scan_idem_drain_checkpoint(self):
        bad = self.h("tok-admin", "security", "assure_propose_switch",
                     {"reason_hash": "r" * 16,
                      "api_key": "sk-live-1234567890abcdef"})
        self.assertFalse(bad["ok"])  # 秘钥值拒过总线
        payload = {"proposal_id": "fl-1", "line": 0.7,
                   "reason_hash": "r" * 16}
        a = self.h("tok-admin", "eco_service",
                   "closeout_propose_fail_line", payload, idem="req-6")
        b = self.h("tok-admin", "eco_service",
                   "closeout_propose_fail_line", payload, idem="req-6")
        self.assertEqual(a["result"], b["result"])  # 幂等不重复登记
        drain = self.h("tok-admin", "eco_service",
                       "closeout_audit_drain")
        self.assertTrue(drain["ok"], drain)
        self.assertTrue(drain["result"]["rows"][0]["event_id"]
                        .startswith("eco-service4:"))
        drain2 = self.h("tok-admin", "eco_service",
                        "closeout_audit_drain",
                        {"cursor": drain["result"]["cursor"]})
        self.assertEqual(drain2["result"]["rows"], [])  # 游标幂等
        cp = self.h("tok-admin", "eco_service", "closeout_checkpoint")
        self.assertTrue(cp["ok"], cp)
        self.assertIsInstance(cp["result"]["checkpoint"], str)
        # security5 排水与检查点
        self.h("tok-admin", "security", "assure_propose_switch",
               {"reason_hash": "r" * 16})
        sdrain = self.h("tok-admin", "security", "assure_audit_drain")
        self.assertTrue(sdrain["ok"], sdrain)
        scp = self.h("tok-admin", "security", "assure_checkpoint")
        self.assertIn("hash", scp["result"]["checkpoint"])
        cadence = self.h("tok-user", "security",
                         "assure_handover_cadence")
        self.assertEqual(cadence["result"]["verdict"], "待补")  # 无假设不编造
        report = self.h("tok-user", "security", "assure_report",
                        {"expected": ["pricing:close_month"]})
        self.assertIn("hash", report["result"])
        self.assertNotIn("payload", str(report["result"]["body"]))


if __name__ == "__main__":
    unittest.main()
