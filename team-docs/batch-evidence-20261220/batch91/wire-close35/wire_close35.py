"""接线收口三十五 (batch91 逐线补位线): eco27/security31/pricing37 入总线。

承 batch90 收口三十四(eco26/security30/pricing36 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch91 security31 三十一层挂 security 器官
  (sealed30=收口三十四同一 security30, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
- batch91 pricing37 三十七代挂 pricing 器官
  (review=收口三十四同一 pricing36, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch89 eco-service27 二十七层挂 eco_service 器官
  (base=收口三十四同一 eco26, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(amount=None,
  was_overdue 留痕)、金额/交接监督复核、收口包。
  (施工中一度自测未绿, 转绿 12/12 且 README 落盘后本轮接。)
cockpit 快照/治理/
双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十四; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch90/wire-close34", "batch89/eco-service27", "batch91/pricing37",
          "batch91/security31", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close34 import WireClose34, GAPS34        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing37 import SurvivalOversightReview37     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco27 = _cls("eco_service27", "EcoServiceClosure")
Security31 = _cls("security31", "SecuritySealed")

ECO27_ACTIONS = (
    "eco27_supervise_scan_review",
    "eco27_unsupervised_scan_reviews",
    "eco27_review_dispute_supervision",
    "eco27_review_escalation_supervision",
    "eco27_review_extension_supervision",
    "eco27_supervise_amount_review",
    "eco27_supervise_handover_review",
    "eco27_capacity_budget",
    "eco27_closure_pack",
    "eco27_checkpoint", "eco27_audit_drain", "eco27_verify")
_R = "_review" * 18
_RR = "_review" * 19
SEC31_ACTIONS = (
    "sec31_review_reverify_sealed_re" + _R,
    "sec31_review_disposition_sealed_re" + _R,
    "sec31_review_escalation_sealed_re" + _R,
    "sec31_review_handover_sealed_re" + _R,
    "sec31_sealed_re" + _RR + "_report",
    "sec31_checkpoint", "sec31_audit_drain")
PRICING37_ACTIONS = (
    "p37_review_completion_oversight",
    "p37_completion_review_status",
    "p37_review_dispute_oversight",
    "p37_oversee_escalation_review",
    "p37_escalation_oversight_status",
    "p37_review_sla_oversight",
    "p37_review_extension_oversight",
    "p37_review_annual_oversight",
    "p37_oversight_review_pack", "p37_daily_pack",
    "p37_checkpoint", "p37_audit_drain", "p37_verify")
USER_OK35 = {("security", "closeout35_inventory"),
             ("security", "sec31_sealed_re" + _RR + "_report"),
             ("eco_service", "eco27_unsupervised_scan_reviews"),
             ("eco_service", "eco27_capacity_budget"),
             ("eco_service", "eco27_closure_pack"),
             ("pricing", "p37_completion_review_status"),
             ("pricing", "p37_escalation_oversight_status"),
             ("pricing", "p37_oversight_review_pack"),
             ("pricing", "p37_daily_pack")}
GAPS35 = ("政策真值未登记齐 enforce 默认关(承收口二至三十四)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose35(WireClose34):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco27 = Eco27(base=self.eco26)
        self.security31 = Security31(sealed30=self.security30)
        self.survival_oversight_review37 = \
            SurvivalOversightReview37(
                review=self.survival_review_oversight36)

    def health(self):
        h = super().health()
        h["gen_close35_layers"] = ["eco27", "security31",
                                   "pricing37"]
        h["eco27_wired"] = True
        h["pricing37_wired"] = True
        h["security31_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout35_inventory"
                    or action in SEC31_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO27_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING37_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout35_inventory"
                         or action in SEC31_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO27_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING37_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK35
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout35_inventory":
                    return self._inventory35()
                return self._security31(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco27(action, p, who["actor"])
            return self._pricing37(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory35(self):
        h = self.health()
        report = getattr(
            self.security31,
            "sealed_re" + _RR + "_report")()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close35_layers": h["gen_close35_layers"],
                "eco27_wired": True,
                "pricing37_wired": True,
                "security31_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict": report["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS35) + list(GAPS34),
                "verdict": "待补",
                "note": "收口三十五清 eco27/security31/"
                        "pricing37 入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco27(self, a, p, actor):
        e = self.eco27
        if a == "eco27_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco27_unsupervised_scan_reviews":
            return {"unsupervised": e.unsupervised_scan_reviews()}
        if a == "eco27_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco27_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco27_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco27_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco27_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco27_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco27_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco27_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco27_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco27_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service27 action {a}")

    def _security31(self, a, p, actor):
        s = self.security31
        if a == "sec31_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec31_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec31_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec31_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec31_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec31_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec31_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security31 action {a}")

    def _pricing37(self, a, p, actor):
        r = self.survival_oversight_review37
        if a == "p37_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p37_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p37_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p37_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p37_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p37_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p37_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p37_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p37_oversight_review_pack":
            return r.oversight_review_pack37(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p37_daily_pack":
            return r.daily_pack37(p["today"], p["month"])
        if a == "p37_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p37_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p37_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing37 action {a}")
