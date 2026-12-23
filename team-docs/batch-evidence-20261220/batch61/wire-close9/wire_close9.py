"""接线收口九 (batch61 第1线): security8/pricing13/eco6 入总线。

承 batch59 收口八(security7/pricing12/eco5 入总线), 清此后
未入总线真器官缺口:
- batch60 security8 监督闭环面挂回 security 器官
  (SecuritySupervision oversight=收口八同一
  SecurityOversight, guard/assurance/close/gov/ops/core
  同一账本): 偏差复核不过再验证(异于认领/处置/原复核人,
  真跑 watchdog)、接线复核逾期处置/复核(处置不重置节律)、
  复测跟踪升级/确认、巡检交接确认/节律(接手人本人确认)、
  监督闭环包、检查点、审计排水。
- batch60 pricing13 保障监督面挂 pricing 器官
  (SurvivalOversight review=收口八同一
  SurvivalAssuranceReview, ops/gov 一本账): 完成复核监督
  (第三人, 只登记不改记录)、争议处置复核(不转 confirmed)、
  切换复测跟踪(实账转过才可关)、SLA 复核完成监督、
  延期批准复核(was_overdue 留痕)、年度复核完成登记
  (到期才推进)、监督包。
- batch59 eco-service6 保障监督面挂 eco_service 器官
  (EcoServiceSupervision assurance=收口八同一
  EcoServiceAssurance, closeout/gov/ops/bridge 同账):
  逾期扫描复核(不洗白 late)、发布回执争议(处置不转
  已核验)、切换复测跟踪(实账转过才可关)、评审行动项
  延期治理、金额跟踪复核(复核不开通 amount 仍 None)、
  交接逾期处置、监督包。
- batch59/60 其余件非器官不入总线: evidence/regression/
  dual-ledger 底稿、cockpit-face9 快照 HTML、
  night-handover5 交接登记, 盘点诚实登记。
身份只来自令牌(再验证/处置/复核/升级/确认/监督/认领/关闭/
提案/批准人一律令牌 actor, payload 自报剥离; 交接确认
receiver 即令牌 actor 本人); 秘钥扫描/幂等/熔断/审计链承
收口一至八; security 豁免前置策略闸承收口二, pricing/
eco_service 信封先过前置闸承收口三。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚
永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch59/wire-close8", "batch60/security8",
          "batch60/pricing13", "batch59/eco-service6",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close8 import WireClose8, GAPS8          # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security8 import SecuritySupervision           # noqa: E402
from pricing13 import SurvivalOversight             # noqa: E402
from eco_service6 import EcoServiceSupervision      # noqa: E402

SUPERVISION_ACTIONS = (
    "supervision_reverify_deviation",
    "supervision_record_overdue_disposition",
    "supervision_review_overdue_disposition",
    "supervision_escalate_followup",
    "supervision_acknowledge_escalation",
    "supervision_acknowledge_handover",
    "supervision_handover_ack_cadence",
    "supervision_report", "supervision_checkpoint",
    "supervision_audit_drain", "closeout9_inventory")
PRICING13_ACTIONS = (
    "p13_oversee_completion",
    "p13_completion_oversight_status",
    "p13_oversee_dispute", "p13_open_retest_tracking",
    "p13_close_retest_tracking", "p13_oversee_sla_done",
    "p13_oversee_extension",
    "p13_register_annual_review_done",
    "p13_oversight_pack", "p13_daily_pack",
    "p13_checkpoint", "p13_audit_drain", "p13_verify")
ECO6_ACTIONS = (
    "eco6_review_scan_completion",
    "eco6_unreviewed_late_scans",
    "eco6_dispute_publish_receipt",
    "eco6_resolve_receipt_dispute",
    "eco6_open_retest_tracking",
    "eco6_claim_retest_tracking",
    "eco6_close_retest_tracking",
    "eco6_propose_action_extension",
    "eco6_approve_action_extension",
    "eco6_review_amount_followup",
    "eco6_register_handover_disposition",
    "eco6_review_handover_disposition",
    "eco6_capacity_budget", "eco6_supervision_pack",
    "eco6_checkpoint", "eco6_audit_drain", "eco6_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK9 = {("security", "supervision_handover_ack_cadence"),
            ("security", "supervision_report"),
            ("security", "closeout9_inventory"),
            ("pricing", "p13_completion_oversight_status"),
            ("pricing", "p13_oversight_pack"),
            ("pricing", "p13_daily_pack"),
            ("eco_service", "eco6_unreviewed_late_scans"),
            ("eco_service", "eco6_capacity_budget"),
            ("eco_service", "eco6_supervision_pack")}
GAPS9 = ("政策真值未登记齐 enforce 默认关(承收口二至八)",
         "再验证/逾期处置/升级/交接确认节律真挂载未接",
         "S/C/费率与三指标真值未登记, 金额建议非定案",
         "争议金额团队定案真值与支付施工属保留域",
         "真排班表/通知通道/发布真通道/切换真执行未接",
         "语义原文采集入层真卡仍 0, long-en 待裁",
         "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose9(WireClose8):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 监督闭环面与收口八共享同一 oversight/core
        self.security_supervision = SecuritySupervision(
            oversight=self.security_oversight)
        # 同账: pricing13 与收口八 12 代共享同一 ops/gov
        self.survival_oversight = SurvivalOversight(
            review=self.survival_review)
        # 同账: eco 六代与收口八五代共享同一 assurance/bridge
        self.eco_supervision = EcoServiceSupervision(
            assurance=self.eco_assurance)

    def health(self):
        h = super().health()
        h["gen_close9_layers"] = ["security8", "pricing13",
                                  "eco-service6"]
        h["security_supervision_wired"] = True
        h["pricing13_wired"] = True
        h["eco_supervision_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in SUPERVISION_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING13_ACTIONS:
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
            if organ == "eco_service" and action in ECO6_ACTIONS:
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action in SUPERVISION_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING13_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO6_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK9
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec_supervision(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing13(action, p, who["actor"])
            return self._eco6(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_supervision(self, a, p, actor):
        s = self.security_supervision
        if a == "supervision_reverify_deviation":
            # 再验证人只来自令牌, 异于认领/处置/原复核人
            return s.reverify_deviation(p["key"], actor,
                                        p["evidence_hash"],
                                        expected=p.get("expected"))
        if a == "supervision_record_overdue_disposition":
            # 节律待补不登记处置冒充, 器官口径不变
            return s.record_overdue_disposition(
                actor, p["evidence_hash"],
                interval_days=p.get("interval_days"))
        if a == "supervision_review_overdue_disposition":
            # 复核人只来自令牌, 异于登记人
            return s.review_overdue_disposition(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "supervision_escalate_followup":
            # 升级登记人只来自令牌, 阈值假设缺失判待补
            return s.escalate_followup(
                p["followup_id"], actor, p["evidence_hash"],
                max_age_days=p.get("max_age_days"))
        if a == "supervision_acknowledge_escalation":
            # 确认人只来自令牌, 异于认领人与升级登记人
            return s.acknowledge_escalation(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "supervision_acknowledge_handover":
            # 接手确认须接手人本人, receiver 即令牌 actor
            return s.acknowledge_handover(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "supervision_handover_ack_cadence":
            return s.handover_ack_cadence(
                interval_days=p.get("interval_days"),
                now=p.get("now"))
        if a == "supervision_report":
            return s.supervision_report(
                interval_days=p.get("interval_days"))
        if a == "supervision_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "supervision_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout9_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close9_layers": h["gen_close9_layers"],
                    "security_supervision_wired": True,
                    "pricing13_wired": True,
                    "eco_supervision_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "reverifications":
                        len(s.reverifications),
                    "escalations": len(s.escalations),
                    "pricing_retest_open": [
                        pid for pid, t in
                        self.survival_oversight
                        .retest_tracking.items()
                        if t["status"] == "open"],
                    "eco_unreviewed_late":
                        self.eco_supervision
                        .unreviewed_late_scans(),
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS9) + list(GAPS8),
                    "verdict": "待补",
                    "note": "收口九清 security8/pricing13/"
                            "eco-service6 入总线缺口; 证据/"
                            "回归/cockpit 快照/夜交接/双账底稿"
                            "非器官未入总线, 已知待补不因接线"
                            "消失, 未部署"}
        raise WireError(f"unknown security supervision action {a}")

    def _pricing13(self, a, p, actor):
        r = self.survival_oversight
        if a == "p13_oversee_completion":
            # 监督人只来自令牌, 异于登记人与复核人
            return r.oversee_completion(p["month"], p["task"],
                                        actor, p["evidence_hash"])
        if a == "p13_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p13_oversee_dispute":
            # 复核人只来自令牌, 复核不转 confirmed
            return r.oversee_dispute(p["month"], actor,
                                     p["evidence_hash"])
        if a == "p13_open_retest_tracking":  # 认领人只来自令牌
            return r.open_retest_tracking(p["pid"], actor)
        if a == "p13_close_retest_tracking":
            # 关闭人只来自令牌, 实账转过才可关承器官
            return r.close_retest_tracking(
                p["pid"], actor, p["evidence_hash"],
                fail_line=p.get("fail_line", 0.3))
        if a == "p13_oversee_sla_done":  # 监督人只来自令牌
            return r.oversee_sla_done(actor, p["evidence_hash"])
        if a == "p13_oversee_extension":
            # 复核人只来自令牌, 异于提案/批准/负责人
            return r.oversee_extension(p["eid"], actor,
                                       p["evidence_hash"])
        if a == "p13_register_annual_review_done":
            # 登记人只来自令牌, 到期才推进承器官
            return r.register_annual_review_done(
                p["today"], actor, p["evidence_hash"])
        if a == "p13_oversight_pack":
            return r.oversight_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p13_daily_pack":
            return r.daily_pack13(p["today"], p["month"])
        if a == "p13_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p13_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p13_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing13 action {a}")

    def _eco6(self, a, p, actor):
        e = self.eco_supervision
        if a == "eco6_review_scan_completion":
            # 复核人只来自令牌, 异于登记人, 不洗白 late
            return e.review_scan_completion(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco6_unreviewed_late_scans":
            return {"unreviewed": e.unreviewed_late_scans()}
        if a == "eco6_dispute_publish_receipt":
            # 开案人只来自令牌, 仅已复核回执可争议
            return e.dispute_publish_receipt(
                p["month"], actor=actor,
                reason_hash=p["reason_hash"])
        if a == "eco6_resolve_receipt_dispute":
            # 处置人只来自令牌, 处置不转已核验承器官
            return e.resolve_receipt_dispute(
                p["month"], actor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco6_open_retest_tracking":  # 开案人只来自令牌
            return e.open_retest_tracking(p["proposal_id"],
                                          actor=actor)
        if a == "eco6_claim_retest_tracking":  # 认领人只来自令牌
            return e.claim_retest_tracking(p["proposal_id"],
                                           actor=actor)
        if a == "eco6_close_retest_tracking":
            # 关闭人只来自令牌, 实账转过才可关承器官
            return e.close_retest_tracking(
                p["proposal_id"], actor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco6_propose_action_extension":
            # 提案人只来自令牌, was_overdue 留痕承器官
            return e.propose_action_extension(
                p["extension_id"], p["action_id"], proposer=actor,
                new_due_ts=p["new_due_ts"],
                reason_hash=p["reason_hash"])
        if a == "eco6_approve_action_extension":
            # 批准人只来自令牌, 异于提案人与负责人
            return e.approve_action_extension(
                p["extension_id"], approver=actor)
        if a == "eco6_review_amount_followup":
            # 复核人只来自令牌, 复核不开通 amount 仍 None
            return e.review_amount_followup(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco6_register_handover_disposition":
            # 登记人只来自令牌, 节律不过才可登记承器官
            return e.register_handover_disposition(
                actor=actor, evidence_hash=p["evidence_hash"],
                interval_seconds=p.get("interval_seconds"),
                now=p.get("now"))
        if a == "eco6_review_handover_disposition":
            # 复核人只来自令牌, 异于登记人
            return e.review_handover_disposition(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco6_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco6_supervision_pack":
            return e.supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco6_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco6_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco6_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service6 action {a}")
