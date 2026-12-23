"""接线收口十九 (batch75 逐线补位线): security16/pricing22/eco15 入总线。

承 batch74 收口十八(security15/pricing21/eco14 入总线), 清此后
未入总线真器官缺口:
- batch74 security16 监督复核封存再复核复核复核面挂 security
  器官 (SecuritySealedReReviewReviewReview sealed15=收口十八
  同一 SecuritySealedReReviewReview, 全代同一账本): 再验证/
  逾期处置/升级/交接封存再复核复核复核(异人护栏承器官, 复核
  不重置节律不自动认领不自动关闸)、封存再复核复核复核包。
- batch74 pricing22 复核监督再复核面挂 pricing 器官
  (SurvivalReviewOversight22 review=收口十八同一
  SurvivalOversightReview21, ops/gov 一本账): 完成复核监督
  (late 不洗白)、争议复核监督(不转 confirmed)、升级监督
  复核(未监督不可复核冒充)、SLA/延期/年度复核监督、
  复核监督包。
- batch74 eco-service15 保障监督复核闭环收口复核监督复核监督
  复核监督面挂 eco_service 器官
  (EcoServiceClosureSupervisionReviewSupervisionReview
  SupervisionReview base=收口十八同一
  EcoServiceClosureSupervisionReviewSupervisionReviewSupervision,
  全代同账): 扫描复核监督(不洗白 late)、争议/升级/延期监督
  复核、金额复核监督(不开通 amount 仍 None)、交接复核监督、
  收口包。
- batch74/75 其余件非器官不入总线: cockpit 快照 HTML、
  夜交接/治理/双账底稿, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十八; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch74/wire-close18", "batch74/security16",
          "batch74/pricing22", "batch74/eco-service15",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close18 import WireClose18, GAPS18        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security16 import SecuritySealedReReviewReviewReview  # noqa: E402
from pricing22 import SurvivalReviewOversight22     # noqa: E402
from eco_service15 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReview)

SECURITY16_ACTIONS = (
    "sec16_review_reverify_sealed_re_review_review",
    "sec16_review_disposition_sealed_re_review_review",
    "sec16_review_escalation_sealed_re_review_review",
    "sec16_review_handover_sealed_re_review_review",
    "sec16_sealed_re_review_review_review_report",
    "sec16_checkpoint", "sec16_audit_drain")
PRICING22_ACTIONS = (
    "p22_oversee_completion_review",
    "p22_completion_oversight_status",
    "p22_oversee_dispute_review",
    "p22_review_escalation_oversight",
    "p22_escalation_review_status",
    "p22_oversee_sla_review",
    "p22_oversee_extension_review",
    "p22_oversee_annual_review",
    "p22_review_oversight_pack", "p22_daily_pack",
    "p22_checkpoint", "p22_audit_drain", "p22_verify")
ECO15_ACTIONS = (
    "eco15_supervise_scan_review",
    "eco15_unsupervised_scan_reviews",
    "eco15_review_dispute_supervision",
    "eco15_review_escalation_supervision",
    "eco15_review_extension_supervision",
    "eco15_supervise_amount_review",
    "eco15_supervise_handover_review",
    "eco15_capacity_budget",
    "eco15_closure_supervision_review_supervision"
    "_review_supervision_review_pack",
    "eco15_checkpoint", "eco15_audit_drain", "eco15_verify")
USER_OK19 = {("security", "closeout19_inventory"),
             ("security",
              "sec16_sealed_re_review_review_review_report"),
             ("pricing", "p22_completion_oversight_status"),
             ("pricing", "p22_escalation_review_status"),
             ("pricing", "p22_review_oversight_pack"),
             ("pricing", "p22_daily_pack"),
             ("eco_service", "eco15_unsupervised_scan_reviews"),
             ("eco_service", "eco15_capacity_budget"),
             ("eco_service",
              "eco15_closure_supervision_review_supervision"
              "_review_supervision_review_pack")}
GAPS19 = ("政策真值未登记齐 enforce 默认关(承收口二至十八)",
          "封存再复核复核复核/复核监督/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose19(WireClose18):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security_sealed_re_review_review_review = \
            SecuritySealedReReviewReviewReview(
                sealed15=self.security_sealed_re_review_review)
        self.survival_review_oversight22 = \
            SurvivalReviewOversight22(
                review=self.survival_oversight_review21)
        self.eco_closure_supervision_review_supervision_review_supervision_review = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReview(
                base=self.eco_closure_supervision_review_supervision_review_supervision)

    def health(self):
        h = super().health()
        h["gen_close19_layers"] = ["security16", "pricing22",
                                   "eco-service15"]
        h["security16_wired"] = True
        h["pricing22_wired"] = True
        h["eco15_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout19_inventory"
                    or action in SECURITY16_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING22_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO15_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout19_inventory"
                         or action in SECURITY16_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING22_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO15_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK19
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout19_inventory":
                    return self._inventory19()
                return self._security16(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing22(action, p, who["actor"])
            return self._eco15(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory19(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close19_layers": h["gen_close19_layers"],
                "security16_wired": True, "pricing22_wired": True,
                "eco15_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_re_review_review_review_verdict":
                    self.security_sealed_re_review_review_review
                    .sealed_re_review_review_review_report()["verdict"],
                "eco_unsupervised_scan_reviews":
                    self.eco_closure_supervision_review_supervision_review_supervision_review
                    .unsupervised_scan_reviews(),
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS19) + list(GAPS18),
                "verdict": "待补",
                "note": "收口十九清 security16/pricing22/"
                        "eco-service15 入总线缺口; cockpit 快照/"
                        "夜交接/治理/双账底稿非器官未入总线, "
                        "已知待补不因接线消失, 未部署"}

    def _security16(self, a, p, actor):
        s = self.security_sealed_re_review_review_review
        if a == "sec16_review_reverify_sealed_re_review_review":
            return s.review_reverify_sealed_re_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec16_review_disposition_sealed_re_review_review":
            return s.review_disposition_sealed_re_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec16_review_escalation_sealed_re_review_review":
            return s.review_escalation_sealed_re_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec16_review_handover_sealed_re_review_review":
            return s.review_handover_sealed_re_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec16_sealed_re_review_review_review_report":
            return s.sealed_re_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec16_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec16_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security16 action {a}")

    def _pricing22(self, a, p, actor):
        r = self.survival_review_oversight22
        if a == "p22_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p22_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p22_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p22_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p22_escalation_review_status":
            return r.escalation_review_status()
        if a == "p22_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p22_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p22_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p22_review_oversight_pack":
            return r.review_oversight_pack22(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p22_daily_pack":
            return r.daily_pack22(p["today"], p["month"])
        if a == "p22_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p22_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p22_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing22 action {a}")

    def _eco15(self, a, p, actor):
        e = self.eco_closure_supervision_review_supervision_review_supervision_review
        if a == "eco15_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco15_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco15_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco15_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco15_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco15_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco15_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco15_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == ("eco15_closure_supervision_review_supervision"
                 "_review_supervision_review_pack"):
            return e.closure_supervision_review_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco15_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco15_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco15_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service15 action {a}")
