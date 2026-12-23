"""接线收口二十九 (batch85 逐线补位线): eco23/security25/pricing31 入总线。

承 batch84 收口二十八(eco22/security24/pricing30 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch85 pricing31 三十一代挂 pricing 器官
  (review=收口二十八同一 pricing30, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch85 security25 二十五层挂 security 器官
  (sealed24=收口二十八同一 security24, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核
  复核复核复核复核复核复核复核、封存包(无记录判待补)。
- batch85 eco-service23 二十三层挂 eco_service 器官
  (base=收口二十八同一 eco22, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验、
  amount=None、was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付、不自动排班/认领)、收口包。其 test/
  README 开工时未落盘, 主文件施工中落盘后入线, 待其
  test 落盘复跑。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十八; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch84/wire-close28", "batch85/eco-service23",
          "batch85/pricing31",
          "batch85/security25", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close28 import WireClose28, GAPS28        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service23 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)
from pricing31 import SurvivalOversightReview31     # noqa: E402
from security25 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

ECO23_ACTIONS = (
    "eco23_supervise_scan_review",
    "eco23_unsupervised_scan_reviews",
    "eco23_review_dispute_supervision",
    "eco23_review_escalation_supervision",
    "eco23_review_extension_supervision",
    "eco23_supervise_amount_review",
    "eco23_supervise_handover_review",
    "eco23_capacity_budget",
    "eco23_closure_pack",
    "eco23_checkpoint", "eco23_audit_drain", "eco23_verify")
SEC25_ACTIONS = (
    "sec25_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec25_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec25_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec25_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review",
    "sec25_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_report",
    "sec25_checkpoint", "sec25_audit_drain")
PRICING31_ACTIONS = (
    "p31_review_completion_oversight",
    "p31_completion_review_status",
    "p31_review_dispute_oversight",
    "p31_oversee_escalation_review",
    "p31_escalation_oversight_status",
    "p31_review_sla_oversight",
    "p31_review_extension_oversight",
    "p31_review_annual_oversight",
    "p31_oversight_review_pack", "p31_daily_pack",
    "p31_checkpoint", "p31_audit_drain", "p31_verify")
USER_OK29 = {("security", "closeout29_inventory"),
             ("security",
              "sec25_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco23_unsupervised_scan_reviews"),
             ("eco_service", "eco23_capacity_budget"),
             ("eco_service", "eco23_closure_pack"),
             ("pricing", "p31_completion_review_status"),
             ("pricing", "p31_escalation_oversight_status"),
             ("pricing", "p31_oversight_review_pack"),
             ("pricing", "p31_daily_pack")}
GAPS29 = ("政策真值未登记齐 enforce 默认关(承收口二至二十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose29(WireClose28):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco23 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview(
                base=self.eco22)
        self.security25 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed24=self.security24)
        self.survival_oversight_review31 = SurvivalOversightReview31(
            review=self.survival_review_oversight30)

    def health(self):
        h = super().health()
        h["gen_close29_layers"] = ["eco23", "security25", "pricing31"]
        h["eco23_wired"] = True
        h["pricing31_wired"] = True
        h["security25_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout29_inventory"
                    or action in SEC25_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO23_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING31_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout29_inventory"
                         or action in SEC25_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO23_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING31_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK29
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout29_inventory":
                    return self._inventory29()
                return self._security25(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco23(action, p, who["actor"])
            return self._pricing31(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory29(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close29_layers": h["gen_close29_layers"],
                "eco23_wired": True,
                "pricing31_wired": True,
                "security25_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict":
                    self.security25
                    .sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS29) + list(GAPS28),
                "verdict": "待补",
                "note": "收口二十九清 eco23/security25/pricing31 "
                        "入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官未入总线, 已知待补不因"
                        "接线消失, 未部署"}

    def _eco23(self, a, p, actor):
        e = self.eco23
        if a == "eco23_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco23_unsupervised_scan_reviews":
            return {"unsupervised": e.unsupervised_scan_reviews()}
        if a == "eco23_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco23_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco23_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco23_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco23_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco23_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco23_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco23_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco23_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco23_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service23 action {a}")

    def _security25(self, a, p, actor):
        s = self.security25
        if a == "sec25_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec25_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec25_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec25_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec25_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec25_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec25_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security25 action {a}")

    def _pricing31(self, a, p, actor):
        r = self.survival_oversight_review31
        if a == "p31_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p31_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p31_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p31_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p31_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p31_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p31_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p31_review_annual_oversight":
            return r.review_annual_oversight(actor, p["evidence_hash"])
        if a == "p31_oversight_review_pack":
            return r.oversight_review_pack31(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p31_daily_pack":
            return r.daily_pack31(p["today"], p["month"])
        if a == "p31_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p31_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p31_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing31 action {a}")
