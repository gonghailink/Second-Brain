"""接线收口八 (batch59 第1线): security7/pricing12/eco5 入总线。

承 batch57 收口七(security6/pricing9/10/11 入总线), 清此后
未入总线真器官缺口:
- batch58 security7 保障监督面挂回 security 器官
  (SecurityOversight guard=收口七同一 SecurityGuard,
  assurance/close/gov/ops/core 同一账本): 偏差处置复核、
  接线复核登记/节律、延期复核、复测跟踪、巡检交接双签、
  监督包、检查点、审计排水。接线复核的 bus_state 不信
  payload 自报, 由总线自读 security_enforce 实况传入
  (承收口六接线验收同口径); 偏差复核真跑 watchdog、
  漂移再现重开认领面由器官判定, 总线不另判。
- batch57 pricing12 保障复核面挂 pricing 器官
  (SurvivalAssuranceReview assurance=收口七同一
  SurvivalAssurance, ops/gov 一本账): 节律完成复核、
  发布回执争议处置、渠道切换后复测、SLA 复核完成登记、
  行动项延期治理、年度双签复核节律、保障复核包。
  处置不等于回执转 confirmed、复测仍不过如实报,
  器官口径不变。
- batch57 eco-service5 保障收口面挂 eco_service 器官
  (EcoServiceAssurance closeout=收口六同一
  EcoServiceCloseout, gov/ops/bridge 同账): 扫描完成登记、
  月报发布回执、渠道切换治理、评审行动项、金额复核后
  跟踪(跟踪不开通 amount 仍 None)、交接节律、保障包。
- batch57/58 其余件非器官不入总线: night-handover4 交接
  登记、cockpit-face8 可见面快照 HTML、semantic-ingest4
  施工单、govern-exec9 治理登记、dual-ledger 预备底稿,
  盘点诚实登记。
身份只来自令牌(复核/认领/关闭/提案/批准/登记/签署人一律
令牌 actor, payload 自报剥离; 业务参数 action_owner/
receiver 改名绕开剥离面, 不动前代); 秘钥扫描/幂等/熔断/
审计链承收口一至七; security 豁免前置策略闸承收口二,
pricing/eco_service 信封先过前置闸承收口三。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚
永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch57/wire-close7", "batch58/security7",
          "batch57/pricing12", "batch57/eco-service5",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close7 import WireClose7, GAPS7          # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security7 import SecurityOversight             # noqa: E402
from pricing12 import SurvivalAssuranceReview       # noqa: E402
from eco_service5 import EcoServiceAssurance        # noqa: E402

OVERSIGHT_ACTIONS = (
    "oversight_review_deviation",
    "oversight_record_wiring_recheck",
    "oversight_wiring_cadence",
    "oversight_review_extension",
    "oversight_open_followup", "oversight_close_followup",
    "oversight_patrol_pack", "oversight_sign_patrol_handover",
    "oversight_report", "oversight_checkpoint",
    "oversight_audit_drain", "closeout8_inventory")
PRICING12_ACTIONS = (
    "p12_review_completion", "p12_completion_review_status",
    "p12_open_dispute", "p12_resolve_dispute",
    "p12_dispute_status", "p12_register_switch_retest",
    "p12_register_sla_review_done", "p12_propose_extension",
    "p12_approve_extension",
    "p12_register_annual_review_cycle",
    "p12_annual_review_status", "p12_review_pack",
    "p12_daily_pack", "p12_checkpoint", "p12_audit_drain",
    "p12_verify")
ECO5_ACTIONS = (
    "eco5_record_scan_completion", "eco5_record_publish_receipt",
    "eco5_review_publish_receipt",
    "eco5_propose_channel_switch",
    "eco5_approve_channel_switch",
    "eco5_record_switch_execution", "eco5_retest_channel",
    "eco5_add_review_action", "eco5_accept_review_action",
    "eco5_overdue_review_actions", "eco5_add_amount_followup",
    "eco5_close_amount_followup", "eco5_handover_rhythm",
    "eco5_capacity_budget", "eco5_assurance_pack",
    "eco5_checkpoint", "eco5_audit_drain", "eco5_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK8 = {("security", "oversight_wiring_cadence"),
            ("security", "oversight_patrol_pack"),
            ("security", "oversight_report"),
            ("security", "closeout8_inventory"),
            ("pricing", "p12_completion_review_status"),
            ("pricing", "p12_dispute_status"),
            ("pricing", "p12_annual_review_status"),
            ("pricing", "p12_review_pack"),
            ("pricing", "p12_daily_pack"),
            ("eco_service", "eco5_overdue_review_actions"),
            ("eco_service", "eco5_handover_rhythm"),
            ("eco_service", "eco5_capacity_budget"),
            ("eco_service", "eco5_assurance_pack")}
GAPS8 = ("政策真值未登记齐 enforce 默认关(承收口二至七)",
         "复核/巡检/扫描/交接节律真挂载未接(只出计划)",
         "S/C/费率与三指标真值未登记, 金额建议非定案",
         "争议金额团队定案真值与支付施工属保留域",
         "真排班表/通知通道/发布真通道/切换真执行未接",
         "语义原文采集入层真卡仍 0, long-en 待裁",
         "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose8(WireClose7):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 保障监督面与收口七共享同一 guard/assurance/core
        self.security_oversight = SecurityOversight(
            guard=self.security_guard)
        # 同账: pricing12 与收口七 9/10/11 代共享同一 ops/gov
        self.survival_review = SurvivalAssuranceReview(
            assurance=self.survival_assurance)
        # 同账: eco 五代与收口六三四代共享同一 closeout/bridge
        self.eco_assurance = EcoServiceAssurance(
            closeout=self.eco_closeout)

    def health(self):
        h = super().health()
        h["gen_close8_layers"] = ["security7", "pricing12",
                                  "eco-service5"]
        h["security_oversight_wired"] = True
        h["pricing12_wired"] = True
        h["eco_assurance_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in OVERSIGHT_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING12_ACTIONS:
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
            if organ == "eco_service" and action in ECO5_ACTIONS:
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in OVERSIGHT_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING12_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO5_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK8
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec_oversight(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing12(action, p, who["actor"])
            return self._eco5(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_oversight(self, a, p, actor):
        o = self.security_oversight
        if a == "oversight_review_deviation":
            # 复核人只来自令牌, 异于认领人与处置人
            return o.review_deviation(p["key"], actor,
                                      p["evidence_hash"],
                                      expected=p.get("expected"))
        if a == "oversight_record_wiring_recheck":
            # bus_state 由总线自读实况, 不信 payload 自报
            return o.record_wiring_recheck(
                actor, p["evidence_hash"],
                "on" if self.security_enforce else "off")
        if a == "oversight_wiring_cadence":
            return o.wiring_recheck_cadence(
                interval_days=p.get("interval_days"),
                now=p.get("now"))
        if a == "oversight_review_extension":
            # 复核人只来自令牌, 异于提案人与批准人
            return o.review_extension(p["extension_id"], actor,
                                      p["evidence_hash"])
        if a == "oversight_open_followup":  # 认领人只来自令牌
            return o.open_followup(p["switch_id"], actor)
        if a == "oversight_close_followup":  # 关闭人只来自令牌
            return o.close_followup(p["followup_id"], actor,
                                    p["evidence_hash"])
        if a == "oversight_patrol_pack":
            return o.patrol_handover_pack()
        if a == "oversight_sign_patrol_handover":
            # 交出人只来自令牌, 接手人业务登记须异人
            return o.sign_patrol_handover(p["pack_hash"], actor,
                                          p["receiver"])
        if a == "oversight_report":
            return o.oversight_report(
                interval_days=p.get("interval_days"))
        if a == "oversight_checkpoint":
            return {"checkpoint": o.checkpoint()}
        if a == "oversight_audit_drain":
            return o.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout8_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close8_layers": h["gen_close8_layers"],
                    "security_oversight_wired": True,
                    "pricing12_wired": True,
                    "eco_assurance_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "open_followups": sum(
                        1 for f in o.followups.values()
                        if f["status"] == "open"),
                    "pricing_disputes":
                        self.survival_review.dispute_status(),
                    "eco_monthly": {
                        m: r["status"] for m, r in
                        self.eco_closeout.monthly_reports.items()},
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS8) + list(GAPS7),
                    "verdict": "待补",
                    "note": "收口八清 security7/pricing12/"
                            "eco-service5 入总线缺口; 夜交接/"
                            "cockpit 快照/语义施工单/治理登记/"
                            "双账底稿非器官未入总线, 已知待补"
                            "不因接线消失, 未部署"}
        raise WireError(f"unknown security oversight action {a}")

    def _pricing12(self, a, p, actor):
        r = self.survival_review
        if a == "p12_review_completion":  # 复核人只来自令牌
            return r.review_completion(p["month"], p["task"], actor,
                                       p["evidence_hash"])
        if a == "p12_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p12_open_dispute":  # 开案人只来自令牌
            return r.open_dispute_case(p["month"], actor)
        if a == "p12_resolve_dispute":
            # 处置人只来自令牌, 异于登记人与复核人
            return r.resolve_dispute_case(p["month"], actor,
                                          p["outcome"],
                                          p["evidence_hash"])
        if a == "p12_dispute_status":
            return r.dispute_status()
        if a == "p12_register_switch_retest":
            # 复测人只来自令牌, 异于执行登记人
            return r.register_switch_retest(
                p["pid"], actor, p["evidence_hash"],
                fail_line=p.get("fail_line", 0.3))
        if a == "p12_register_sla_review_done":
            return r.register_sla_review_done(
                p["today"], actor, p["evidence_hash"])
        if a == "p12_propose_extension":  # 提案人只来自令牌
            return r.propose_extension(p["aid"], p["new_due"],
                                       p["reason_hash"], actor,
                                       p["today"])
        if a == "p12_approve_extension":
            # 批准人只来自令牌, 异于提案人与负责人
            return r.approve_extension(p["eid"], actor)
        if a == "p12_register_annual_review_cycle":
            return r.register_annual_review_cycle(
                p["year"], p["period_days"], p["last_reviewed"],
                actor)
        if a == "p12_annual_review_status":
            return r.annual_review_status(p["today"])
        if a == "p12_review_pack":
            return r.review_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p12_daily_pack":
            return r.daily_pack12(p["today"], p["month"])
        if a == "p12_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p12_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p12_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing12 action {a}")

    def _eco5(self, a, p, actor):
        e = self.eco_assurance
        if a == "eco5_record_scan_completion":
            # 登记人只来自令牌, 逾期 late 不洗白承器官
            return e.record_scan_completion(
                actor=actor, evidence_hash=p["evidence_hash"],
                interval_seconds=p.get("interval_seconds"),
                last_scan_ts=p.get("last_scan_ts"),
                scanned_ts=p.get("scanned_ts"))
        if a == "eco5_record_publish_receipt":
            # 仅 published 可登记, blocked 拒冒充承器官
            return e.record_publish_receipt(
                p["month"], actor=actor,
                receipt_hash=p["receipt_hash"])
        if a == "eco5_review_publish_receipt":
            # 复核人只来自令牌, 异于登记人
            return e.review_publish_receipt(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco5_propose_channel_switch":
            # 提案人只来自令牌, 健康判不过才可提案承器官
            return e.propose_channel_switch(
                p["proposal_id"], proposer=actor,
                reason_hash=p["reason_hash"])
        if a == "eco5_approve_channel_switch":  # 自批拒
            return e.approve_channel_switch(p["proposal_id"],
                                            approver=actor)
        if a == "eco5_record_switch_execution":
            # 执行登记人只来自令牌, 异于提案与批准人
            return e.record_switch_execution(
                p["proposal_id"], executor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco5_retest_channel":  # 复测人只来自令牌
            return e.retest_channel_after_switch(
                p["proposal_id"], actor=actor)
        if a == "eco5_add_review_action":
            # 负责人业务登记(action_owner 改名绕剥离)
            return e.add_review_action(
                p["action_id"], p["review_index"],
                owner=p["action_owner"], due_ts=p["due_ts"],
                title_hash=p["title_hash"])
        if a == "eco5_accept_review_action":  # 验收人只来自令牌
            return e.accept_review_action(
                p["action_id"], actor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco5_overdue_review_actions":
            return {"overdue": e.overdue_review_actions(
                now=p.get("now"))}
        if a == "eco5_add_amount_followup":
            # 跟踪不开通 amount 仍 None 承器官
            return e.add_amount_followup(
                p["decision_id"], actor=actor,
                title_hash=p["title_hash"])
        if a == "eco5_close_amount_followup":
            # 关闭人只来自令牌, 异于登记人
            return e.close_amount_followup(
                p["decision_id"], actor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco5_handover_rhythm":
            return e.handover_rhythm(
                interval_seconds=p.get("interval_seconds"),
                now=p.get("now"))
        if a == "eco5_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco5_assurance_pack":
            return e.assurance_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco5_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco5_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco5_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service5 action {a}")
