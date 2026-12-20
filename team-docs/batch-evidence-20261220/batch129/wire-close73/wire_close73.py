"""接线收口七十三 (batch129 逐线补位线): eco44/security52/pricing75 入总线。

承 batch128 收口七十二(pricing74 入总线, eco44 未齐/
security52 未落盘诚实登记), 清此后已落盘未入总线真器官
缺口, import 真器官不重写:
- batch106 eco-service44 四十四层挂 eco_service 器官
  (base=收口七十同一 eco43, 全代同账): 扫描监督复核
  不洗白 late、争议/升级/延期复核监督不转已核验
  amount=None was_overdue 留痕、金额/交接监督复核
  不开通不接支付不自动排班/认领、收口包
  (收口七十二时 README 未齐, 本轮补接)。
- batch129 pricing75 七十五代挂 pricing 器官
  (oversight=收口七十二同一 pricing74, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch112 security52 五十二层挂 security 器官
  (sealed51=收口七十一同一 security51, 全代同账, guard
  同一账本): 再验证/逾期处置/升级/交接封存再复核链、
  封存包无记录判待补 (施工中落盘齐, 本轮一并接)。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至七十二; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch128/wire-close72", "batch106/eco-service44",
          "batch112/security52",
          "batch129/pricing75", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close72 import WireClose72, GAPS72        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing75 import SurvivalOversightReview75     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco44 = _cls("eco_service44", "EcoServiceClosure")
Security52 = _cls("security52", "SecuritySealed")
_R = "_review" * 39
SEC52_ACTIONS = (
    "sec52_review_reverify_sealed_re" + _R,
    "sec52_review_disposition_sealed_re" + _R,
    "sec52_review_escalation_sealed_re" + _R,
    "sec52_review_handover_sealed_re" + _R,
    "sec52_sealed_re" + _R + "_report",
    "sec52_checkpoint", "sec52_audit_drain")
ECO44_ACTIONS = (
    "eco44_review_scan_supervision",
    "eco44_unreviewed_scan_supervisions",
    "eco44_supervise_dispute_review",
    "eco44_supervise_escalation_review",
    "eco44_supervise_extension_review",
    "eco44_review_amount_supervision",
    "eco44_review_handover_supervision",
    "eco44_capacity_budget", "eco44_closure_pack",
    "eco44_checkpoint", "eco44_audit_drain", "eco44_verify")
PRICING75_ACTIONS = (
    "p75_review_completion_oversight",
    "p75_completion_review_status",
    "p75_review_dispute_oversight",
    "p75_oversee_escalation_review",
    "p75_escalation_oversight_status",
    "p75_review_sla_oversight",
    "p75_review_extension_oversight",
    "p75_review_annual_oversight",
    "p75_oversight_review_pack", "p75_daily_pack",
    "p75_checkpoint", "p75_audit_drain", "p75_verify")
USER_OK73 = {("security", "closeout73_inventory"),
             ("security", "sec52_sealed_re" + _R + "_report"),
             ("eco_service", "eco44_unreviewed_scan_supervisions"),
             ("eco_service", "eco44_capacity_budget"),
             ("eco_service", "eco44_closure_pack"),
             ("pricing", "p75_completion_review_status"),
             ("pricing", "p75_escalation_oversight_status"),
             ("pricing", "p75_oversight_review_pack"),
             ("pricing", "p75_daily_pack")}
GAPS73 = ("政策真值未登记齐 enforce 默认关(承收口二至七十二)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose73(WireClose72):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco44 = Eco44(base=self.eco43)
        self.security52 = Security52(sealed51=self.security51)
        self.survival_oversight_review75 = \
            SurvivalOversightReview75(
                oversight=self.survival_review_oversight74)

    def health(self):
        h = super().health()
        h["gen_close73_layers"] = ["eco-service44", "security52",
                                  "pricing75"]
        h["eco44_wired"] = True
        h["pricing75_wired"] = True
        h["security52_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout73_inventory"
                     or action in SEC52_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO44_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING75_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout73_inventory"
                      or action in SEC52_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO44_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING75_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK73
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout73_inventory":
                    return self._inventory73()
                return self._security52(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco44(action, p, who["actor"])
            return self._pricing75(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory73(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close73_layers": h["gen_close73_layers"],
                "eco44_wired": True,
                "pricing75_wired": True,
                "security52_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS73) + list(GAPS72),
                "verdict": "待补",
                "note": "收口七十三清 eco44/security52/pricing75 入总线"
                        "缺口; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security52(self, a, p, actor):
        s = self.security52
        if a == "sec52_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec52_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec52_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec52_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec52_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec52_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec52_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security52 action {a}")

    def _eco44(self, a, p, actor):
        e = self.eco44
        if a == "eco44_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco44_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco44_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco44_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco44_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco44_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco44_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco44_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco44_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco44_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco44_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco44_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service44 action {a}")

    def _pricing75(self, a, p, actor):
        r = self.survival_oversight_review75
        if a == "p75_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p75_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p75_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p75_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p75_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p75_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p75_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p75_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p75_oversight_review_pack":
            return r.oversight_review_pack75(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p75_daily_pack":
            return r.daily_pack75(p["today"], p["month"])
        if a == "p75_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p75_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p75_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing75 action {a}")
