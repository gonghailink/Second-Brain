"""接线收口六十 (batch116 逐线补位线): eco40/security46/pricing62 入总线。

承 batch115 收口五十九(pricing61 入总线, security46/eco40
未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch102 eco-service40 四十层挂 eco_service 器官
  (base=收口五十八同一 eco39, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包
  (收口五十九时 README 未齐, 本轮补接)。
- batch106 security46 四十六层挂 security 器官
  (sealed45=收口五十八同一 security45, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补(收口五十九时未齐, 本轮补接)。
- batch116 pricing62 六十二代挂 pricing 器官
  (review=收口五十九同一 pricing61, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至五十九; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch115/wire-close59", "batch102/eco-service40",
          "batch106/security46", "batch116/pricing62",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close59 import WireClose59, GAPS59        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing62 import SurvivalReviewOversight62     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco40 = _cls("eco_service40", "EcoServiceClosure")
Security46 = _cls("security46", "SecuritySealed")
_R = "_review" * 33
ECO40_ACTIONS = (
    "eco40_review_scan_supervision",
    "eco40_unreviewed_scan_supervisions",
    "eco40_supervise_dispute_review",
    "eco40_supervise_escalation_review",
    "eco40_supervise_extension_review",
    "eco40_review_amount_supervision",
    "eco40_review_handover_supervision",
    "eco40_capacity_budget", "eco40_closure_pack",
    "eco40_checkpoint", "eco40_audit_drain", "eco40_verify")
SEC46_ACTIONS = (
    "sec46_review_reverify_sealed_re" + _R,
    "sec46_review_disposition_sealed_re" + _R,
    "sec46_review_escalation_sealed_re" + _R,
    "sec46_review_handover_sealed_re" + _R,
    "sec46_sealed_re" + _R + "_report",
    "sec46_checkpoint", "sec46_audit_drain")
PRICING62_ACTIONS = (
    "p62_oversee_completion_review",
    "p62_completion_oversight_status",
    "p62_oversee_dispute_review",
    "p62_review_escalation_oversight",
    "p62_escalation_review_status",
    "p62_oversee_sla_review",
    "p62_oversee_extension_review",
    "p62_oversee_annual_review",
    "p62_review_oversight_pack", "p62_daily_pack",
    "p62_checkpoint", "p62_audit_drain", "p62_verify")
USER_OK60 = {("security", "closeout60_inventory"),
             ("security", "sec46_sealed_re" + _R + "_report"),
             ("eco_service", "eco40_unreviewed_scan_supervisions"),
             ("eco_service", "eco40_capacity_budget"),
             ("eco_service", "eco40_closure_pack"),
             ("pricing", "p62_completion_oversight_status"),
             ("pricing", "p62_escalation_review_status"),
             ("pricing", "p62_review_oversight_pack"),
             ("pricing", "p62_daily_pack")}
GAPS60 = ("政策真值未登记齐 enforce 默认关(承收口二至五十九)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose60(WireClose59):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco40 = Eco40(base=self.eco39)
        self.security46 = Security46(sealed45=self.security45)
        self.survival_review_oversight62 = \
            SurvivalReviewOversight62(
                review=self.survival_oversight_review61)

    def health(self):
        h = super().health()
        h["gen_close60_layers"] = ["eco-service40", "security46",
                                   "pricing62"]
        h["eco40_wired"] = True
        h["security46_wired"] = True
        h["pricing62_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout60_inventory"
                    or action in SEC46_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO40_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING62_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout60_inventory"
                      or action in SEC46_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO40_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING62_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK60
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout60_inventory":
                    return self._inventory60()
                return self._security46(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco40(action, p, who["actor"])
            return self._pricing62(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory60(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close60_layers": h["gen_close60_layers"],
                "eco40_wired": True,
                "security46_wired": True,
                "pricing62_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS60) + list(GAPS59),
                "verdict": "待补",
                "note": "收口六十清 eco40/security46/pricing62 "
                        "入总线缺口; cockpit 快照/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _eco40(self, a, p, actor):
        e = self.eco40
        if a == "eco40_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco40_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco40_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco40_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco40_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco40_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco40_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco40_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco40_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco40_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco40_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco40_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service40 action {a}")

    def _security46(self, a, p, actor):
        s = self.security46
        if a == "sec46_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec46_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec46_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec46_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec46_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec46_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec46_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security46 action {a}")

    def _pricing62(self, a, p, actor):
        r = self.survival_review_oversight62
        if a == "p62_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p62_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p62_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p62_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p62_escalation_review_status":
            return r.escalation_review_status()
        if a == "p62_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p62_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p62_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p62_review_oversight_pack":
            return r.review_oversight_pack62(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p62_daily_pack":
            return r.daily_pack62(p["today"], p["month"])
        if a == "p62_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p62_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p62_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing62 action {a}")
