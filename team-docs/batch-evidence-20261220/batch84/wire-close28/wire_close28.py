"""接线收口二十八 (batch84 逐线补位线): eco22/security24/pricing30 入总线。

承 batch83 收口二十七(eco21/security23/pricing29 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch84 eco-service22 二十二层挂 eco_service 器官
  (base=收口二十七同一 eco21, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验、
  amount=None、was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付、不自动排班/认领)、收口包。其 test
  开工时未落盘, 施工中落盘后复跑。
- batch84 pricing30 三十代挂 pricing 器官
  (oversight=收口二十七同一 pricing29, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch84 security24 二十四层挂 security 器官
  (sealed23=收口二十七同一 security23, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核
  复核复核复核复核复核复核、封存包(无记录判待补)。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十七; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch83/wire-close27", "batch84/eco-service22",
          "batch84/pricing30", "batch84/security24",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close27 import WireClose27, GAPS27        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service22 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision)
from pricing30 import SurvivalReviewOversight30     # noqa: E402
from security24 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

ECO22_ACTIONS = (
    "eco22_review_scan_supervision",
    "eco22_unreviewed_scan_supervisions",
    "eco22_supervise_dispute_review",
    "eco22_supervise_escalation_review",
    "eco22_supervise_extension_review",
    "eco22_review_amount_supervision",
    "eco22_review_handover_supervision",
    "eco22_capacity_budget",
    "eco22_closure_pack",
    "eco22_checkpoint", "eco22_audit_drain", "eco22_verify")
SEC24_ACTIONS = (
    "sec24_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review",
    "sec24_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review",
    "sec24_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review",
    "sec24_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review",
    "sec24_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_report",
    "sec24_checkpoint", "sec24_audit_drain")
PRICING30_ACTIONS = (
    "p30_oversee_completion_review",
    "p30_completion_oversight_status",
    "p30_oversee_dispute_review",
    "p30_review_escalation_oversight",
    "p30_escalation_review_status",
    "p30_oversee_sla_review",
    "p30_oversee_extension_review",
    "p30_oversee_annual_review",
    "p30_review_oversight_pack", "p30_daily_pack",
    "p30_checkpoint", "p30_audit_drain", "p30_verify")
USER_OK28 = {("security", "closeout28_inventory"),
             ("security",
              "sec24_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco22_unreviewed_scan_supervisions"),
             ("eco_service", "eco22_capacity_budget"),
             ("eco_service", "eco22_closure_pack"),
             ("pricing", "p30_completion_oversight_status"),
             ("pricing", "p30_escalation_review_status"),
             ("pricing", "p30_review_oversight_pack"),
             ("pricing", "p30_daily_pack")}
GAPS28 = ("政策真值未登记齐 enforce 默认关(承收口二至二十七)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose28(WireClose27):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco22 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision(
                base=self.eco21)
        self.security24 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed23=self.security23)
        self.survival_review_oversight30 = SurvivalReviewOversight30(
            oversight=self.survival_oversight_review29)

    def health(self):
        h = super().health()
        h["gen_close28_layers"] = ["eco22", "security24", "pricing30"]
        h["eco22_wired"] = True
        h["pricing30_wired"] = True
        h["security24_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout28_inventory"
                    or action in SEC24_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO22_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING30_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout28_inventory"
                         or action in SEC24_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO22_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING30_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK28
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout28_inventory":
                    return self._inventory28()
                return self._security24(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco22(action, p, who["actor"])
            return self._pricing30(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory28(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close28_layers": h["gen_close28_layers"],
                "eco22_wired": True,
                "pricing30_wired": True,
                "security24_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict":
                    self.security24
                    .sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS28) + list(GAPS27),
                "verdict": "待补",
                "note": "收口二十八清 eco22/security24/pricing30 "
                        "入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官未入总线, 已知待补不因"
                        "接线消失, 未部署"}

    def _eco22(self, a, p, actor):
        e = self.eco22
        if a == "eco22_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco22_unreviewed_scan_supervisions":
            return {"unreviewed": e.unreviewed_scan_supervisions()}
        if a == "eco22_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco22_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco22_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco22_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco22_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco22_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco22_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco22_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco22_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco22_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service22 action {a}")

    def _security24(self, a, p, actor):
        s = self.security24
        if a == "sec24_review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec24_review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec24_review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec24_review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec24_sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec24_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec24_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security24 action {a}")

    def _pricing30(self, a, p, actor):
        r = self.survival_review_oversight30
        if a == "p30_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p30_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p30_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p30_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p30_escalation_review_status":
            return r.escalation_review_status()
        if a == "p30_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p30_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p30_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p30_review_oversight_pack":
            return r.review_oversight_pack30(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p30_daily_pack":
            return r.daily_pack30(p["today"], p["month"])
        if a == "p30_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p30_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p30_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing30 action {a}")
