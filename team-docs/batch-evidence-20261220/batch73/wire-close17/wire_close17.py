"""接线收口十七 (batch73 逐线补位线): pricing20/eco13 入总线。

承 batch72 收口十六(security14/pricing19 入总线), 清此后未入
总线真器官缺口:
- batch72 pricing20 监督复核再监督面挂 pricing 器官
  (SurvivalReviewOversight20 review=收口十六同一
  SurvivalOversightReview19, ops/gov 一本账): 完成复核监督
  (late 不洗白)、争议复核监督(不转 confirmed)、升级监督
  复核(未监督不可复核冒充)、SLA/延期/年度复核监督、
  复核监督包。
- batch72 eco-service13 保障监督复核闭环收口复核监督复核监督面
  挂 eco_service 器官
  (EcoServiceClosureSupervisionReviewSupervisionReview
  closure_supervision_review_supervision=收口十五同一
  EcoServiceClosureSupervisionReviewSupervision, 全代同账):
  扫描复核监督(不洗白 late)、争议/升级/延期监督复核、
  金额复核监督(不开通 amount 仍 None)、交接复核监督、
  收口复核监督复核监督包。
- batch72/73 其余件非器官不入总线: cockpit 快照 HTML、
  夜交接/治理/双账底稿, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十六; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch72/wire-close16", "batch72/pricing20",
          "batch72/eco-service13", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close16 import WireClose16, GAPS16        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing20 import SurvivalReviewOversight20     # noqa: E402
from eco_service13 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReview)

PRICING20_ACTIONS = (
    "p20_oversee_completion_review",
    "p20_completion_oversight_status",
    "p20_oversee_dispute_review",
    "p20_review_escalation_oversight",
    "p20_escalation_review_status",
    "p20_oversee_sla_review",
    "p20_oversee_extension_review",
    "p20_oversee_annual_review",
    "p20_review_oversight_pack", "p20_daily_pack",
    "p20_checkpoint", "p20_audit_drain", "p20_verify")
ECO13_ACTIONS = (
    "eco13_supervise_scan_review",
    "eco13_unsupervised_scan_reviews",
    "eco13_review_dispute_supervision",
    "eco13_review_escalation_supervision",
    "eco13_review_extension_supervision",
    "eco13_supervise_amount_review",
    "eco13_supervise_handover_review",
    "eco13_capacity_budget",
    "eco13_closure_supervision_review_supervision_review_pack",
    "eco13_checkpoint", "eco13_audit_drain", "eco13_verify")
USER_OK17 = {("security", "closeout17_inventory"),
             ("pricing", "p20_completion_oversight_status"),
             ("pricing", "p20_escalation_review_status"),
             ("pricing", "p20_review_oversight_pack"),
             ("pricing", "p20_daily_pack"),
             ("eco_service", "eco13_unsupervised_scan_reviews"),
             ("eco_service", "eco13_capacity_budget"),
             ("eco_service",
              "eco13_closure_supervision_review_supervision"
              "_review_pack")}
GAPS17 = ("政策真值未登记齐 enforce 默认关(承收口二至十六)",
          "监督复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose17(WireClose16):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_review_oversight20 = \
            SurvivalReviewOversight20(
                review=self.survival_oversight_review19)
        self.eco_closure_supervision_review_supervision_review = \
            EcoServiceClosureSupervisionReviewSupervisionReview(
                closure_supervision_review_supervision=
                self.eco_closure_supervision_review_supervision)

    def health(self):
        h = super().health()
        h["gen_close17_layers"] = ["pricing20", "eco-service13"]
        h["pricing20_wired"] = True
        h["eco13_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout17_inventory":
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING20_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO13_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout17_inventory")
                or (organ == "pricing"
                    and action in PRICING20_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO13_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK17
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory17()
            if organ == "pricing":
                return self._pricing20(action, p, who["actor"])
            return self._eco13(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory17(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close17_layers": h["gen_close17_layers"],
                "pricing20_wired": True, "eco13_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "eco_unsupervised_scan_reviews":
                    self.eco_closure_supervision_review_supervision_review
                    .unsupervised_scan_reviews(),
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS17) + list(GAPS16),
                "verdict": "待补",
                "note": "收口十七清 pricing20/eco-service13 入总线"
                        "缺口; cockpit 快照/夜交接/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _pricing20(self, a, p, actor):
        r = self.survival_review_oversight20
        if a == "p20_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p20_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p20_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p20_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p20_escalation_review_status":
            return r.escalation_review_status()
        if a == "p20_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p20_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p20_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p20_review_oversight_pack":
            return r.review_oversight_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p20_daily_pack":
            return r.daily_pack20(p["today"], p["month"])
        if a == "p20_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p20_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p20_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing20 action {a}")

    def _eco13(self, a, p, actor):
        e = self.eco_closure_supervision_review_supervision_review
        if a == "eco13_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco13_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco13_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco13_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco13_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco13_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco13_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco13_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == ("eco13_closure_supervision_review_supervision"
                 "_review_pack"):
            return e.closure_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco13_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco13_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco13_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service13 action {a}")
