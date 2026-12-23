"""接线收口十三 (batch69 逐线补位线): security12/pricing16/eco10 入总线。

承 batch67 收口十二(security11/pricing15/eco9 入总线), 清此后
未入总线真器官缺口:
- batch68 security12 监督复核闭环收口再复核面挂 security 器官
  (SecurityFinalClosureReview review=收口十二同一
  SecurityReviewClosure, review/closure/supervision/oversight/
  guard/assurance/close/gov/ops/core 同一账本): 再验证收口
  再复核的复核(真跑 watchdog)、逾期处置收口再复核(不重置
  节律)、升级/交接收口再复核、收口再复核包、检查点、排水。
- batch67 pricing16 收口监督面挂 pricing 器官
  (SurvivalClosureOversight closure=收口十二同一
  SurvivalOversightClosure, ops/gov 一本账): 完成收口监督
  (late 不洗白)、争议收口监督(不转 confirmed)、复测升级
  监督复核(未监督不可复核冒充)、SLA/延期收口监督、年度
  收口监督、收口监督包。
- batch68 eco-service10 保障监督复核闭环收口复核面挂
  eco_service 器官 (EcoServiceClosureSupervision
  closure_review=收口十二同一 EcoServiceClosureReview,
  closure_review/oversight_review/oversight/supervision/
  assurance/closeout/gov/ops/bridge 同账): 扫描收口监督复核
  (不洗白 late)、争议复核监督(不转已核验)、升级/延期复核
  监督、金额收口监督复核(不开通 amount 仍 None)、交接收口
  监督复核、收口监督包。
- batch67/68 其余件非器官不入总线: cockpit-face13 快照
  HTML、semantic-gate-fix(闸面修, 非总线器官)、work-mode
  完善稿、evidence/regression/dual-ledger 底稿, 盘点诚实登记。
身份只来自令牌(复核/监督人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十二; security 豁免前置
策略闸承收口二, pricing/eco_service 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch67/wire-close12", "batch68/security12",
          "batch67/pricing16", "batch68/eco-service10",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close12 import WireClose12, GAPS12        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security12 import SecurityFinalClosureReview    # noqa: E402
from pricing16 import SurvivalClosureOversight       # noqa: E402
from eco_service10 import EcoServiceClosureSupervision  # noqa: E402

SEC12_ACTIONS = (
    "sec12_review_reverify_final",
    "sec12_review_disposition_final",
    "sec12_review_escalation_final",
    "sec12_review_handover_final",
    "sec12_final_closure_report", "sec12_checkpoint",
    "sec12_audit_drain", "closeout13_inventory")
PRICING16_ACTIONS = (
    "p16_oversee_completion_closure",
    "p16_completion_oversight_status",
    "p16_oversee_dispute_closure",
    "p16_review_escalation_oversight",
    "p16_escalation_review_status",
    "p16_oversee_sla_closure",
    "p16_oversee_extension_closure",
    "p16_oversee_annual_closure",
    "p16_closure_oversight_pack", "p16_daily_pack",
    "p16_checkpoint", "p16_audit_drain", "p16_verify")
ECO10_ACTIONS = (
    "eco10_review_scan_closure_supervision",
    "eco10_unreviewed_scan_closure_supervisions",
    "eco10_supervise_dispute_review",
    "eco10_supervise_escalation_review",
    "eco10_supervise_extension_review",
    "eco10_review_amount_closure_supervision",
    "eco10_review_handover_closure_supervision",
    "eco10_capacity_budget", "eco10_closure_supervision_pack",
    "eco10_checkpoint", "eco10_audit_drain", "eco10_verify")
# 任何已鉴权令牌可达(只读盘点面, 不露正文承器官)
USER_OK13 = {("security", "sec12_final_closure_report"),
             ("security", "closeout13_inventory"),
             ("pricing", "p16_completion_oversight_status"),
             ("pricing", "p16_escalation_review_status"),
             ("pricing", "p16_closure_oversight_pack"),
             ("pricing", "p16_daily_pack"),
             ("eco_service",
              "eco10_unreviewed_scan_closure_supervisions"),
             ("eco_service", "eco10_capacity_budget"),
             ("eco_service", "eco10_closure_supervision_pack")}
GAPS13 = ("政策真值未登记齐 enforce 默认关(承收口二至十二)",
          "监督复核收口再复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose13(WireClose12):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 同账: 收口再复核面与收口十二共享同一 review/core
        self.security_final_closure = SecurityFinalClosureReview(
            review=self.security_review_closure)
        # 同账: pricing16 与收口十二 15 代共享同一 ops/gov
        self.survival_closure_oversight = SurvivalClosureOversight(
            closure=self.survival_oversight_closure)
        # 同账: eco 十代与收口十二九代共享同一 closure_review/bridge
        self.eco_closure_supervision = EcoServiceClosureSupervision(
            closure_review=self.eco_closure_review)

    def health(self):
        h = super().health()
        h["gen_close13_layers"] = ["security12", "pricing16",
                                   "eco-service10"]
        h["security12_wired"] = True
        h["pricing16_wired"] = True
        h["eco10_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and action in SEC12_ACTIONS:
                # security 豁免前置闸承收口二; 复用收口三信封面
                return self._handle_close3(envelope, organ, action)
            if ((organ == "pricing"
                    and action in PRICING16_ACTIONS)
                    or (organ == "eco_service"
                        and action in ECO10_ACTIONS)):
                denied = self._gate(envelope)  # 先过前置策略闸
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security" and action in SEC12_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING16_ACTIONS)
                or (organ == "eco_service"
                    and action in ECO10_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK13
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._sec12(action, p, who["actor"])
            if organ == "pricing":
                return self._pricing16(action, p, who["actor"])
            return self._eco10(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec12(self, a, p, actor):
        s = self.security_final_closure
        if a == "sec12_review_reverify_final":
            # 复核人只来自令牌, 异人承器官
            return s.review_reverify_final(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec12_review_disposition_final":
            return s.review_disposition_final(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec12_review_escalation_final":
            return s.review_escalation_final(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec12_review_handover_final":
            # 复核人只来自令牌, 异于交出/接手/监督/收口复核/
            # 收口再复核人
            return s.review_handover_final(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec12_final_closure_report":
            return s.final_closure_report(
                interval_days=p.get("interval_days"))
        if a == "sec12_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec12_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout13_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close13_layers": h["gen_close13_layers"],
                    "security12_wired": True,
                    "pricing16_wired": True,
                    "eco10_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state":
                        self.security_close.enforce["state"],
                    "open_deviations":
                        self.security_guard
                        .open_deviations()["unresolved"],
                    "handover_final_reviews":
                        len(s.handover_final_reviews),
                    "eco_unreviewed_scan_closure_supervisions":
                        self.eco_closure_supervision
                        .unreviewed_scan_closure_supervisions(),
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS13) + list(GAPS12),
                    "verdict": "待补",
                    "note": "收口十三清 security12/pricing16/"
                            "eco-service10 入总线缺口; cockpit "
                            "快照/语义闸修/工作模式稿/证据/"
                            "回归/双账底稿非器官未入总线, "
                            "已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security12 action {a}")

    def _pricing16(self, a, p, actor):
        r = self.survival_closure_oversight
        if a == "p16_oversee_completion_closure":
            # 监督人只来自令牌, 异人承器官, late 不洗白
            return r.oversee_completion_closure(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p16_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p16_oversee_dispute_closure":
            # 监督不转 confirmed 承器官
            return r.oversee_dispute_closure(
                p["month"], actor, p["evidence_hash"])
        if a == "p16_review_escalation_oversight":
            # 复核人只来自令牌, 未监督不可复核承器官
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p16_escalation_review_status":
            return r.escalation_review_status()
        if a == "p16_oversee_sla_closure":
            return r.oversee_sla_closure(
                actor, p["evidence_hash"])
        if a == "p16_oversee_extension_closure":
            return r.oversee_extension_closure(
                p["eid"], actor, p["evidence_hash"])
        if a == "p16_oversee_annual_closure":
            return r.oversee_annual_closure(
                actor, p["evidence_hash"])
        if a == "p16_closure_oversight_pack":
            return r.closure_oversight_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p16_daily_pack":
            return r.daily_pack16(p["today"], p["month"])
        if a == "p16_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p16_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p16_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing16 action {a}")

    def _eco10(self, a, p, actor):
        e = self.eco_closure_supervision
        if a == "eco10_review_scan_closure_supervision":
            # 复核人只来自令牌, 异人承器官, 不洗白 late
            return e.review_scan_closure_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco10_unreviewed_scan_closure_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_closure_supervisions()}
        if a == "eco10_supervise_dispute_review":
            # 监督人只来自令牌, 监督不转已核验承器官
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco10_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco10_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"],
                now=p.get("now"))
        if a == "eco10_review_amount_closure_supervision":
            # 复核不开通 amount 仍 None 承器官
            return e.review_amount_closure_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco10_review_handover_closure_supervision":
            return e.review_handover_closure_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco10_capacity_budget":
            return e.capacity_budget(
                **(p.get("assumptions") or {}))
        if a == "eco10_closure_supervision_pack":
            return e.closure_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get(
                    "scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco10_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco10_audit_drain":
            rows, cursor = e.drain_audit(
                cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco10_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service10 action {a}")
