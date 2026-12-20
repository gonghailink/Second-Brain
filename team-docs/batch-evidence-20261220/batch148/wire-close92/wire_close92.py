"""接线收口九十二 (batch148 逐线补位线): eco56/security63/pricing94 入总线。

承 batch147 收口九十一(eco55/security62/pricing93 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch118 eco-service56 五十六层挂 eco_service 器官
  (base=收口九十一同一 eco55, 全代同账; 施工中落盘齐
  后本轮补接): 扫描监督复核(late 不洗白)、争议/升级/
  延期复核监督(不转已核验 amount=None was_overdue
  留痕)、金额/交接监督复核(不开通不接支付不自动
  排班/认领)、收口包。
- batch123 security63 六十三层挂 security 器官
  (sealed62=收口九十一同一 security62, 全代同账;
  施工中落盘齐后本轮补接): 再验证/逾期处置/升级/交接
  封存再复核链、封存包无记录判待补。
- batch148 pricing94 九十四代挂 pricing 器官
  (review=收口九十一同一 pricing93, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service57/security64 施工时未落盘(无目录),
eco57_wired/security64_wired=False 诚实登记不冒充,
待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十一; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch147/wire-close91", "batch118/eco-service56",
          "batch123/security63",
          "batch148/pricing94",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close91 import WireClose91, GAPS91        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing94 import SurvivalReviewOversight94     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco56 = _cls("eco_service56", "EcoServiceClosure")
Security63 = _cls("security63", "SecuritySealed")
_R = "_review" * 50
SEC63_ACTIONS = (
    "sec63_review_reverify_sealed_re" + _R,
    "sec63_review_disposition_sealed_re" + _R,
    "sec63_review_escalation_sealed_re" + _R,
    "sec63_review_handover_sealed_re" + _R,
    "sec63_sealed_re" + _R + "_report",
    "sec63_checkpoint", "sec63_audit_drain")

ECO56_ACTIONS = (
    "eco56_review_scan_supervision",
    "eco56_unreviewed_scan_supervisions",
    "eco56_supervise_dispute_review",
    "eco56_supervise_escalation_review",
    "eco56_supervise_extension_review",
    "eco56_review_amount_supervision",
    "eco56_review_handover_supervision",
    "eco56_capacity_budget", "eco56_closure_pack",
    "eco56_checkpoint", "eco56_audit_drain", "eco56_verify")
PRICING94_ACTIONS = (
    "p94_oversee_completion_review",
    "p94_completion_oversight_status",
    "p94_oversee_dispute_review",
    "p94_review_escalation_oversight",
    "p94_escalation_review_status",
    "p94_oversee_sla_review",
    "p94_oversee_extension_review",
    "p94_oversee_annual_review",
    "p94_review_oversight_pack", "p94_daily_pack",
    "p94_checkpoint", "p94_audit_drain", "p94_verify")
USER_OK92 = {("security", "closeout92_inventory"),
             ("security", "sec63_sealed_re" + _R + "_report"),
             ("eco_service", "eco56_unreviewed_scan_supervisions"),
             ("eco_service", "eco56_capacity_budget"),
             ("eco_service", "eco56_closure_pack"),
             ("pricing", "p94_completion_oversight_status"),
             ("pricing", "p94_escalation_review_status"),
             ("pricing", "p94_review_oversight_pack"),
             ("pricing", "p94_daily_pack")}
GAPS92 = ("eco-service57/security64 未落盘未接, "
          "待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至九十一)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose92(WireClose91):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco56 = Eco56(base=self.eco55)
        self.security63 = Security63(sealed62=self.security62)
        self.survival_review_oversight94 = \
            SurvivalReviewOversight94(
                review=self.survival_oversight_review93)

    def health(self):
        h = super().health()
        h["gen_close92_layers"] = ["eco-service56", "security63",
                                   "pricing94"]
        h["eco56_wired"] = True
        h["eco57_wired"] = False
        h["security64_wired"] = False
        h["security63_wired"] = True
        h["pricing94_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout92_inventory"
                     or action in SEC63_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO56_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING94_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout92_inventory"
                      or action in SEC63_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO56_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING94_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK92
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout92_inventory":
                    return self._inventory92()
                return self._security63(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco56(action, p, who["actor"])
            return self._pricing94(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory92(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close92_layers": h["gen_close92_layers"],
                "eco56_wired": True,
                "eco57_wired": False,
                "security64_wired": False,
                "security63_wired": True,
                "pricing94_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS92) + list(GAPS91),
                "verdict": "待补",
                "note": "收口九十二清 eco56/security63/pricing94 入总线缺口; "
                        "eco57/security64 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing94(self, a, p, actor):
        r = self.survival_review_oversight94
        if a == "p94_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p94_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p94_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p94_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p94_escalation_review_status":
            return r.escalation_review_status()
        if a == "p94_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p94_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p94_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p94_review_oversight_pack":
            return r.review_oversight_pack94(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p94_daily_pack":
            return r.daily_pack94(p["today"], p["month"])
        if a == "p94_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p94_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p94_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing94 action {a}")


    def _security63(self, a, p, actor):
        s = self.security63
        if a == "sec63_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec63_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec63_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec63_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec63_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec63_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec63_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security63 action {a}")


    def _eco56(self, a, p, actor):
        e = self.eco56
        if a == "eco56_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco56_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco56_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco56_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco56_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco56_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco56_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco56_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco56_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco56_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco56_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco56_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service56 action {a}")
