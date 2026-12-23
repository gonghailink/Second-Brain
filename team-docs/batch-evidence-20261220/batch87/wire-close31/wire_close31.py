"""接线收口三十一 (batch87 逐线补位线): eco25/security27/pricing33 入总线。

承 batch86 收口三十(eco24/security26/pricing32 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch87 pricing33 三十三代挂 pricing 器官
  (review=收口三十同一 pricing32, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch87 security27 二十七层挂 security 器官
  (sealed26=收口三十同一 security26, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
- batch87 eco-service25 二十五层挂 eco_service 器官
  (base=收口三十同一 eco24, 全代同账; 其 test 施工中
  落盘): 扫描监督复核(late 不洗白)、争议/升级/延期
  监督复核(不转已核验、amount=None、was_overdue 留痕)、
  金额/交接监督复核(不开通不接支付、不自动排班/认领)、
  收口包。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch86/wire-close30", "batch87/eco-service25",
          "batch87/pricing33",
          "batch87/security27", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close30 import WireClose30, GAPS30        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service25 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)
from pricing33 import SurvivalOversightReview33     # noqa: E402
from security27 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

ECO25_ACTIONS = (
    "eco25_supervise_scan_review",
    "eco25_unsupervised_scan_reviews",
    "eco25_review_dispute_supervision",
    "eco25_review_escalation_supervision",
    "eco25_review_extension_supervision",
    "eco25_supervise_amount_review",
    "eco25_supervise_handover_review",
    "eco25_capacity_budget",
    "eco25_closure_pack",
    "eco25_checkpoint", "eco25_audit_drain", "eco25_verify")
SEC27_ACTIONS = (
    "sec27_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec27_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec27_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec27_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec27_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report",
    "sec27_checkpoint", "sec27_audit_drain")
PRICING33_ACTIONS = (
    "p33_review_completion_oversight",
    "p33_completion_review_status",
    "p33_review_dispute_oversight",
    "p33_oversee_escalation_review",
    "p33_escalation_oversight_status",
    "p33_review_sla_oversight",
    "p33_review_extension_oversight",
    "p33_review_annual_oversight",
    "p33_oversight_review_pack", "p33_daily_pack",
    "p33_checkpoint", "p33_audit_drain", "p33_verify")
USER_OK31 = {("security", "closeout31_inventory"),
             ("security",
              "sec27_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco25_unsupervised_scan_reviews"),
             ("eco_service", "eco25_capacity_budget"),
             ("eco_service", "eco25_closure_pack"),
             ("pricing", "p33_completion_review_status"),
             ("pricing", "p33_escalation_oversight_status"),
             ("pricing", "p33_oversight_review_pack"),
             ("pricing", "p33_daily_pack")}
GAPS31 = ("政策真值未登记齐 enforce 默认关(承收口二至三十)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose31(WireClose30):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco25 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview(
                base=self.eco24)
        self.security27 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed26=self.security26)
        self.survival_oversight_review33 = SurvivalOversightReview33(
            review=self.survival_review_oversight32)

    def health(self):
        h = super().health()
        h["gen_close31_layers"] = ["eco25", "security27", "pricing33"]
        h["eco25_wired"] = True
        h["pricing33_wired"] = True
        h["security27_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout31_inventory"
                    or action in SEC27_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO25_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING33_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout31_inventory"
                         or action in SEC27_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO25_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING33_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK31
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout31_inventory":
                    return self._inventory31()
                return self._security27(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco25(action, p, who["actor"])
            return self._pricing33(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory31(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close31_layers": h["gen_close31_layers"],
                "eco25_wired": True,
                "pricing33_wired": True,
                "security27_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict":
                    self.security27
                    .sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS31) + list(GAPS30),
                "verdict": "待补",
                "note": "收口三十一清 eco25/security27/pricing33 "
                        "入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官"
                        "未入总线, 已知待补不因接线消失, 未部署"}

    def _eco25(self, a, p, actor):
        e = self.eco25
        if a == "eco25_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco25_unsupervised_scan_reviews":
            return {"unsupervised": e.unsupervised_scan_reviews()}
        if a == "eco25_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco25_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco25_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco25_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco25_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco25_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco25_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco25_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco25_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco25_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service25 action {a}")

    def _security27(self, a, p, actor):
        s = self.security27
        if a == "sec27_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec27_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec27_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec27_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec27_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec27_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec27_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security27 action {a}")

    def _pricing33(self, a, p, actor):
        r = self.survival_oversight_review33
        if a == "p33_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p33_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p33_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p33_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p33_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p33_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p33_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p33_review_annual_oversight":
            return r.review_annual_oversight(actor, p["evidence_hash"])
        if a == "p33_oversight_review_pack":
            return r.oversight_review_pack33(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p33_daily_pack":
            return r.daily_pack33(p["today"], p["month"])
        if a == "p33_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p33_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p33_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing33 action {a}")
