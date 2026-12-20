"""接线收口二十六 (batch82 逐线补位线): eco20/security22/pricing28 入总线。

承 batch81 收口二十五(eco19/security21/pricing27 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch82 eco-service20 二十层挂 eco_service 器官
  (EcoService...Supervision base=收口二十五同一 eco19,
  全代同账): 扫描监督复核(late 不洗白)、争议/升级/延期复核
  监督(不转已核验、amount=None、was_overdue 留痕)、金额/交接
  监督复核(不开通不接支付、不自动排班/认领)、收口包。
- batch82 security22 二十二层挂 security 器官
  (SecuritySealedReReview...Review sealed21=收口二十五同一
  security21, 全代同一账本): 再验证/逾期处置/升级/交接封存
  再复核复核复核复核复核复核复核复核复核、封存包(无记录判待补)。
- batch82 pricing28 二十八代挂 pricing 器官
  (SurvivalReviewOversight28 oversight=收口二十五同一 pricing27,
  ops/gov 一本账): 完成复核监督(late 不洗白)、争议复核监督
  (不转 confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。cockpit 快照/
治理/双账/夜交接底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十五; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch81/wire-close25", "batch82/eco-service20",
          "batch82/security22", "batch82/pricing28",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close25 import WireClose25, GAPS25        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service20 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision)
from security22 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)
from pricing28 import SurvivalReviewOversight28     # noqa: E402

ECO20_ACTIONS = (
    "eco20_review_scan_supervision",
    "eco20_unreviewed_scan_supervisions",
    "eco20_supervise_dispute_review",
    "eco20_supervise_escalation_review",
    "eco20_supervise_extension_review",
    "eco20_review_amount_supervision",
    "eco20_review_handover_supervision",
    "eco20_capacity_budget",
    "eco20_closure_pack",
    "eco20_checkpoint", "eco20_audit_drain", "eco20_verify")
SEC22_ACTIONS = (
    "sec22_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review",
    "sec22_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review",
    "sec22_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review",
    "sec22_review_handover_sealed_re_review_review_review_review_review_review_review_review_review",
    "sec22_sealed_re_review_review_review_review_review_review_review_review_review_review_report",
    "sec22_checkpoint", "sec22_audit_drain")
PRICING28_ACTIONS = (
    "p28_oversee_completion_review",
    "p28_completion_oversight_status",
    "p28_oversee_dispute_review",
    "p28_review_escalation_oversight",
    "p28_escalation_review_status",
    "p28_oversee_sla_review",
    "p28_oversee_extension_review",
    "p28_oversee_annual_review",
    "p28_review_oversight_pack", "p28_daily_pack",
    "p28_checkpoint", "p28_audit_drain", "p28_verify")
USER_OK26 = {("security", "closeout26_inventory"),
             ("security",
              "sec22_sealed_re_review_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco20_unreviewed_scan_supervisions"),
             ("eco_service", "eco20_capacity_budget"),
             ("eco_service", "eco20_closure_pack"),
             ("pricing", "p28_completion_oversight_status"),
             ("pricing", "p28_escalation_review_status"),
             ("pricing", "p28_review_oversight_pack"),
             ("pricing", "p28_daily_pack")}
GAPS26 = ("政策真值未登记齐 enforce 默认关(承收口二至二十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose26(WireClose25):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco20 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision(
                base=self.eco19)
        self.security22 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed21=self.security21)
        self.survival_review_oversight28 = SurvivalReviewOversight28(
            oversight=self.survival_oversight_review27)

    def health(self):
        h = super().health()
        h["gen_close26_layers"] = ["eco20", "security22", "pricing28"]
        h["eco20_wired"] = True
        h["security22_wired"] = True
        h["pricing28_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout26_inventory"
                    or action in SEC22_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO20_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING28_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout26_inventory"
                         or action in SEC22_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO20_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING28_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK26
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout26_inventory":
                    return self._inventory26()
                return self._security22(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco20(action, p, who["actor"])
            return self._pricing28(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory26(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close26_layers": h["gen_close26_layers"],
                "eco20_wired": True, "security22_wired": True,
                "pricing28_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_report_verdict":
                    self.security22
                    .sealed_re_review_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS26) + list(GAPS25),
                "verdict": "待补",
                "note": "收口二十六清 eco20/security22/pricing28 "
                        "入总线缺口; cockpit 快照/治理/"
                        "双账底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco20(self, a, p, actor):
        e = self.eco20
        if a == "eco20_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco20_unreviewed_scan_supervisions":
            return {"unreviewed": e.unreviewed_scan_supervisions()}
        if a == "eco20_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco20_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco20_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco20_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco20_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco20_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco20_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco20_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco20_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco20_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service20 action {a}")

    def _security22(self, a, p, actor):
        s = self.security22
        if a == "sec22_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec22_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec22_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec22_review_handover_sealed_re_review_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec22_sealed_re_review_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec22_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec22_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security22 action {a}")

    def _pricing28(self, a, p, actor):
        r = self.survival_review_oversight28
        if a == "p28_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p28_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p28_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p28_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p28_escalation_review_status":
            return r.escalation_review_status()
        if a == "p28_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p28_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p28_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p28_review_oversight_pack":
            return r.review_oversight_pack28(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p28_daily_pack":
            return r.daily_pack28(p["today"], p["month"])
        if a == "p28_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p28_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p28_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing28 action {a}")
