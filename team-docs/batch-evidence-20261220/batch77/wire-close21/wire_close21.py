"""接线收口二十一 (batch77 逐线补位线): eco16/security18/pricing24 入总线。

承 batch76 收口二十(security17/pricing23 入总线, eco16 当时未落盘),
清此后已落盘未入总线真器官缺口:
- batch75 eco-service16 十六层挂 eco_service 器官
  (EcoService...Supervision base=收口十九同一 eco15 器官, 全代同账):
  扫描监督复核(late 不洗白)、争议/升级/延期复核监督(不转已核验、
  amount=None、was_overdue 留痕)、金额/交接监督复核(不开通不接支付、
  不自动排班/认领)、收口包。
- batch76 security18 十八层挂 security 器官
  (SecuritySealedReReviewReviewReviewReviewReview sealed17=收口二十
  同一 security17, 全代同一账本): 再验证/逾期处置/升级/交接封存
  再复核复核复核复核复核、封存包。注: security18 交付时仅主文件
  落盘(无 test/README), 本线只接线不冒充其自身测试已过。
- batch76 pricing24 二十四代挂 pricing 器官
  (SurvivalReviewOversight24 oversight=收口二十同一 pricing23,
  ops/gov 一本账): 完成复核监督(late 不洗白)、争议复核监督
  (不转 confirmed)、升级监督复核、SLA/延期/年度复核监督、复核监督包。
batch76/77 其余件非器官不入总线: cockpit 快照 HTML、夜交接/证据/
双账底稿, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十; security 豁免前置
策略闸承收口二, pricing/eco 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch76/wire-close20", "batch75/eco-service16",
          "batch76/security18", "batch76/pricing24",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close20 import WireClose20, GAPS20        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service16 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervision)
from security18 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReview)
from pricing24 import SurvivalReviewOversight24     # noqa: E402

ECO16_ACTIONS = (
    "eco16_review_scan_supervision",
    "eco16_unreviewed_scan_supervisions",
    "eco16_supervise_dispute_review",
    "eco16_supervise_escalation_review",
    "eco16_supervise_extension_review",
    "eco16_review_amount_supervision",
    "eco16_review_handover_supervision",
    "eco16_capacity_budget",
    "eco16_closure_pack",
    "eco16_checkpoint", "eco16_audit_drain", "eco16_verify")
SECURITY18_ACTIONS = (
    "sec18_review_reverify_sealed_re_review_review_review_review",
    "sec18_review_disposition_sealed_re_review_review_review_review",
    "sec18_review_escalation_sealed_re_review_review_review_review",
    "sec18_review_handover_sealed_re_review_review_review_review",
    "sec18_sealed_re_review_review_review_review_review_report",
    "sec18_checkpoint", "sec18_audit_drain")
PRICING24_ACTIONS = (
    "p24_oversee_completion_review",
    "p24_completion_oversight_status",
    "p24_oversee_dispute_review",
    "p24_review_escalation_oversight",
    "p24_escalation_review_status",
    "p24_oversee_sla_review",
    "p24_oversee_extension_review",
    "p24_oversee_annual_review",
    "p24_review_oversight_pack", "p24_daily_pack",
    "p24_checkpoint", "p24_audit_drain", "p24_verify")
USER_OK21 = {("security", "closeout21_inventory"),
             ("security",
              "sec18_sealed_re_review_review_review_review_review_report"),
             ("eco_service", "eco16_unreviewed_scan_supervisions"),
             ("eco_service", "eco16_capacity_budget"),
             ("eco_service", "eco16_closure_pack"),
             ("pricing", "p24_completion_oversight_status"),
             ("pricing", "p24_escalation_review_status"),
             ("pricing", "p24_review_oversight_pack"),
             ("pricing", "p24_daily_pack")}
GAPS21 = ("security18 交付时仅主文件落盘, 其 test/README 待补",
          "政策真值未登记齐 enforce 默认关(承收口二至二十)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose21(WireClose20):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco16 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervision(
                base=self.eco_closure_supervision_review_supervision_review_supervision_review)
        self.security18 = SecuritySealedReReviewReviewReviewReviewReview(
            sealed17=self.security_sealed_re_review_review_review_review)
        self.survival_review_oversight24 = SurvivalReviewOversight24(
            oversight=self.survival_oversight_review23)

    def health(self):
        h = super().health()
        h["gen_close21_layers"] = ["eco16", "security18", "pricing24"]
        h["eco16_wired"] = True
        h["security18_wired"] = True
        h["pricing24_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout21_inventory"
                    or action in SECURITY18_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO16_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING24_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout21_inventory"
                         or action in SECURITY18_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO16_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING24_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK21
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout21_inventory":
                    return self._inventory21()
                return self._security18(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco16(action, p, who["actor"])
            return self._pricing24(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory21(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close21_layers": h["gen_close21_layers"],
                "eco16_wired": True, "security18_wired": True,
                "pricing24_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_report_verdict":
                    self.security18
                    .sealed_re_review_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS21) + list(GAPS20),
                "verdict": "待补",
                "note": "收口二十一清 eco16/security18/pricing24 入"
                        "总线缺口; cockpit 快照/夜交接/证据/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco16(self, a, p, actor):
        e = self.eco16
        if a == "eco16_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco16_unreviewed_scan_supervisions":
            return {"unreviewed": e.unreviewed_scan_supervisions()}
        if a == "eco16_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco16_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco16_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco16_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco16_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco16_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco16_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco16_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco16_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco16_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service16 action {a}")

    def _security18(self, a, p, actor):
        s = self.security18
        if a == "sec18_review_reverify_sealed_re_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec18_review_disposition_sealed_re_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec18_review_escalation_sealed_re_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec18_review_handover_sealed_re_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec18_sealed_re_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec18_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec18_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security18 action {a}")

    def _pricing24(self, a, p, actor):
        r = self.survival_review_oversight24
        if a == "p24_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p24_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p24_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p24_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p24_escalation_review_status":
            return r.escalation_review_status()
        if a == "p24_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p24_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p24_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p24_review_oversight_pack":
            return r.review_oversight_pack24(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p24_daily_pack":
            return r.daily_pack24(p["today"], p["month"])
        if a == "p24_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p24_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p24_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing24 action {a}")
