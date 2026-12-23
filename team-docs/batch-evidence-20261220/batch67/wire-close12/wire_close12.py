"""接线收口十二 (batch67 逐线补位线): security11/pricing15/eco9 入总线。

承 batch65 收口十一(security10/pricing14/eco8 入总线), 清此后
未入总线真器官缺口:
- batch66 security11 监督复核闭环收口复核面挂 security 器官
  (SecurityReviewClosure review=收口十一同一
  SecurityClosureReview, closure/supervision/oversight/guard/
  assurance/close/gov/ops/core 同一账本): 再验证收口复核的
  复核(第六人, 真跑 watchdog)、逾期处置收口复核(第五人,
  不重置节律)、升级/交接收口复核、监督复核收口复核包、
  检查点、排水。
- batch65 pricing15 监督复核闭环收口面挂 pricing 器官
  (SurvivalOversightClosure review=收口十一同一
  SurvivalOversightReview, ops/gov 一本账): 完成复核的复核
  (第五人, late 不洗白)、争议复核的复核(不转 confirmed)、
  复测升级监督(未确认不可监督冒充)、SLA/延期复核的复核、
  年度监督复核、监督复核收口包。
- batch66 eco-service9 保障监督复核闭环再收口面挂
  eco_service 器官 (EcoServiceClosureReview
  oversight_review=收口十一同一 EcoServiceOversightReview,
  oversight/supervision/assurance/closeout/gov/ops/bridge
  同账): 扫描闭环监督(第五人, 不洗白 late)、争议监督复核
  (不转已核验)、升级/延期监督复核、金额闭环监督(不开通
  amount 仍 None)、交接闭环监督、闭环复核包。
- batch65/66 其余件非器官不入总线: cockpit-face12 快照
  HTML、night-handover7、evidence/regression/dual-ledger
  底稿, 盘点诚实登记。
身份只来自令牌(复核/监督人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十一; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch65/wire-close11", "batch66/security11",
          "batch65/pricing15", "batch66/eco-service9",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close11 import WireClose11, GAPS11        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security11 import SecurityReviewClosure         # noqa: E402
from pricing15 import SurvivalOversightClosure       # noqa: E402
from eco_service9 import EcoServiceClosureReview     # noqa: E402

SEC11_ACTIONS = (
    "sec11_review_reverify_closure",
    "sec11_review_disposition_closure",
    "sec11_review_escalation_closure",
    "sec11_review_handover_closure",
    "sec11_closure_closure_report", "sec11_checkpoint",
    "sec11_audit_drain", "closeout12_inventory")
PRICING15_ACTIONS = (
    "p15_review_completion_closure",
    "p15_completion_closure_status",
    "p15_review_dispute_closure",
    "p15_oversee_retest_escalation",
    "p15_escalation_oversight_status",
    "p15_review_sla_closure",
    "p15_review_extension_closure",
    "p15_review_annual_oversight",
    "p15_closure_pack", "p15_daily_pack",
    "p15_checkpoint", "p15_audit_drain", "p15_verify")
ECO9_ACTIONS = (
    "eco9_supervise_scan_closure",
    "eco9_unsupervised_scan_closures",
    "eco9_review_dispute_supervision",
    "eco9_review_escalation_supervision",
    "eco9_review_extension_supervision",
    "eco9_supervise_amount_closure",
    "eco9_supervise_handover_closure",
    "eco9_capacity_budget", "eco9_closure_review_pack",
    "eco9_checkpoint", "eco9_audit_drain", "eco9_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK12 = {("security", "sec11_closure_closure_report"),
             ("security", "closeout12_inventory"),
             ("pricing", "p15_completion_closure_status"),
             ("pricing", "p15_escalation_oversight_status"),
             ("pricing", "p15_closure_pack"),
             ("pricing", "p15_daily_pack"),
             ("eco_service", "eco9_unsupervised_scan_closures"),
             ("eco_service", "eco9_capacity_budget"),
             ("eco_service", "eco9_closure_review_pack")}
GAPS12 = ("政策真值未登记齐 enforce 默认关(承收口二至十一)",
          "监督复核收口/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose12(WireClose11):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 收口复核面与收口十一共享同一 review/core
        self.security_review_closure = SecurityReviewClosure(
            review=self.security_closure_review)
        # 同账: pricing15 与收口十一 14 代共享同一 ops/gov
        self.survival_oversight_closure = SurvivalOversightClosure(
            review=self.survival_oversight_review)
        # 同账: eco 九代与收口十一八代共享同一 oversight/bridge
        self.eco_closure_review = EcoServiceClosureReview(
            oversight_review=self.eco_oversight_review)

    def health(self):
        h = super().health()
        h["gen_close12_layers"] = ["security11", "pricing15",
                                   "eco-service9"]
        h["security11_wired"] = True
        h["pricing15_wired"] = True
        h["eco9_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in SEC11_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING15_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO9_ACTIONS)):
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in SEC11_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING15_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO9_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK12
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec11(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing15(action, p, who["actor"])
            return self._eco9(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec11(self, a, p, actor):
        s = self.security_review_closure
        if a == "sec11_review_reverify_closure":
            # 复核人只来自令牌, 第六人承器官
            return s.review_reverify_closure(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec11_review_disposition_closure":
            return s.review_disposition_closure(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec11_review_escalation_closure":
            return s.review_escalation_closure(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec11_review_handover_closure":
            # 复核人只来自令牌, 异于交出/接手/监督/收口复核人
            return s.review_handover_closure(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec11_closure_closure_report":
            return s.closure_closure_report(
                interval_days=p.get("interval_days"))
        if a == "sec11_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec11_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout12_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close12_layers": h["gen_close12_layers"],
                    "security11_wired": True,
                    "pricing15_wired": True,
                    "eco9_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "handover_closure_reviews":
                        len(s.handover_closure_reviews),
                    "eco_unsupervised_scan_closures":
                        self.eco_closure_review
                        .unsupervised_scan_closures(),
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS12) + list(GAPS11),
                    "verdict": "待补",
                    "note": "收口十二清 security11/pricing15/"
                            "eco-service9 入总线缺口; cockpit "
                            "快照/夜交接/证据/回归/双账底稿"
                            "非器官未入总线, 已知待补不因"
                            "接线消失, 未部署"}
        raise WireError(f"unknown security11 action {a}")

    def _pricing15(self, a, p, actor):
        r = self.survival_oversight_closure
        if a == "p15_review_completion_closure":
            # 复核人只来自令牌, 第五人承器官, late 不洗白
            return r.review_completion_closure(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p15_completion_closure_status":
            return r.completion_closure_status(p["month"])
        if a == "p15_review_dispute_closure":
            # 复核不转 confirmed 承器官
            return r.review_dispute_closure(
                p["month"], actor, p["evidence_hash"])
        if a == "p15_oversee_retest_escalation":
            # 监督人只来自令牌, 未确认不可监督承器官
            return r.oversee_retest_escalation(
                p["pid"], actor, p["evidence_hash"])
        if a == "p15_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p15_review_sla_closure":
            return r.review_sla_closure(
                actor, p["evidence_hash"])
        if a == "p15_review_extension_closure":
            return r.review_extension_closure(
                p["eid"], actor, p["evidence_hash"])
        if a == "p15_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p15_closure_pack":
            return r.closure_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p15_daily_pack":
            return r.daily_pack15(p["today"], p["month"])
        if a == "p15_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p15_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p15_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing15 action {a}")

    def _eco9(self, a, p, actor):
        e = self.eco_closure_review
        if a == "eco9_supervise_scan_closure":
            # 监督人只来自令牌, 第五人承器官, 不洗白 late
            return e.supervise_scan_closure(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco9_unsupervised_scan_closures":
            return {"unsupervised":
                    e.unsupervised_scan_closures()}
        if a == "eco9_review_dispute_supervision":
            # 复核人只来自令牌, 复核不转已核验承器官
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco9_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco9_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco9_supervise_amount_closure":
            # 监督不开通 amount 仍 None 承器官
            return e.supervise_amount_closure(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco9_supervise_handover_closure":
            return e.supervise_handover_closure(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco9_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco9_closure_review_pack":
            return e.closure_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco9_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco9_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco9_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service9 action {a}")
