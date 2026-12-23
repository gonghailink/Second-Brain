"""接线收口六 (batch55 第1线): batch54 保障/运营收口面入总线。

承 batch53 收口五(security4 入总线)与 batch54 两件真器官:
- security5 保障面挂回 security 器官(SecurityAssurance
  close=收口五同一 SecurityClose, gov/ops/core 亦同一账本):
  enforce 持续守护、接线验收登记、政策复核节律、复盘行动项、
  渠道切换提案治理、交接节律、保障包、检查点、审计排水。
  接线验收的 bus_state 不信 payload 自报, 由总线自读
  security_enforce 实况传入——登记面与总线面同账对质。
- eco-service3 治理面此前未入总线(收口三只接一二代), 本批
  与 eco-service4 运营收口面一并挂 eco_service 器官
  (EcoServiceGov ops=收口三同一 EcoServiceOps;
  EcoServiceCloseout gov=同一治理层, bridge/ops 同账):
  排班登记/SLA apply/评审会/渠道健康/金额定案登记 +
  扫描节律/交接双签/失败线治理/评审跟踪/金额复核/
  月报发布闸/容量/日报/检查点/排水。
- batch54 其余件非器官不入总线: cockpit-face6 可见面快照
  HTML、night-handover3 交接登记、dual-ledger 预备底稿,
  收口盘点诚实登记。
身份只来自令牌(提案/批准/登记/复核/交出/签署人一律令牌
actor, payload 自报剥离; 第二真人以 second/amount_approver/incoming
业务参数登记(owner/approver 原名会被信封面当自报身份剥离,
故业务参数改名绕开, 不动前代剥离面)且须异人, 器官拒同人); 秘钥扫描/幂等/熔断/
审计链承收口一至五; security 器官豁免前置策略闸承收口二,
eco_service 信封先过前置闸承收口三。恢复不走总线。
本地样机未部署, 未接生产总线。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch53/wire-close5", "batch54/security5",
          "batch51/eco-service3", "batch54/eco-service4",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close5 import WireClose5, GAPS5          # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security5 import SecurityAssurance             # noqa: E402
from eco_service3 import EcoServiceGov              # noqa: E402
from eco_service4 import EcoServiceCloseout         # noqa: E402

ASSURE_ACTIONS = (
    "assure_watchdog", "assure_register_wiring",
    "assure_review_schedule", "assure_add_action",
    "assure_verify_action", "assure_overdue_actions",
    "assure_propose_switch", "assure_approve_switch",
    "assure_switch_receipt", "assure_handover_cadence",
    "assure_report", "assure_checkpoint", "assure_audit_drain",
    "closeout6_inventory")
ECO_GOV_ACTIONS = (
    "gov_register_operator", "gov_add_shift", "gov_coverage_plan",
    "gov_apply_sla", "gov_watchdog3", "gov_hold_review",
    "gov_channel_health", "gov_register_amount",
    "gov_capacity_budget", "gov_report", "gov_checkpoint",
    "gov_audit_drain")
ECO_CLOSE_ACTIONS = (
    "closeout_scan_rhythm", "closeout_handover_pack",
    "closeout_sign_handover", "closeout_propose_fail_line",
    "closeout_approve_fail_line", "closeout_apply_fail_line",
    "closeout_channel_health", "closeout_review_followup",
    "closeout_untracked_reviews", "closeout_review_amount",
    "closeout_publish_monthly", "closeout_capacity_budget",
    "closeout_report", "closeout_checkpoint",
    "closeout_audit_drain")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK6 = {("security", "assure_watchdog"),
            ("security", "assure_review_schedule"),
            ("security", "assure_overdue_actions"),
            ("security", "assure_handover_cadence"),
            ("security", "assure_report"),
            ("security", "closeout6_inventory"),
            ("eco_service", "gov_coverage_plan"),
            ("eco_service", "gov_channel_health"),
            ("eco_service", "gov_report"),
            ("eco_service", "closeout_scan_rhythm"),
            ("eco_service", "closeout_channel_health"),
            ("eco_service", "closeout_untracked_reviews"),
            ("eco_service", "closeout_report")}
GAPS6 = ("政策真值未登记齐 enforce 默认关(承收口二至五)",
         "接线验收登记面已接, 真接线仍须政策齐+总线开闸实证",
         "守护/复核/交接/扫描节律真挂载未接(只出计划)",
         "真值班表/通知通道/渠道切换真执行未接",
         "生态争议金额团队定案真值与支付施工属保留域",
         "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose6(WireClose5):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 保障面与收口五共享同一 close/gov/ops/core
        self.security_assurance = SecurityAssurance(
            close=self.security_close)
        # 同账: eco 三四代与收口三一二代共享同一 ops/bridge
        self.eco_service_gov = EcoServiceGov(
            ops=self.eco_service_ops)
        self.eco_closeout = EcoServiceCloseout(
            gov=self.eco_service_gov)

    def health(self):
        h = super().health()
        h["gen_close6_layers"] = ["security5", "eco-service3",
                                  "eco-service4"]
        h["security_assurance_wired"] = True
        h["eco_gov_wired"] = True
        h["eco_closeout_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in ASSURE_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if organ == "eco_service" and action in (
                    ECO_GOV_ACTIONS + ECO_CLOSE_ACTIONS):
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in ASSURE_ACTIONS)
                or (organ == "eco_service" and action in (
                    ECO_GOV_ACTIONS + ECO_CLOSE_ACTIONS)))
        if mine:
            if ((organ, action) not in USER_OK6
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec_assure(action, p, who["actor"])
            if action in ECO_GOV_ACTIONS:
                return self._eco_gov(action, p, who["actor"])
            return self._eco_close(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_assure(self, a, p, actor):
        s = self.security_assurance
        if a == "assure_watchdog":
            return s.enforce_watchdog(p.get("expected"))
        if a == "assure_register_wiring":
            # bus_state 总线自读实况, 不信 payload 自报
            return s.register_wiring(
                p.get("expected"), actor, p["evidence_hash"],
                "on" if self.security_enforce else "off")
        if a == "assure_review_schedule":
            return s.policy_review_schedule(
                warn_days=p.get("warn_days", 7), now=p.get("now"))
        if a == "assure_add_action":  # 登记人只来自令牌
            return s.add_action(p["incident_id"], p["action_owner"],
                                p["due_at"], p["title_hash"], actor)
        if a == "assure_verify_action":  # 验收人只来自令牌, 异于负责人
            return s.verify_action(p["action_id"], actor,
                                   p["evidence_hash"])
        if a == "assure_overdue_actions":
            return s.overdue_actions(now=p.get("now"))
        if a == "assure_propose_switch":  # 提案人只来自令牌
            return s.propose_switch(actor, p["reason_hash"])
        if a == "assure_approve_switch":  # 批准人只来自令牌, 自批拒
            return s.approve_switch(p["switch_id"], actor)
        if a == "assure_switch_receipt":  # 执行人只来自令牌, 异于提案/批准
            return s.record_switch_receipt(p["switch_id"], actor,
                                           p["evidence_hash"])
        if a == "assure_handover_cadence":
            return s.handover_cadence(
                interval_hours=p.get("interval_hours"),
                now=p.get("now"))
        if a == "assure_report":
            return s.assurance_report(
                expected=p.get("expected"),
                assumptions=p.get("assumptions"),
                interval_hours=p.get("interval_hours"))
        if a == "assure_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "assure_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout6_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close6_layers": h["gen_close6_layers"],
                    "security_assurance_wired": True,
                    "eco_gov_wired": True,
                    "eco_closeout_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "wiring_records": len(s.wiring),
                    "eco_monthly": {
                        m: r["status"] for m, r in
                        self.eco_closeout.monthly_reports.items()},
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS6) + list(GAPS5),
                    "verdict": "待补",
                    "note": "收口六清 batch54 security5 与 "
                            "eco-service3/4 入总线缺口; 接线验收 "
                            "bus_state 总线自读不信自报, cockpit/"
                            "夜交接/双账底稿非器官未入总线, "
                            "已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security assure action {a}")

    def _eco_gov(self, a, p, actor):
        g = self.eco_service_gov
        if a == "gov_register_operator":  # 登记人只来自令牌
            return g.register_operator(
                p["operator"], actor=actor,
                langs=tuple(p.get("langs", ("zh",))))
        if a == "gov_add_shift":
            return g.add_shift(p["operator"], p["start"], p["end"],
                               actor=actor)
        if a == "gov_coverage_plan":
            return g.coverage_plan(p["window_start"],
                                   p["window_end"])
        if a == "gov_apply_sla":
            return g.apply_approved_sla(
                p["proposal_id"], actor=actor,
                expect_version=p.get("expect_version"))
        if a == "gov_watchdog3":
            return g.watchdog3(now=p.get("now"))
        if a == "gov_hold_review":  # 主席只来自令牌, second 须异人
            return g.hold_review(chair=actor, second=p["second"],
                                 decision_hash=p["decision_hash"])
        if a == "gov_channel_health":
            return g.channel_health()
        if a == "gov_register_amount":  # 提案人只来自令牌
            return g.register_amount_decision(
                p["decision_id"], proposer=actor,
                approver=p["amount_approver"],
                evidence_hash=p["evidence_hash"])
        if a == "gov_capacity_budget":
            return g.capacity_budget(
                tickets_per_day=p.get("tickets_per_day"),
                sync_scans_per_day=p.get("sync_scans_per_day"),
                notices_per_day=p.get("notices_per_day"))
        if a == "gov_report":
            return g.gov_report(now=p.get("now"))
        if a == "gov_checkpoint":
            return {"checkpoint": g.checkpoint()}
        if a == "gov_audit_drain":
            rows, cursor = g.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        raise WireError(f"unknown eco gov action {a}")

    def _eco_close(self, a, p, actor):
        c = self.eco_closeout
        if a == "closeout_scan_rhythm":
            return c.scan_rhythm_plan(
                interval_seconds=p.get("interval_seconds"),
                last_scan_ts=p.get("last_scan_ts"),
                now=p.get("now"))
        if a == "closeout_handover_pack":
            return c.handover_pack(now=p.get("now"))
        if a == "closeout_sign_handover":
            # 交出人只来自令牌, 接手人 incoming 业务登记须异人
            return c.sign_handover(p["pack"], from_op=actor,
                                   to_op=p["incoming"],
                                   pack_hash=p["pack_hash"])
        if a == "closeout_propose_fail_line":  # 提案人只来自令牌
            return c.propose_fail_line(
                p["proposal_id"], p["line"], proposer=actor,
                reason_hash=p["reason_hash"])
        if a == "closeout_approve_fail_line":  # 批准人只来自令牌
            return c.approve_fail_line(p["proposal_id"],
                                       approver=actor)
        if a == "closeout_apply_fail_line":
            return c.apply_fail_line(
                p["proposal_id"], actor=actor,
                expect_version=p.get("expect_version"))
        if a == "closeout_channel_health":
            return c.channel_health4()
        if a == "closeout_review_followup":  # 登记人只来自令牌
            return c.record_review_followup(
                p["review_index"], actor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "closeout_untracked_reviews":
            return {"untracked": c.untracked_reviews()}
        if a == "closeout_review_amount":  # 复核人只来自令牌, 第三人
            return c.review_amount_decision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "closeout_publish_monthly":  # 签署人只来自令牌
            return c.publish_monthly(p["month"], signer=actor,
                                     second=p["second"],
                                     now=p.get("now"))
        if a == "closeout_capacity_budget":
            return c.capacity_budget(
                tickets_per_day=p.get("tickets_per_day"),
                sync_scans_per_day=p.get("sync_scans_per_day"),
                notices_per_day=p.get("notices_per_day"))
        if a == "closeout_report":
            return c.closeout_report(now=p.get("now"))
        if a == "closeout_checkpoint":
            return {"checkpoint": c.checkpoint()}
        if a == "closeout_audit_drain":
            rows, cursor = c.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        raise WireError(f"unknown eco closeout action {a}")
