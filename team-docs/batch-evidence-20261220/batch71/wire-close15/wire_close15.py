"""接线收口十五 (batch71 逐线补位线): pricing18/eco12 入总线。

承 batch70 收口十四(security13/pricing17/eco11 入总线), 清此后
未入总线真器官缺口:
- batch70 pricing18 监督复核再监督面挂 pricing 器官
  (SurvivalReviewOversight review=收口十四同一
  SurvivalClosureOversightReview, ops/gov 一本账): 完成复核
  监督(late 不洗白)、争议复核监督(不转 confirmed)、升级
  监督复核(未监督不可复核冒充)、SLA/延期复核监督、年度
  复核监督、复核监督包。
- batch71 eco-service12 保障监督复核闭环收口复核监督复核面挂
  eco_service 器官 (EcoServiceClosureSupervisionReviewSupervision
  closure_supervision_review=收口十四同一
  EcoServiceClosureSupervisionReview, 全代同账): 扫描监督复核
  (不洗白 late)、争议复核监督(不转已核验)、升级/延期复核
  监督、金额监督复核(不开通 amount 仍 None)、交接监督复核、
  收口复核监督复核包。
- batch70/71 其余件非器官不入总线: cockpit 快照 HTML、
  夜交接/治理/证据/回归/双账底稿, 盘点诚实登记。
身份只来自令牌(复核/监督人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十四; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch70/wire-close14", "batch70/pricing18",
          "batch71/eco-service12", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close14 import WireClose14, GAPS14        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing18 import SurvivalReviewOversight       # noqa: E402
from eco_service12 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervision)

PRICING18_ACTIONS = (
    "p18_oversee_completion_review",
    "p18_completion_oversight_status",
    "p18_oversee_dispute_review",
    "p18_review_escalation_oversight",
    "p18_escalation_review_status",
    "p18_oversee_sla_review",
    "p18_oversee_extension_review",
    "p18_oversee_annual_review",
    "p18_review_oversight_pack", "p18_daily_pack",
    "p18_checkpoint", "p18_audit_drain", "p18_verify")
ECO12_ACTIONS = (
    "eco12_review_scan_supervision",
    "eco12_unreviewed_scan_supervisions",
    "eco12_supervise_dispute_review",
    "eco12_supervise_escalation_review",
    "eco12_supervise_extension_review",
    "eco12_review_amount_supervision",
    "eco12_review_handover_supervision",
    "eco12_capacity_budget",
    "eco12_closure_supervision_review_supervision_pack",
    "eco12_checkpoint", "eco12_audit_drain", "eco12_verify")
USER_OK15 = {("security", "closeout15_inventory"),
             ("pricing", "p18_completion_oversight_status"),
             ("pricing", "p18_escalation_review_status"),
             ("pricing", "p18_review_oversight_pack"),
             ("pricing", "p18_daily_pack"),
             ("eco_service",
              "eco12_unreviewed_scan_supervisions"),
             ("eco_service", "eco12_capacity_budget"),
             ("eco_service",
              "eco12_closure_supervision_review_supervision_pack")}
GAPS15 = ("政策真值未登记齐 enforce 默认关(承收口二至十四)",
          "监督复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose15(WireClose14):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_review_oversight = SurvivalReviewOversight(
            review=self.survival_closure_oversight_review)
        self.eco_closure_supervision_review_supervision = \
            EcoServiceClosureSupervisionReviewSupervision(
                closure_supervision_review=
                self.eco_closure_supervision_review)

    def health(self):
        h = super().health()
        h["gen_close15_layers"] = ["pricing18", "eco-service12"]
        h["pricing18_wired"] = True
        h["eco12_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout15_inventory":
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING18_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO12_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout15_inventory")
                or (organ == "pricing"
                    and action in PRICING18_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO12_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK15
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory15()
            if organ == "pricing":
                return self._pricing18(action, p, who["actor"])
            return self._eco12(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory15(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close15_layers": h["gen_close15_layers"],
                "pricing18_wired": True, "eco12_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "eco_unreviewed_scan_supervisions":
                    self.eco_closure_supervision_review_supervision
                    .unreviewed_scan_supervisions(),
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS15) + list(GAPS14),
                "verdict": "待补",
                "note": "收口十五清 pricing18/eco-service12 入总线"
                        "缺口; cockpit 快照/夜交接/治理/证据/回归/"
                        "双账底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing18(self, a, p, actor):
        r = self.survival_review_oversight
        if a == "p18_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p18_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p18_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p18_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p18_escalation_review_status":
            return r.escalation_review_status()
        if a == "p18_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p18_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p18_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p18_review_oversight_pack":
            return r.review_oversight_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p18_daily_pack":
            return r.daily_pack18(p["today"], p["month"])
        if a == "p18_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p18_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p18_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing18 action {a}")

    def _eco12(self, a, p, actor):
        e = self.eco_closure_supervision_review_supervision
        if a == "eco12_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco12_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco12_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco12_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco12_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco12_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco12_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco12_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco12_closure_supervision_review_supervision_pack":
            return e.closure_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco12_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco12_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco12_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service12 action {a}")
