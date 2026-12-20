"""接线收口五十四 (batch110 逐线补位线): security43/eco37/pricing56 入总线。

承 batch109 收口五十三(security42/eco36/pricing55 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch99 eco-service37 三十七层挂 eco_service 器官
  (base=收口五十三同一 eco36, 全代同账): 扫描复核监督
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch110 pricing56 五十六代挂 pricing 器官
  (review=收口五十三同一 pricing55, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch103 security43 四十三层挂 security 器官
  (sealed42=收口五十三同一 security42, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补 (施工中落盘, 本轮补接)。
cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至五十三; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch109/wire-close53", "batch103/security43",
          "batch99/eco-service37",
          "batch110/pricing56", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close53 import WireClose53, GAPS53        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing56 import SurvivalReviewOversight56     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security43 = _cls("security43", "SecuritySealed")
Eco37 = _cls("eco_service37", "EcoServiceClosure")
_R = "_review" * 29
_RR = "_review" * 30
SEC43_ACTIONS = (
    "sec43_review_reverify_sealed_re" + _R,
    "sec43_review_disposition_sealed_re" + _R,
    "sec43_review_escalation_sealed_re" + _R,
    "sec43_review_handover_sealed_re" + _R,
    "sec43_sealed_re" + _RR + "_report",
    "sec43_checkpoint", "sec43_audit_drain")
ECO37_ACTIONS = (
    "eco37_supervise_scan_review",
    "eco37_unsupervised_scan_reviews",
    "eco37_review_dispute_supervision",
    "eco37_review_escalation_supervision",
    "eco37_review_extension_supervision",
    "eco37_supervise_amount_review",
    "eco37_supervise_handover_review",
    "eco37_capacity_budget", "eco37_closure_pack",
    "eco37_checkpoint", "eco37_audit_drain", "eco37_verify")
PRICING56_ACTIONS = (
    "p56_oversee_completion_review",
    "p56_completion_oversight_status",
    "p56_oversee_dispute_review",
    "p56_review_escalation_oversight",
    "p56_escalation_review_status",
    "p56_oversee_sla_review",
    "p56_oversee_extension_review",
    "p56_oversee_annual_review",
    "p56_review_oversight_pack", "p56_daily_pack",
    "p56_checkpoint", "p56_audit_drain", "p56_verify")
USER_OK54 = {("security", "closeout54_inventory"),
             ("security", "sec43_sealed_re" + _RR + "_report"),
             ("eco_service", "eco37_unsupervised_scan_reviews"),
             ("eco_service", "eco37_capacity_budget"),
             ("eco_service", "eco37_closure_pack"),
             ("pricing", "p56_completion_oversight_status"),
             ("pricing", "p56_escalation_review_status"),
             ("pricing", "p56_review_oversight_pack"),
             ("pricing", "p56_daily_pack")}
GAPS54 = ("政策真值未登记齐 enforce 默认关(承收口二至五十三)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose54(WireClose53):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security43 = Security43(sealed42=self.security42)
        self.eco37 = Eco37(base=self.eco36)
        self.survival_review_oversight56 = \
            SurvivalReviewOversight56(
                review=self.survival_oversight_review55)

    def health(self):
        h = super().health()
        h["gen_close54_layers"] = ["security43", "eco-service37",
                                   "pricing56"]
        h["eco37_wired"] = True
        h["pricing56_wired"] = True
        h["security43_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout54_inventory"
                     or action in SEC43_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO37_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING56_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout54_inventory"
                         or action in SEC43_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO37_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING56_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK54
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout54_inventory":
                    return self._inventory54()
                return self._security43(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco37(action, p, who["actor"])
            return self._pricing56(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory54(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close54_layers": h["gen_close54_layers"],
                "eco37_wired": True,
                "pricing56_wired": True,
                "security43_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS54) + list(GAPS53),
                "verdict": "待补",
                "note": "收口五十四清 security43/eco37/pricing56"
                        " 入总线缺口; security43 施工中落盘补接, "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security43(self, a, p, actor):
        s = self.security43
        if a == "sec43_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec43_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec43_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec43_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec43_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec43_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec43_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security43 action {a}")

    def _eco37(self, a, p, actor):
        e = self.eco37
        if a == "eco37_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco37_unsupervised_scan_reviews":
            return {"unreviewed":
                    e.unsupervised_scan_reviews()}
        if a == "eco37_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco37_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco37_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco37_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco37_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco37_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco37_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco37_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco37_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco37_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service37 action {a}")

    def _pricing56(self, a, p, actor):
        r = self.survival_review_oversight56
        if a == "p56_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p56_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p56_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p56_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p56_escalation_review_status":
            return r.escalation_review_status()
        if a == "p56_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p56_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p56_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p56_review_oversight_pack":
            return r.review_oversight_pack56(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p56_daily_pack":
            return r.daily_pack56(p["today"], p["month"])
        if a == "p56_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p56_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p56_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing56 action {a}")
