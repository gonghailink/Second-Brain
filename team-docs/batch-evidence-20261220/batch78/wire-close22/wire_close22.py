"""接线收口二十二 (batch78 逐线补位线): eco17/security18b 入总线。

承 batch77 收口二十一(eco16/security18/pricing24 入总线), 清此后
已落盘未入总线真器官缺口:
- batch77 eco-service17 十七层挂 eco_service 器官
  (EcoService...SupervisionReview base=收口二十一同一 eco16 器官,
  全代同账): 扫描复核监督(late 不洗白)、争议/升级/延期监督复核
  (不转已核验、amount=None、was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付、不自动排班/认领)、收口包。注: eco17 交付时
  仅主文件落盘(无 test/README), 本线只接线不冒充其自身测试已过。
- batch77 security18b 十九层挂 security 器官
  (SecuritySealedReReviewReviewReviewReviewReviewReview
  sealed18=收口二十一同一 security18, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核、封存包。
- batch78 pricing25 二十五代挂 pricing 器官
  (SurvivalOversightReview25 review=收口二十一同一 pricing24,
  ops/gov 一本账): 完成监督复核(late 不洗白)、争议监督复核
  (不转 confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包。注: pricing25 施工中仅主文件落盘(无 test/README)。
cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十一; security 豁免前置
策略闸承收口二, eco 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch77/wire-close21", "batch77/eco-service17",
          "batch77/security18b", "batch78/pricing25",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close21 import WireClose21, GAPS21        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service17 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)
from security18b import (                           # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReview)
from pricing25 import SurvivalOversightReview25     # noqa: E402

ECO17_ACTIONS = (
    "eco17_supervise_scan_review",
    "eco17_unsupervised_scan_reviews",
    "eco17_review_dispute_supervision",
    "eco17_review_escalation_supervision",
    "eco17_review_extension_supervision",
    "eco17_supervise_amount_review",
    "eco17_supervise_handover_review",
    "eco17_capacity_budget",
    "eco17_closure_pack",
    "eco17_checkpoint", "eco17_audit_drain", "eco17_verify")
SEC18B_ACTIONS = (
    "sec18b_review_reverify_sealed_re_review_review_review_review_review",
    "sec18b_review_disposition_sealed_re_review_review_review_review_review",
    "sec18b_review_escalation_sealed_re_review_review_review_review_review",
    "sec18b_review_handover_sealed_re_review_review_review_review_review",
    "sec18b_sealed_re_review_review_review_review_review_review_report",
    "sec18b_checkpoint", "sec18b_audit_drain")
PRICING25_ACTIONS = (
    "p25_review_completion_oversight",
    "p25_completion_review_status",
    "p25_review_dispute_oversight",
    "p25_oversee_escalation_review",
    "p25_escalation_oversight_status",
    "p25_review_sla_oversight",
    "p25_review_extension_oversight",
    "p25_review_annual_oversight",
    "p25_oversight_review_pack", "p25_daily_pack",
    "p25_checkpoint", "p25_audit_drain", "p25_verify")
USER_OK22 = {("security", "closeout22_inventory"),
             ("security",
              "sec18b_sealed_re_review_review_review_review_review_review_report"),
             ("eco_service", "eco17_unsupervised_scan_reviews"),
             ("eco_service", "eco17_capacity_budget"),
             ("eco_service", "eco17_closure_pack"),
             ("pricing", "p25_completion_review_status"),
             ("pricing", "p25_escalation_oversight_status"),
             ("pricing", "p25_oversight_review_pack"),
             ("pricing", "p25_daily_pack")}
GAPS22 = ("eco17 交付时仅主文件落盘, 其 test/README 待补",
          "pricing25 施工中仅主文件落盘, 其 test/README 待补",
          "政策真值未登记齐 enforce 默认关(承收口二至二十一)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose22(WireClose21):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco17 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview(
                base=self.eco16)
        self.security18b = \
            SecuritySealedReReviewReviewReviewReviewReviewReview(
                sealed18=self.security18)
        self.survival_oversight_review25 = SurvivalOversightReview25(
            review=self.survival_review_oversight24)

    def health(self):
        h = super().health()
        h["gen_close22_layers"] = ["eco17", "security18b", "pricing25"]
        h["eco17_wired"] = True
        h["security18b_wired"] = True
        h["pricing25_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout22_inventory"
                    or action in SEC18B_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO17_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING25_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout22_inventory"
                         or action in SEC18B_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO17_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING25_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK22
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout22_inventory":
                    return self._inventory22()
                return self._security18b(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco17(action, p, who["actor"])
            return self._pricing25(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory22(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close22_layers": h["gen_close22_layers"],
                "eco17_wired": True, "security18b_wired": True,
                "pricing25_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_report_verdict":
                    self.security18b
                    .sealed_re_review_review_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS22) + list(GAPS21),
                "verdict": "待补",
                "note": "收口二十二清 eco17/security18b/pricing25 "
                        "入总线缺口; cockpit 快照/治理/"
                        "双账底稿非器官未入总线, 已知待补不因"
                        "接线消失, 未部署"}

    def _eco17(self, a, p, actor):
        e = self.eco17
        if a == "eco17_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco17_unsupervised_scan_reviews":
            return {"unsupervised": e.unsupervised_scan_reviews()}
        if a == "eco17_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco17_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco17_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco17_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco17_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco17_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco17_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco17_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco17_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco17_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service17 action {a}")

    def _security18b(self, a, p, actor):
        s = self.security18b
        if a == "sec18b_review_reverify_sealed_re_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec18b_review_disposition_sealed_re_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec18b_review_escalation_sealed_re_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec18b_review_handover_sealed_re_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec18b_sealed_re_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec18b_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec18b_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security18b action {a}")


    def _pricing25(self, a, p, actor):
        r = self.survival_oversight_review25
        if a == "p25_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p25_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p25_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p25_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p25_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p25_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p25_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p25_review_annual_oversight":
            return r.review_annual_oversight(actor, p["evidence_hash"])
        if a == "p25_oversight_review_pack":
            return r.oversight_review_pack25(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p25_daily_pack":
            return r.daily_pack25(p["today"], p["month"])
        if a == "p25_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p25_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p25_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing25 action {a}")
