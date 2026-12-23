"""接线收口十八 (batch74 逐线补位线): security15/pricing21/eco14 入总线。

承 batch73 收口十七(pricing20/eco13 入总线), 清此后未入总线
真器官缺口:
- batch73 security15 监督复核封存再复核复核面挂 security 器官
  (SecuritySealedReReviewReview sealed14=收口十六同一
  SecuritySealedReReview, 全代同一账本): 再验证/逾期处置/升级/
  交接封存再复核复核(异人护栏承器官, 复核不重置节律不自动
  认领不自动关闸)、封存再复核复核包。
- batch73 pricing21 复核监督再复核面挂 pricing 器官
  (SurvivalOversightReview21 oversight=收口十七同一
  SurvivalReviewOversight20, ops/gov 一本账): 完成监督复核
  (late 不洗白)、争议监督复核(不转 confirmed)、升级复核
  监督(未复核不可监督冒充)、SLA/延期/年度监督复核、
  监督复核包。
- batch73 eco-service14 保障监督复核闭环收口复核监督复核监督
  复核面挂 eco_service 器官
  (EcoServiceClosureSupervisionReviewSupervisionReviewSupervision
  closure_supervision_review_supervision_review=收口十七同一
  EcoServiceClosureSupervisionReviewSupervisionReview, 全代
  同账): 扫描监督复核(不洗白 late)、争议/升级/延期复核监督、
  金额监督复核(不开通 amount 仍 None)、交接监督复核、收口包。
- batch73/74 其余件非器官不入总线: cockpit 快照 HTML、
  夜交接/治理/双账底稿, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十七; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch73/wire-close17", "batch73/security15",
          "batch73/pricing21", "batch73/eco-service14",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close17 import WireClose17, GAPS17        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security15 import SecuritySealedReReviewReview  # noqa: E402
from pricing21 import SurvivalOversightReview21     # noqa: E402
from eco_service14 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervision)

SECURITY15_ACTIONS = (
    "sec15_review_reverify_sealed_re_review",
    "sec15_review_disposition_sealed_re_review",
    "sec15_review_escalation_sealed_re_review",
    "sec15_review_handover_sealed_re_review",
    "sec15_sealed_re_review_review_report",
    "sec15_checkpoint", "sec15_audit_drain")
PRICING21_ACTIONS = (
    "p21_review_completion_oversight",
    "p21_completion_review_status",
    "p21_review_dispute_oversight",
    "p21_oversee_escalation_review",
    "p21_escalation_oversight_status",
    "p21_review_sla_oversight",
    "p21_review_extension_oversight",
    "p21_review_annual_oversight",
    "p21_oversight_review_pack", "p21_daily_pack",
    "p21_checkpoint", "p21_audit_drain", "p21_verify")
ECO14_ACTIONS = (
    "eco14_review_scan_supervision",
    "eco14_unreviewed_scan_supervisions",
    "eco14_supervise_dispute_review",
    "eco14_supervise_escalation_review",
    "eco14_supervise_extension_review",
    "eco14_review_amount_supervision",
    "eco14_review_handover_supervision",
    "eco14_capacity_budget",
    "eco14_closure_supervision_review_supervision"
    "_review_supervision_pack",
    "eco14_checkpoint", "eco14_audit_drain", "eco14_verify")
USER_OK18 = {("security", "closeout18_inventory"),
             ("security", "sec15_sealed_re_review_review_report"),
             ("pricing", "p21_completion_review_status"),
             ("pricing", "p21_escalation_oversight_status"),
             ("pricing", "p21_oversight_review_pack"),
             ("pricing", "p21_daily_pack"),
             ("eco_service", "eco14_unreviewed_scan_supervisions"),
             ("eco_service", "eco14_capacity_budget"),
             ("eco_service",
              "eco14_closure_supervision_review_supervision"
              "_review_supervision_pack")}
GAPS18 = ("政策真值未登记齐 enforce 默认关(承收口二至十七)",
          "封存再复核复核/监督复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose18(WireClose17):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security_sealed_re_review_review = \
            SecuritySealedReReviewReview(
                sealed14=self.security_sealed_re_review)
        self.survival_oversight_review21 = \
            SurvivalOversightReview21(
                oversight=self.survival_review_oversight20)
        self.eco_closure_supervision_review_supervision_review_supervision = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervision(
                closure_supervision_review_supervision_review=
                self.eco_closure_supervision_review_supervision_review)

    def health(self):
        h = super().health()
        h["gen_close18_layers"] = ["security15", "pricing21",
                                   "eco-service14"]
        h["security15_wired"] = True
        h["pricing21_wired"] = True
        h["eco14_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout18_inventory"
                    or action in SECURITY15_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING21_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO14_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout18_inventory"
                         or action in SECURITY15_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING21_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO14_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK18
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout18_inventory":
                    return self._inventory18()
                return self._security15(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing21(action, p, who["actor"])
            return self._eco14(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory18(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close18_layers": h["gen_close18_layers"],
                "security15_wired": True, "pricing21_wired": True,
                "eco14_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_re_review_review_verdict":
                    self.security_sealed_re_review_review
                    .sealed_re_review_review_report()["verdict"],
                "eco_unreviewed_scan_supervisions":
                    self.eco_closure_supervision_review_supervision_review_supervision
                    .unreviewed_scan_supervisions(),
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS18) + list(GAPS17),
                "verdict": "待补",
                "note": "收口十八清 security15/pricing21/"
                        "eco-service14 入总线缺口; cockpit 快照/"
                        "夜交接/治理/双账底稿非器官未入总线, "
                        "已知待补不因接线消失, 未部署"}

    def _security15(self, a, p, actor):
        s = self.security_sealed_re_review_review
        if a == "sec15_review_reverify_sealed_re_review":
            return s.review_reverify_sealed_re_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec15_review_disposition_sealed_re_review":
            return s.review_disposition_sealed_re_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec15_review_escalation_sealed_re_review":
            return s.review_escalation_sealed_re_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec15_review_handover_sealed_re_review":
            return s.review_handover_sealed_re_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec15_sealed_re_review_review_report":
            return s.sealed_re_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec15_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec15_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security15 action {a}")

    def _pricing21(self, a, p, actor):
        r = self.survival_oversight_review21
        if a == "p21_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p21_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p21_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p21_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p21_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p21_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p21_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p21_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p21_oversight_review_pack":
            return r.oversight_review_pack21(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p21_daily_pack":
            return r.daily_pack21(p["today"], p["month"])
        if a == "p21_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p21_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p21_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing21 action {a}")

    def _eco14(self, a, p, actor):
        e = self.eco_closure_supervision_review_supervision_review_supervision
        if a == "eco14_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco14_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco14_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco14_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco14_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco14_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco14_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco14_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == ("eco14_closure_supervision_review_supervision"
                 "_review_supervision_pack"):
            return e.closure_supervision_review_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco14_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco14_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco14_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service14 action {a}")
