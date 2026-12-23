"""接线收口二十七 (batch83 逐线补位线): eco21/security23/pricing29 入总线。

承 batch82 收口二十六(eco20/security22/pricing28 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch83 eco-service21 二十一层挂 eco_service 器官
  (base=收口二十六同一 eco20, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验、
  amount=None、was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付、不自动排班/认领)、收口包。
- batch83 pricing29 二十九代挂 pricing 器官
  (review=收口二十六同一 pricing28, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch83 security23 二十三层挂 security 器官
  (sealed22=收口二十六同一 security22, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核
  复核复核复核复核复核、封存包(无记录判待补)。其目录
  开工时为空、施工中落盘, 已实跑入线。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十六; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch82/wire-close26", "batch83/eco-service21",
          "batch83/pricing29", "batch83/security23",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close26 import WireClose26, GAPS26        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service21 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)
from pricing29 import SurvivalOversightReview29     # noqa: E402
from security23 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

ECO21_ACTIONS = (
    "eco21_supervise_scan_review",
    "eco21_unsupervised_scan_reviews",
    "eco21_review_dispute_supervision",
    "eco21_review_escalation_supervision",
    "eco21_review_extension_supervision",
    "eco21_supervise_amount_review",
    "eco21_supervise_handover_review",
    "eco21_capacity_budget",
    "eco21_closure_pack",
    "eco21_checkpoint", "eco21_audit_drain", "eco21_verify")
SEC23_ACTIONS = (
    "sec23_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review",
    "sec23_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review",
    "sec23_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review",
    "sec23_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review",
    "sec23_sealed_re_review_review_review_review_review_review_review_review_review_review_review_report",
    "sec23_checkpoint", "sec23_audit_drain")
PRICING29_ACTIONS = (
    "p29_review_completion_oversight",
    "p29_completion_review_status",
    "p29_review_dispute_oversight",
    "p29_oversee_escalation_review",
    "p29_escalation_oversight_status",
    "p29_review_sla_oversight",
    "p29_review_extension_oversight",
    "p29_review_annual_oversight",
    "p29_oversight_review_pack", "p29_daily_pack",
    "p29_checkpoint", "p29_audit_drain", "p29_verify")
USER_OK27 = {("security", "closeout27_inventory"),
             ("security",
              "sec23_sealed_re_review_review_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco21_unsupervised_scan_reviews"),
             ("eco_service", "eco21_capacity_budget"),
             ("eco_service", "eco21_closure_pack"),
             ("pricing", "p29_completion_review_status"),
             ("pricing", "p29_escalation_oversight_status"),
             ("pricing", "p29_oversight_review_pack"),
             ("pricing", "p29_daily_pack")}
GAPS27 = ("政策真值未登记齐 enforce 默认关(承收口二至二十六)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose27(WireClose26):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco21 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview(
                base=self.eco20)
        self.security23 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed22=self.security22)
        self.survival_oversight_review29 = SurvivalOversightReview29(
            review=self.survival_review_oversight28)

    def health(self):
        h = super().health()
        h["gen_close27_layers"] = ["eco21", "security23", "pricing29"]
        h["eco21_wired"] = True
        h["pricing29_wired"] = True
        h["security23_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout27_inventory"
                    or action in SEC23_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO21_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING29_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout27_inventory"
                         or action in SEC23_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO21_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING29_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK27
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout27_inventory":
                    return self._inventory27()
                return self._security23(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco21(action, p, who["actor"])
            return self._pricing29(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory27(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close27_layers": h["gen_close27_layers"],
                "eco21_wired": True,
                "pricing29_wired": True,
                "security23_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict":
                    self.security23
                    .sealed_re_review_review_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS27) + list(GAPS26),
                "verdict": "待补",
                "note": "收口二十七清 eco21/security23/pricing29 "
                        "入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官未入总线, 已知待补不因"
                        "接线消失, 未部署"}

    def _eco21(self, a, p, actor):
        e = self.eco21
        if a == "eco21_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco21_unsupervised_scan_reviews":
            return {"unsupervised": e.unsupervised_scan_reviews()}
        if a == "eco21_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco21_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco21_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco21_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco21_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco21_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco21_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco21_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco21_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco21_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service21 action {a}")

    def _security23(self, a, p, actor):
        s = self.security23
        if a == "sec23_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec23_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec23_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec23_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec23_sealed_re_review_review_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec23_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec23_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security23 action {a}")

    def _pricing29(self, a, p, actor):
        r = self.survival_oversight_review29
        if a == "p29_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p29_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p29_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p29_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p29_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p29_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p29_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p29_review_annual_oversight":
            return r.review_annual_oversight(actor, p["evidence_hash"])
        if a == "p29_oversight_review_pack":
            return r.oversight_review_pack29(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p29_daily_pack":
            return r.daily_pack29(p["today"], p["month"])
        if a == "p29_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p29_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p29_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing29 action {a}")
