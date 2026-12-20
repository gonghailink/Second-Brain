"""接线收口一百 (batch156 逐线补位线): eco65/security71/pricing102 入总线。

承 batch155 收口九十九(eco63/eco64/security70/pricing101 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch131 security71 七十一层挂 security 器官
  (sealed70=收口九十九同一 security70, 全代同账;
  落盘齐、自身测试 12/12 后本轮补接): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch156 pricing102 一零二代挂 pricing 器官
  (review=收口九十九同一 pricing101, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch127 eco-service65 六十五层同挂 eco_service 器官
  (base=收口九十九同一 eco64; 施工中落盘齐、自身测试
  12/12 后本轮一并补接): 扫描监督复核、争议/升级/延期
  复核监督、金额/交接监督复核、收口包。
eco-service66 施工时未落盘(终查无目录), eco66_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十九; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch155/wire-close99", "batch127/eco-service65",
          "batch131/security71",
          "batch156/pricing102", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close99 import WireClose99, GAPS99        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing102 import SurvivalReviewOversight102   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco65 = _cls("eco_service65", "EcoServiceClosure")
Security71 = _cls("security71", "SecuritySealed")
_R = "_review" * 58
SEC71_ACTIONS = (
    "sec71_review_reverify_sealed_re" + _R,
    "sec71_review_disposition_sealed_re" + _R,
    "sec71_review_escalation_sealed_re" + _R,
    "sec71_review_handover_sealed_re" + _R,
    "sec71_sealed_re" + _R + "_report",
    "sec71_checkpoint", "sec71_audit_drain")
ECO65_ACTIONS = (
    "eco65_supervise_scan_review",
    "eco65_unsupervised_scan_reviews",
    "eco65_review_dispute_supervision",
    "eco65_review_escalation_supervision",
    "eco65_review_extension_supervision",
    "eco65_supervise_amount_review",
    "eco65_supervise_handover_review",
    "eco65_capacity_budget", "eco65_closure_pack",
    "eco65_checkpoint", "eco65_audit_drain", "eco65_verify")
PRICING102_ACTIONS = (
    "p102_oversee_completion_review",
    "p102_completion_oversight_status",
    "p102_oversee_dispute_review",
    "p102_review_escalation_oversight",
    "p102_escalation_review_status",
    "p102_oversee_sla_review",
    "p102_oversee_extension_review",
    "p102_oversee_annual_review",
    "p102_review_oversight_pack", "p102_daily_pack",
    "p102_checkpoint", "p102_audit_drain", "p102_verify")
USER_OK100 = {("security", "closeout100_inventory"),
              ("security", "sec71_sealed_re" + _R + "_report"),
              ("pricing", "p102_completion_oversight_status"),
              ("pricing", "p102_escalation_review_status"),
              ("pricing", "p102_review_oversight_pack"),
              ("eco_service", "eco65_unsupervised_scan_reviews"),
              ("eco_service", "eco65_capacity_budget"),
              ("eco_service", "eco65_closure_pack"),
              ("pricing", "p102_daily_pack")}
GAPS100 = ("eco-service66 未落盘未接, "
           "待交付下轮收口",
           "政策真值未登记齐 enforce 默认关(承收口二至九十九)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose100(WireClose99):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco65 = Eco65(base=self.eco64)
        self.security71 = Security71(sealed70=self.security70)
        self.survival_review_oversight102 = \
            SurvivalReviewOversight102(
                review=self.survival_oversight_review101)

    def health(self):
        h = super().health()
        h["gen_close100_layers"] = ["eco-service65", "security71",
                                   "pricing102"]
        h["eco65_wired"] = True
        h["eco66_wired"] = False
        h["security71_wired"] = True
        h["pricing102_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout100_inventory"
                     or action in SEC71_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO65_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING102_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout100_inventory"
                      or action in SEC71_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO65_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING102_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK100
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout100_inventory":
                    return self._inventory100()
                return self._security71(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco65(action, p, who["actor"])
            return self._pricing102(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory100(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close100_layers": h["gen_close100_layers"],
                "eco65_wired": True,
                "eco66_wired": False,
                "security71_wired": True,
                "pricing102_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS100) + list(GAPS99),
                "verdict": "待补",
                "note": "收口一百清 eco65/security71/pricing102 入总线缺口; "
                        "eco66 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing102(self, a, p, actor):
        r = self.survival_review_oversight102
        if a == "p102_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p102_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p102_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p102_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p102_escalation_review_status":
            return r.escalation_review_status()
        if a == "p102_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p102_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p102_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p102_review_oversight_pack":
            return r.review_oversight_pack102(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p102_daily_pack":
            return r.daily_pack102(p["today"], p["month"])
        if a == "p102_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p102_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p102_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing102 action {a}")

    def _security71(self, a, p, actor):
        s = self.security71
        if a == "sec71_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec71_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec71_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec71_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec71_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec71_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec71_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security71 action {a}")


    def _eco65(self, a, p, actor):
        e = self.eco65
        if a == "eco65_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco65_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco65_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco65_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco65_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco65_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco65_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco65_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco65_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco65_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco65_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco65_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service65 action {a}")
