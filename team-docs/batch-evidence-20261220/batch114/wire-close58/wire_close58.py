"""接线收口五十八 (batch114 逐线补位线): eco39/security45/pricing60 入总线。

承 batch113 收口五十七(security44/pricing59 入总线, eco39
未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch101 eco-service39 三十九层挂 eco_service 器官
  (base=收口五十六同一 eco38, 全代同账): 扫描复核监督
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包
  (收口五十七时 README 未齐, 本轮补接)。
- batch105 security45 四十五层挂 security 器官
  (sealed44=收口五十七同一 security44, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补。
- batch114 pricing60 六十代挂 pricing 器官
  (review=收口五十七同一 pricing59, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至五十七; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch113/wire-close57", "batch101/eco-service39",
          "batch105/security45", "batch114/pricing60",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close57 import WireClose57, GAPS57        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing60 import SurvivalReviewOversight60     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco39 = _cls("eco_service39", "EcoServiceClosure")
Security45 = _cls("security45", "SecuritySealed")
_R = "_review" * 32
ECO39_ACTIONS = (
    "eco39_review_scan_supervision",
    "eco39_unreviewed_scan_supervisions",
    "eco39_supervise_dispute_review",
    "eco39_supervise_escalation_review",
    "eco39_supervise_extension_review",
    "eco39_review_amount_supervision",
    "eco39_review_handover_supervision",
    "eco39_capacity_budget", "eco39_closure_pack",
    "eco39_checkpoint", "eco39_audit_drain", "eco39_verify")
SEC45_ACTIONS = (
    "sec45_review_reverify_sealed_re" + _R,
    "sec45_review_disposition_sealed_re" + _R,
    "sec45_review_escalation_sealed_re" + _R,
    "sec45_review_handover_sealed_re" + _R,
    "sec45_sealed_re" + _R + "_report",
    "sec45_checkpoint", "sec45_audit_drain")
PRICING60_ACTIONS = (
    "p60_oversee_completion_review",
    "p60_completion_oversight_status",
    "p60_oversee_dispute_review",
    "p60_review_escalation_oversight",
    "p60_escalation_review_status",
    "p60_oversee_sla_review",
    "p60_oversee_extension_review",
    "p60_oversee_annual_review",
    "p60_review_oversight_pack", "p60_daily_pack",
    "p60_checkpoint", "p60_audit_drain", "p60_verify")
USER_OK58 = {("security", "closeout58_inventory"),
             ("security", "sec45_sealed_re" + _R + "_report"),
             ("eco_service", "eco39_unreviewed_scan_supervisions"),
             ("eco_service", "eco39_capacity_budget"),
             ("eco_service", "eco39_closure_pack"),
             ("pricing", "p60_completion_oversight_status"),
             ("pricing", "p60_escalation_review_status"),
             ("pricing", "p60_review_oversight_pack"),
             ("pricing", "p60_daily_pack")}
GAPS58 = ("政策真值未登记齐 enforce 默认关(承收口二至五十七)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose58(WireClose57):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco39 = Eco39(base=self.eco38)
        self.security45 = Security45(sealed44=self.security44)
        self.survival_review_oversight60 = \
            SurvivalReviewOversight60(
                review=self.survival_oversight_review59)

    def health(self):
        h = super().health()
        h["gen_close58_layers"] = ["eco-service39", "security45",
                                   "pricing60"]
        h["eco39_wired"] = True
        h["security45_wired"] = True
        h["pricing60_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout58_inventory"
                    or action in SEC45_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO39_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING60_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout58_inventory"
                      or action in SEC45_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO39_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING60_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK58
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout58_inventory":
                    return self._inventory58()
                return self._security45(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco39(action, p, who["actor"])
            return self._pricing60(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory58(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close58_layers": h["gen_close58_layers"],
                "eco39_wired": True,
                "security45_wired": True,
                "pricing60_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS58) + list(GAPS57),
                "verdict": "待补",
                "note": "收口五十八清 eco39/security45/pricing60 "
                        "入总线缺口; cockpit 快照/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _eco39(self, a, p, actor):
        e = self.eco39
        if a == "eco39_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco39_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco39_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco39_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco39_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco39_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco39_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco39_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco39_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco39_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco39_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco39_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service39 action {a}")

    def _security45(self, a, p, actor):
        s = self.security45
        if a == "sec45_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec45_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec45_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec45_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec45_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec45_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec45_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security45 action {a}")

    def _pricing60(self, a, p, actor):
        r = self.survival_review_oversight60
        if a == "p60_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p60_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p60_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p60_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p60_escalation_review_status":
            return r.escalation_review_status()
        if a == "p60_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p60_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p60_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p60_review_oversight_pack":
            return r.review_oversight_pack60(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p60_daily_pack":
            return r.daily_pack60(p["today"], p["month"])
        if a == "p60_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p60_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p60_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing60 action {a}")
