"""接线收口十一 (batch65 第1线): security10/pricing14/eco8 入总线。

承 batch63 收口十(security9/eco7 入总线), 清此后未入总线
真器官缺口:
- batch64 security10 监督复核闭环收口面挂 security 器官
  (SecurityClosureReview closure=收口十同一
  SecuritySupervisionClosure, supervision/oversight/guard/
  assurance/close/gov/ops/core 同一账本): 再验证监督复核
  的复核(第五人, 真跑 watchdog)、逾期处置监督复核(第四人,
  不重置节律)、升级监督复核、交接监督复核、监督复核收口
  包、检查点、排水。
- batch63 pricing14 保障监督复核面挂 pricing 器官
  (SurvivalOversightReview oversight=收口九同一
  SurvivalOversight, ops/gov 一本账): 完成监督复核(第四人,
  late 不洗白)、争议监督复核(不转 confirmed)、复测跟踪
  升级/确认(假设缺失判待补)、SLA/延期监督复核、年度完成
  监督、监督复核包。
- batch63 eco-service8 监督复核收口面挂 eco_service 器官
  (EcoServiceOversightReview oversight=收口十同一
  EcoServiceOversight, supervision/assurance/closeout/gov/
  ops/bridge 同账): 扫描监督复核(第四人, 不洗白 late)、
  争议复核监督(不转已核验)、升级确认监督、延期复核监督、
  金额监督复核(不开通 amount 仍 None)、交接监督复核、
  监督复核包。
- batch63/64 其余件非器官不入总线: cockpit-face11 快照
  HTML、semantic-ingest6/govern-exec11 登记、night-handover6、
  evidence/regression/dual-ledger 底稿, 盘点诚实登记。
身份只来自令牌(复核/监督/升级/确认人一律令牌 actor, payload
自报剥离); 秘钥扫描/幂等/熔断/审计链承收口一至十; security
豁免前置策略闸承收口二, pricing/eco_service 先过前置闸。
恢复不走总线。本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch63/wire-close10", "batch64/security10",
          "batch63/pricing14", "batch63/eco-service8",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close10 import WireClose10, GAPS10        # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security10 import SecurityClosureReview        # noqa: E402
from pricing14 import SurvivalOversightReview       # noqa: E402
from eco_service8 import EcoServiceOversightReview  # noqa: E402

SEC10_ACTIONS = (
    "sec10_review_reverify_review",
    "sec10_review_disposition_supervision",
    "sec10_review_escalation_supervision",
    "sec10_review_handover_supervision",
    "sec10_closure_review_report", "sec10_checkpoint",
    "sec10_audit_drain", "closeout11_inventory")
PRICING14_ACTIONS = (
    "p14_review_completion_oversight",
    "p14_completion_review_status",
    "p14_review_dispute_oversight",
    "p14_escalate_retest_tracking",
    "p14_confirm_retest_escalation",
    "p14_review_sla_oversight",
    "p14_review_extension_oversight",
    "p14_oversee_annual_done",
    "p14_oversight_review_pack", "p14_daily_pack",
    "p14_checkpoint", "p14_audit_drain", "p14_verify")
ECO8_ACTIONS = (
    "eco8_review_scan_supervision",
    "eco8_unreviewed_scan_supervisions",
    "eco8_supervise_dispute_review",
    "eco8_supervise_escalation_confirmation",
    "eco8_supervise_extension_review",
    "eco8_review_amount_supervision",
    "eco8_review_handover_supervision",
    "eco8_capacity_budget", "eco8_oversight_review_pack",
    "eco8_checkpoint", "eco8_audit_drain", "eco8_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK11 = {("security", "sec10_closure_review_report"),
             ("security", "closeout11_inventory"),
             ("pricing", "p14_completion_review_status"),
             ("pricing", "p14_oversight_review_pack"),
             ("pricing", "p14_daily_pack"),
             ("eco_service", "eco8_unreviewed_scan_supervisions"),
             ("eco_service", "eco8_capacity_budget"),
             ("eco_service", "eco8_oversight_review_pack")}
GAPS11 = ("政策真值未登记齐 enforce 默认关(承收口二至十)",
          "监督复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose11(WireClose10):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 监督复核收口面与收口十共享同一 closure/core
        self.security_closure_review = SecurityClosureReview(
            closure=self.security_closure)
        # 同账: pricing14 与收口九 13 代共享同一 ops/gov
        self.survival_oversight_review = SurvivalOversightReview(
            oversight=self.survival_oversight)
        # 同账: eco 八代与收口十七代共享同一 oversight/bridge
        self.eco_oversight_review = EcoServiceOversightReview(
            oversight=self.eco_oversight)

    def health(self):
        h = super().health()
        h["gen_close11_layers"] = ["security10", "pricing14",
                                   "eco-service8"]
        h["security10_wired"] = True
        h["pricing14_wired"] = True
        h["eco8_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in SEC10_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING14_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO8_ACTIONS)):
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in SEC10_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING14_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO8_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK11
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec10(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing14(action, p, who["actor"])
            return self._eco8(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec10(self, a, p, actor):
        s = self.security_closure_review
        if a == "sec10_review_reverify_review":
            # 复核人只来自令牌, 第五人承器官
            return s.review_reverify_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec10_review_disposition_supervision":
            return s.review_disposition_supervision(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec10_review_escalation_supervision":
            return s.review_escalation_supervision(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec10_review_handover_supervision":
            # 复核人只来自令牌, 异于交出/接手/监督人
            return s.review_handover_supervision(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec10_closure_review_report":
            return s.closure_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec10_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec10_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout11_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close11_layers": h["gen_close11_layers"],
                    "security10_wired": True,
                    "pricing14_wired": True,
                    "eco8_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "handover_supervision_reviews":
                        len(s.handover_supervision_reviews),
                    "eco_unreviewed_scan_supervisions":
                        self.eco_oversight_review
                        .unreviewed_scan_supervisions(),
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS11) + list(GAPS10),
                    "verdict": "待补",
                    "note": "收口十一清 security10/pricing14/"
                            "eco-service8 入总线缺口; cockpit "
                            "快照/语义/治理登记/夜交接/证据/"
                            "回归/双账底稿非器官未入总线, 已知"
                            "待补不因接线消失, 未部署"}
        raise WireError(f"unknown security10 action {a}")

    def _pricing14(self, a, p, actor):
        r = self.survival_oversight_review
        if a == "p14_review_completion_oversight":
            # 复核人只来自令牌, 第四人承器官, late 不洗白
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p14_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p14_review_dispute_oversight":
            # 复核不转 confirmed 承器官
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p14_escalate_retest_tracking":
            # 升级人只来自令牌, 假设缺失判待补承器官
            return r.escalate_retest_tracking(
                p["pid"], p["today"], actor,
                opened_on=p.get("opened_on"),
                max_age_days=p.get("max_age_days"))
        if a == "p14_confirm_retest_escalation":
            return r.confirm_retest_escalation(
                p["pid"], actor, p["evidence_hash"])
        if a == "p14_review_sla_oversight":
            return r.review_sla_oversight(
                actor, p["evidence_hash"])
        if a == "p14_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p14_oversee_annual_done":
            return r.oversee_annual_done(
                actor, p["evidence_hash"])
        if a == "p14_oversight_review_pack":
            return r.oversight_review_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p14_daily_pack":
            return r.daily_pack14(p["today"], p["month"])
        if a == "p14_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p14_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p14_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing14 action {a}")

    def _eco8(self, a, p, actor):
        e = self.eco_oversight_review
        if a == "eco8_review_scan_supervision":
            # 复核人只来自令牌, 第四人承器官, 不洗白 late
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco8_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco8_supervise_dispute_review":
            # 监督人只来自令牌, 监督不转已核验承器官
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco8_supervise_escalation_confirmation":
            return e.supervise_escalation_confirmation(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco8_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco8_review_amount_supervision":
            # 复核不开通 amount 仍 None 承器官
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco8_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco8_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco8_oversight_review_pack":
            return e.oversight_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco8_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco8_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco8_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service8 action {a}")
