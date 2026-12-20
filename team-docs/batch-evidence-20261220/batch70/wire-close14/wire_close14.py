"""接线收口十四 (batch70 逐线补位线): security13/pricing17/eco11 入总线。

承 batch69 收口十三(security12/pricing16/eco10 入总线), 清此后
未入总线真器官缺口:
- batch70 security13 监督复核封存复核面挂 security 器官
  (SecuritySealedClosureReview final=收口十三同一
  SecurityFinalClosureReview, final/review/closure/supervision/
  oversight/guard/assurance/close/gov/ops/core 同一账本):
  再验证封存复核(真跑 watchdog)、逾期处置封存复核(不重置
  节律)、升级/交接封存复核、封存包、检查点、排水。
- batch69 pricing17 收口监督复核面挂 pricing 器官
  (SurvivalClosureOversightReview closure_oversight=收口十三
  同一 SurvivalClosureOversight, ops/gov 一本账): 完成监督
  复核(late 不洗白)、争议监督复核(不转 confirmed)、升级
  复核监督(未复核不可监督冒充)、SLA/延期监督复核、年度
  监督复核、监督复核包。
- batch70 eco-service11 保障监督复核闭环收口复核监督面挂
  eco_service 器官 (EcoServiceClosureSupervisionReview
  closure_supervision=收口十三同一 EcoServiceClosureSupervision,
  closure_supervision/closure_review/oversight_review/oversight/
  supervision/assurance/closeout/gov/ops/bridge 同账): 扫描
  收口复核监督(不洗白 late)、争议监督复核(不转已核验)、
  升级/延期监督复核、金额收口复核监督(不开通 amount 仍
  None)、交接收口复核监督、收口复核监督包。
- batch69/70 其余件非器官不入总线: cockpit 快照 HTML、
  治理/证据/双账底稿、Skill 同步稿, 盘点诚实登记。
身份只来自令牌(复核/监督人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十三; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch69/wire-close13", "batch70/security13",
          "batch69/pricing17", "batch70/eco-service11",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close13 import WireClose13, GAPS13        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security13 import SecuritySealedClosureReview   # noqa: E402
from pricing17 import SurvivalClosureOversightReview  # noqa: E402
from eco_service11 import EcoServiceClosureSupervisionReview  # noqa: E402

SEC13_ACTIONS = (
    "sec13_review_reverify_sealed",
    "sec13_review_disposition_sealed",
    "sec13_review_escalation_sealed",
    "sec13_review_handover_sealed",
    "sec13_sealed_closure_report", "sec13_checkpoint",
    "sec13_audit_drain", "closeout14_inventory")
PRICING17_ACTIONS = (
    "p17_review_completion_oversight",
    "p17_completion_review_status",
    "p17_review_dispute_oversight",
    "p17_oversee_escalation_review",
    "p17_escalation_oversight_status",
    "p17_review_sla_oversight",
    "p17_review_extension_oversight",
    "p17_review_annual_oversight",
    "p17_oversight_review_pack", "p17_daily_pack",
    "p17_checkpoint", "p17_audit_drain", "p17_verify")
ECO11_ACTIONS = (
    "eco11_supervise_scan_closure_review",
    "eco11_unsupervised_scan_closure_reviews",
    "eco11_review_dispute_supervision",
    "eco11_review_escalation_supervision",
    "eco11_review_extension_supervision",
    "eco11_supervise_amount_closure_review",
    "eco11_supervise_handover_closure_review",
    "eco11_capacity_budget",
    "eco11_closure_supervision_review_pack",
    "eco11_checkpoint", "eco11_audit_drain", "eco11_verify")
USER_OK14 = {("security", "sec13_sealed_closure_report"),
             ("security", "closeout14_inventory"),
             ("pricing", "p17_completion_review_status"),
             ("pricing", "p17_escalation_oversight_status"),
             ("pricing", "p17_oversight_review_pack"),
             ("pricing", "p17_daily_pack"),
             ("eco_service",
              "eco11_unsupervised_scan_closure_reviews"),
             ("eco_service", "eco11_capacity_budget"),
             ("eco_service",
              "eco11_closure_supervision_review_pack")}
GAPS14 = ("政策真值未登记齐 enforce 默认关(承收口二至十三)",
          "监督复核封存/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose14(WireClose13):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security_sealed_closure = SecuritySealedClosureReview(
            final=self.security_final_closure)
        self.survival_closure_oversight_review = \
            SurvivalClosureOversightReview(
                closure_oversight=self.survival_closure_oversight)
        self.eco_closure_supervision_review = \
            EcoServiceClosureSupervisionReview(
                closure_supervision=self.eco_closure_supervision)

    def health(self):
        h = super().health()
        h["gen_close14_layers"] = ["security13", "pricing17",
                                   "eco-service11"]
        h["security13_wired"] = True
        h["pricing17_wired"] = True
        h["eco11_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in SEC13_ACTIONS:
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING17_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO11_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in SEC13_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING17_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO11_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK14
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec13(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing17(action, p, who["actor"])
            return self._eco11(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec13(self, a, p, actor):
        s = self.security_sealed_closure
        if a == "sec13_review_reverify_sealed":
            return s.review_reverify_sealed(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec13_review_disposition_sealed":
            return s.review_disposition_sealed(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec13_review_escalation_sealed":
            return s.review_escalation_sealed(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec13_review_handover_sealed":
            return s.review_handover_sealed(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec13_sealed_closure_report":
            return s.sealed_closure_report(
                interval_days=p.get("interval_days"))
        if a == "sec13_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec13_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout14_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close14_layers": h["gen_close14_layers"],
                    "security13_wired": True,
                    "pricing17_wired": True,
                    "eco11_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "handover_sealed_reviews":
                        len(s.handover_sealed_reviews),
                    "eco_unsupervised_scan_closure_reviews":
                        self.eco_closure_supervision_review
                        .unsupervised_scan_closure_reviews(),
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS14) + list(GAPS13),
                    "verdict": "待补",
                    "note": "收口十四清 security13/pricing17/"
                            "eco-service11 入总线缺口; cockpit "
                            "快照/治理/证据/双账底稿非器官未入"
                            "总线, 已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security13 action {a}")

    def _pricing17(self, a, p, actor):
        r = self.survival_closure_oversight_review
        if a == "p17_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p17_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p17_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p17_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p17_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p17_review_sla_oversight":
            return r.review_sla_oversight(
                actor, p["evidence_hash"])
        if a == "p17_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p17_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p17_oversight_review_pack":
            return r.oversight_review_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p17_daily_pack":
            return r.daily_pack17(p["today"], p["month"])
        if a == "p17_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p17_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p17_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing17 action {a}")

    def _eco11(self, a, p, actor):
        e = self.eco_closure_supervision_review
        if a == "eco11_supervise_scan_closure_review":
            return e.supervise_scan_closure_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco11_unsupervised_scan_closure_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_closure_reviews()}
        if a == "eco11_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco11_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco11_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco11_supervise_amount_closure_review":
            return e.supervise_amount_closure_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco11_supervise_handover_closure_review":
            return e.supervise_handover_closure_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco11_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco11_closure_supervision_review_pack":
            return e.closure_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco11_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco11_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco11_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service11 action {a}")
