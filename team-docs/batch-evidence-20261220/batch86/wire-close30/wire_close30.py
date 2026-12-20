"""接线收口三十 (batch86 逐线补位线): eco24/security26/pricing32 入总线。

承 batch85 收口二十九(eco23/security25/pricing31 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch86 pricing32 三十二代挂 pricing 器官
  (oversight=收口二十九同一 pricing31, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch86 security26 二十六层挂 security 器官
  (sealed25=收口二十九同一 security25, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核
  复核复核复核复核复核复核复核复核、封存包(无记录判待补)。
- batch86 eco-service24 二十四层挂 eco_service 器官
  (base=收口二十九同一 eco23, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验、
  amount=None、was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付、不自动排班/认领)、收口包。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十九; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch85/wire-close29", "batch86/eco-service24",
          "batch86/pricing32",
          "batch86/security26", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close29 import WireClose29, GAPS29        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service24 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision)
from pricing32 import SurvivalReviewOversight32     # noqa: E402
from security26 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

ECO24_ACTIONS = (
    "eco24_review_scan_supervision",
    "eco24_unreviewed_scan_supervisions",
    "eco24_supervise_dispute_review",
    "eco24_supervise_escalation_review",
    "eco24_supervise_extension_review",
    "eco24_review_amount_supervision",
    "eco24_review_handover_supervision",
    "eco24_capacity_budget",
    "eco24_closure_pack",
    "eco24_checkpoint", "eco24_audit_drain", "eco24_verify")
SEC26_ACTIONS = (
    "sec26_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec26_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec26_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec26_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec26_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report",
    "sec26_checkpoint", "sec26_audit_drain")
PRICING32_ACTIONS = (
    "p32_oversee_completion_review",
    "p32_completion_oversight_status",
    "p32_oversee_dispute_review",
    "p32_review_escalation_oversight",
    "p32_escalation_review_status",
    "p32_oversee_sla_review",
    "p32_oversee_extension_review",
    "p32_oversee_annual_review",
    "p32_review_oversight_pack", "p32_daily_pack",
    "p32_checkpoint", "p32_audit_drain", "p32_verify")
USER_OK30 = {("security", "closeout30_inventory"),
             ("security",
              "sec26_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco24_unreviewed_scan_supervisions"),
             ("eco_service", "eco24_capacity_budget"),
             ("eco_service", "eco24_closure_pack"),
             ("pricing", "p32_completion_oversight_status"),
             ("pricing", "p32_escalation_review_status"),
             ("pricing", "p32_review_oversight_pack"),
             ("pricing", "p32_daily_pack")}
GAPS30 = ("政策真值未登记齐 enforce 默认关(承收口二至二十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose30(WireClose29):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco24 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision(
                base=self.eco23)
        self.security26 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed25=self.security25)
        self.survival_review_oversight32 = SurvivalReviewOversight32(
            oversight=self.survival_oversight_review31)

    def health(self):
        h = super().health()
        h["gen_close30_layers"] = ["eco24", "security26", "pricing32"]
        h["eco24_wired"] = True
        h["pricing32_wired"] = True
        h["security26_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout30_inventory"
                    or action in SEC26_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO24_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING32_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout30_inventory"
                         or action in SEC26_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO24_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING32_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK30
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout30_inventory":
                    return self._inventory30()
                return self._security26(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco24(action, p, who["actor"])
            return self._pricing32(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory30(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close30_layers": h["gen_close30_layers"],
                "eco24_wired": True,
                "pricing32_wired": True,
                "security26_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict":
                    self.security26
                    .sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS30) + list(GAPS29),
                "verdict": "待补",
                "note": "收口三十清 eco24/security26/pricing32 "
                        "入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官未入总线, 已知待补不因"
                        "接线消失, 未部署"}

    def _eco24(self, a, p, actor):
        e = self.eco24
        if a == "eco24_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco24_unreviewed_scan_supervisions":
            return {"unreviewed": e.unreviewed_scan_supervisions()}
        if a == "eco24_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco24_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco24_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco24_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco24_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco24_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco24_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco24_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco24_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco24_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service24 action {a}")

    def _security26(self, a, p, actor):
        s = self.security26
        if a == "sec26_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec26_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec26_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec26_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec26_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec26_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec26_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security26 action {a}")

    def _pricing32(self, a, p, actor):
        r = self.survival_review_oversight32
        if a == "p32_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p32_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p32_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p32_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p32_escalation_review_status":
            return r.escalation_review_status()
        if a == "p32_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p32_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p32_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p32_review_oversight_pack":
            return r.review_oversight_pack32(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p32_daily_pack":
            return r.daily_pack32(p["today"], p["month"])
        if a == "p32_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p32_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p32_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing32 action {a}")
