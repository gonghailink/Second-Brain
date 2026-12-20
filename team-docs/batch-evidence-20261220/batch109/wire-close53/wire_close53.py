"""接线收口五十三 (batch109 逐线补位线): security42/eco36/pricing55 入总线。

承 batch108 收口五十二(pricing54 入总线; security42/eco36
当时未齐诚实登记未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch98 eco-service36 三十六层挂 eco_service 器官
  (base=收口五十一同一 eco35, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch109 pricing55 五十五代挂 pricing 器官
  (oversight=收口五十二同一 pricing54, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch102 security42 四十二层挂 security 器官
  (sealed41=收口五十一同一 security41, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补 (施工中 README 落盘, 本轮补接)。
cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至五十二; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch108/wire-close52", "batch102/security42",
          "batch98/eco-service36",
          "batch109/pricing55", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close52 import WireClose52, GAPS52        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing55 import SurvivalOversightReview55     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security42 = _cls("security42", "SecuritySealed")
Eco36 = _cls("eco_service36", "EcoServiceClosure")
_R = "_review" * 28
_RR = "_review" * 29
SEC42_ACTIONS = (
    "sec42_review_reverify_sealed_re" + _R,
    "sec42_review_disposition_sealed_re" + _R,
    "sec42_review_escalation_sealed_re" + _R,
    "sec42_review_handover_sealed_re" + _R,
    "sec42_sealed_re" + _RR + "_report",
    "sec42_checkpoint", "sec42_audit_drain")
ECO36_ACTIONS = (
    "eco36_review_scan_supervision",
    "eco36_unreviewed_scan_supervisions",
    "eco36_supervise_dispute_review",
    "eco36_supervise_escalation_review",
    "eco36_supervise_extension_review",
    "eco36_review_amount_supervision",
    "eco36_review_handover_supervision",
    "eco36_capacity_budget", "eco36_closure_pack",
    "eco36_checkpoint", "eco36_audit_drain", "eco36_verify")
PRICING55_ACTIONS = (
    "p55_review_completion_oversight",
    "p55_completion_review_status",
    "p55_review_dispute_oversight",
    "p55_oversee_escalation_review",
    "p55_escalation_oversight_status",
    "p55_review_sla_oversight",
    "p55_review_extension_oversight",
    "p55_review_annual_oversight",
    "p55_oversight_review_pack", "p55_daily_pack",
    "p55_checkpoint", "p55_audit_drain", "p55_verify")
USER_OK53 = {("security", "closeout53_inventory"),
             ("security", "sec42_sealed_re" + _RR + "_report"),
             ("eco_service", "eco36_unreviewed_scan_supervisions"),
             ("eco_service", "eco36_capacity_budget"),
             ("eco_service", "eco36_closure_pack"),
             ("pricing", "p55_completion_review_status"),
             ("pricing", "p55_escalation_oversight_status"),
             ("pricing", "p55_oversight_review_pack"),
             ("pricing", "p55_daily_pack")}
GAPS53 = ("政策真值未登记齐 enforce 默认关(承收口二至五十二)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose53(WireClose52):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security42 = Security42(sealed41=self.security41)
        self.eco36 = Eco36(base=self.eco35)
        self.survival_oversight_review55 = \
            SurvivalOversightReview55(
                oversight=self.survival_review_oversight54)

    def health(self):
        h = super().health()
        h["gen_close53_layers"] = ["security42", "eco-service36",
                                   "pricing55"]
        h["eco36_wired"] = True
        h["pricing55_wired"] = True
        h["security42_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout53_inventory"
                     or action in SEC42_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO36_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING55_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout53_inventory"
                         or action in SEC42_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO36_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING55_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK53
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout53_inventory":
                    return self._inventory53()
                return self._security42(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco36(action, p, who["actor"])
            return self._pricing55(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory53(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close53_layers": h["gen_close53_layers"],
                "eco36_wired": True,
                "pricing55_wired": True,
                "security42_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS53) + list(GAPS52),
                "verdict": "待补",
                "note": "收口五十三清 security42/eco36/pricing55 入总线"
                        "缺口; security42 未齐诚实登记未接, "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security42(self, a, p, actor):
        s = self.security42
        if a == "sec42_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec42_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec42_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec42_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec42_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec42_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec42_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security42 action {a}")

    def _eco36(self, a, p, actor):
        e = self.eco36
        if a == "eco36_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco36_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco36_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco36_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco36_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco36_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco36_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco36_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco36_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco36_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco36_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco36_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service36 action {a}")

    def _pricing55(self, a, p, actor):
        r = self.survival_oversight_review55
        if a == "p55_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p55_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p55_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p55_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p55_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p55_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p55_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p55_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p55_oversight_review_pack":
            return r.oversight_review_pack55(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p55_daily_pack":
            return r.daily_pack55(p["today"], p["month"])
        if a == "p55_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p55_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p55_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing55 action {a}")
