"""接线收口八十 (batch136 逐线补位线): eco48/security56/pricing82 入总线。

承 batch135 收口七十九(pricing81 入总线,
eco48/security56 当时未齐诚实未接),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch110 eco-service48 四十八层挂 eco_service 器官
  (base=收口七十七同一 eco47, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch116 security56 五十六层挂 security 器官
  (sealed55=收口七十八同一 security55, 全代同账,
  guard 同一账本): 再验证/逾期处置/升级/交接封存再
  复核链、封存包无记录判待补, 封存链方法名代际
  计数 _R=43 实测。
- batch136 pricing82 八十二代挂 pricing 器官
  (review=收口七十九同一 pricing81, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至七十九; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch135/wire-close79", "batch110/eco-service48",
          "batch116/security56", "batch136/pricing82",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close79 import WireClose79, GAPS79        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing82 import SurvivalReviewOversight82     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco48 = _cls("eco_service48", "EcoServiceClosure")
Security56 = _cls("security56", "SecuritySealed")
_R = "_review" * 43
ECO48_ACTIONS = (
    "eco48_review_scan_supervision",
    "eco48_unreviewed_scan_supervisions",
    "eco48_supervise_dispute_review",
    "eco48_supervise_escalation_review",
    "eco48_supervise_extension_review",
    "eco48_review_amount_supervision",
    "eco48_review_handover_supervision",
    "eco48_capacity_budget", "eco48_closure_pack",
    "eco48_checkpoint", "eco48_audit_drain", "eco48_verify")
SEC56_ACTIONS = (
    "sec56_review_reverify_sealed_re" + _R,
    "sec56_review_disposition_sealed_re" + _R,
    "sec56_review_escalation_sealed_re" + _R,
    "sec56_review_handover_sealed_re" + _R,
    "sec56_sealed_re" + _R + "_report",
    "sec56_checkpoint", "sec56_audit_drain")
PRICING82_ACTIONS = (
    "p82_oversee_completion_review",
    "p82_completion_oversight_status",
    "p82_oversee_dispute_review",
    "p82_review_escalation_oversight",
    "p82_escalation_review_status",
    "p82_oversee_sla_review",
    "p82_oversee_extension_review",
    "p82_oversee_annual_review",
    "p82_review_oversight_pack", "p82_daily_pack",
    "p82_checkpoint", "p82_audit_drain", "p82_verify")
USER_OK80 = {("security", "closeout80_inventory"),
             ("security", "sec56_sealed_re" + _R + "_report"),
             ("eco_service", "eco48_unreviewed_scan_supervisions"),
             ("eco_service", "eco48_capacity_budget"),
             ("eco_service", "eco48_closure_pack"),
             ("pricing", "p82_completion_oversight_status"),
             ("pricing", "p82_escalation_review_status"),
             ("pricing", "p82_review_oversight_pack"),
             ("pricing", "p82_daily_pack")}
GAPS80 = ("政策真值未登记齐 enforce 默认关(承收口二至七十九)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose80(WireClose79):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco48 = Eco48(base=self.eco47)
        self.security56 = Security56(sealed55=self.security55)
        self.survival_review_oversight82 = \
            SurvivalReviewOversight82(
                review=self.survival_oversight_review81)

    def health(self):
        h = super().health()
        h["gen_close80_layers"] = ["eco-service48", "security56",
                                   "pricing82"]
        h["eco48_wired"] = True
        h["security56_wired"] = True
        h["pricing82_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout80_inventory"
                     or action in SEC56_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO48_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING82_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout80_inventory"
                      or action in SEC56_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO48_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING82_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK80
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout80_inventory":
                    return self._inventory80()
                return self._security56(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco48(action, p, who["actor"])
            return self._pricing82(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory80(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close80_layers": h["gen_close80_layers"],
                "eco48_wired": True,
                "security56_wired": True,
                "pricing82_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS80) + list(GAPS79),
                "verdict": "待补",
                "note": "收口八十清 eco48/security56/pricing82 "
                        "入总线缺口; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco48(self, a, p, actor):
        e = self.eco48
        if a == "eco48_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco48_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco48_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco48_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco48_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco48_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco48_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco48_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco48_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco48_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco48_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco48_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service48 action {a}")

    def _security56(self, a, p, actor):
        s = self.security56
        if a == "sec56_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec56_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec56_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec56_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec56_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec56_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec56_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security56 action {a}")

    def _pricing82(self, a, p, actor):
        r = self.survival_review_oversight82
        if a == "p82_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p82_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p82_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p82_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p82_escalation_review_status":
            return r.escalation_review_status()
        if a == "p82_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p82_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p82_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p82_review_oversight_pack":
            return r.review_oversight_pack82(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p82_daily_pack":
            return r.daily_pack82(p["today"], p["month"])
        if a == "p82_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p82_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p82_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing82 action {a}")
