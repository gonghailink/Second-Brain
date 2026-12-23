"""接线收口九十三 (batch149 逐线补位线): eco57/security64/pricing95 入总线。

承 batch148 收口九十二(eco56/security63/pricing94 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch119 eco-service57 五十七层挂 eco_service 器官
  (base=收口九十二同一 eco56, 全代同账; 施工中落盘齐
  后本轮补接): 扫描复核监督(late 不洗白)、争议/升级/
  延期监督复核(不转已核验 amount=None was_overdue
  留痕)、金额/交接复核监督(不开通不接支付不自动
  排班/认领)、收口包。
- batch124 security64 六十四层挂 security 器官
  (sealed63=收口九十二同一 security63, 全代同账;
  施工中落盘齐后本轮补接): 再验证/逾期处置/升级/交接
  封存再复核链、封存包无记录判待补。
- batch149 pricing95 九十五代挂 pricing 器官
  (oversight=收口九十二同一 pricing94, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service58/security65 施工时未落盘(无目录),
eco58_wired/security65_wired=False 诚实登记不冒充,
待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十二; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch148/wire-close92", "batch119/eco-service57",
          "batch124/security64",
          "batch149/pricing95",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close92 import WireClose92, GAPS92        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing95 import SurvivalOversightReview95     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco57 = _cls("eco_service57", "EcoServiceClosure")
Security64 = _cls("security64", "SecuritySealed")
_R = "_review" * 51
SEC64_ACTIONS = (
    "sec64_review_reverify_sealed_re" + _R,
    "sec64_review_disposition_sealed_re" + _R,
    "sec64_review_escalation_sealed_re" + _R,
    "sec64_review_handover_sealed_re" + _R,
    "sec64_sealed_re" + _R + "_report",
    "sec64_checkpoint", "sec64_audit_drain")

ECO57_ACTIONS = (
    "eco57_supervise_scan_review",
    "eco57_unsupervised_scan_reviews",
    "eco57_review_dispute_supervision",
    "eco57_review_escalation_supervision",
    "eco57_review_extension_supervision",
    "eco57_supervise_amount_review",
    "eco57_supervise_handover_review",
    "eco57_capacity_budget", "eco57_closure_pack",
    "eco57_checkpoint", "eco57_audit_drain", "eco57_verify")
PRICING95_ACTIONS = (
    "p95_review_completion_oversight",
    "p95_completion_review_status",
    "p95_review_dispute_oversight",
    "p95_oversee_escalation_review",
    "p95_escalation_oversight_status",
    "p95_review_sla_oversight",
    "p95_review_extension_oversight",
    "p95_review_annual_oversight",
    "p95_oversight_review_pack", "p95_daily_pack",
    "p95_checkpoint", "p95_audit_drain", "p95_verify")
USER_OK93 = {("security", "closeout93_inventory"),
             ("security", "sec64_sealed_re" + _R + "_report"),
             ("eco_service", "eco57_unsupervised_scan_reviews"),
             ("eco_service", "eco57_capacity_budget"),
             ("eco_service", "eco57_closure_pack"),
             ("pricing", "p95_completion_review_status"),
             ("pricing", "p95_escalation_oversight_status"),
             ("pricing", "p95_oversight_review_pack"),
             ("pricing", "p95_daily_pack")}
GAPS93 = ("eco-service58/security65 未落盘未接, "
          "待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至九十二)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose93(WireClose92):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco57 = Eco57(base=self.eco56)
        self.security64 = Security64(sealed63=self.security63)
        self.survival_oversight_review95 = \
            SurvivalOversightReview95(
                oversight=self.survival_review_oversight94)

    def health(self):
        h = super().health()
        h["gen_close93_layers"] = ["eco-service57", "security64",
                                   "pricing95"]
        h["eco57_wired"] = True
        h["eco58_wired"] = False
        h["security65_wired"] = False
        h["security64_wired"] = True
        h["pricing95_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout93_inventory"
                     or action in SEC64_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO57_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING95_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout93_inventory"
                      or action in SEC64_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO57_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING95_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK93
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout93_inventory":
                    return self._inventory93()
                return self._security64(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco57(action, p, who["actor"])
            return self._pricing95(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory93(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close93_layers": h["gen_close93_layers"],
                "eco57_wired": True,
                "eco58_wired": False,
                "security65_wired": False,
                "security64_wired": True,
                "pricing95_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS93) + list(GAPS92),
                "verdict": "待补",
                "note": "收口九十三清 eco57/security64/pricing95 入总线缺口; "
                        "eco58/security65 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing95(self, a, p, actor):
        r = self.survival_oversight_review95
        if a == "p95_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p95_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p95_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p95_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p95_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p95_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p95_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p95_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p95_oversight_review_pack":
            return r.oversight_review_pack95(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p95_daily_pack":
            return r.daily_pack95(p["today"], p["month"])
        if a == "p95_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p95_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p95_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing95 action {a}")

    def _security64(self, a, p, actor):
        s = self.security64
        if a == "sec64_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec64_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec64_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec64_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec64_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec64_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec64_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security64 action {a}")

    def _eco57(self, a, p, actor):
        e = self.eco57
        if a == "eco57_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco57_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco57_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco57_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco57_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco57_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco57_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco57_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco57_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco57_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco57_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco57_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service57 action {a}")
