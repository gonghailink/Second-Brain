"""接线收口六十四 (batch120 逐线补位线): eco41/security48/pricing66 入总线。

承 batch119 收口六十三(pricing65 入总线, eco41/security48
未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch103 eco-service41 四十一层挂 eco_service 器官
  (base=收口六十同一 eco40, 全代同账): 扫描复核监督
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包
  (收口六十三时 README 未齐, 本轮补接)。
- batch108 security48 四十八层挂 security 器官
  (sealed47=收口六十二同一 security47, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补(收口六十三时未落盘, 本轮补接)。
- batch120 pricing66 六十六代挂 pricing 器官
  (review=收口六十三同一 pricing65, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十三; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch119/wire-close63", "batch103/eco-service41",
          "batch108/security48", "batch120/pricing66",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close63 import WireClose63, GAPS63        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing66 import SurvivalReviewOversight66     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco41 = _cls("eco_service41", "EcoServiceClosure")
Security48 = _cls("security48", "SecuritySealed")
_R = "_review" * 35
ECO41_ACTIONS = (
    "eco41_supervise_scan_review",
    "eco41_unsupervised_scan_reviews",
    "eco41_review_dispute_supervision",
    "eco41_review_escalation_supervision",
    "eco41_review_extension_supervision",
    "eco41_supervise_amount_review",
    "eco41_supervise_handover_review",
    "eco41_capacity_budget", "eco41_closure_pack",
    "eco41_checkpoint", "eco41_audit_drain", "eco41_verify")
SEC48_ACTIONS = (
    "sec48_review_reverify_sealed_re" + _R,
    "sec48_review_disposition_sealed_re" + _R,
    "sec48_review_escalation_sealed_re" + _R,
    "sec48_review_handover_sealed_re" + _R,
    "sec48_sealed_re" + _R + "_report",
    "sec48_checkpoint", "sec48_audit_drain")
PRICING66_ACTIONS = (
    "p66_oversee_completion_review",
    "p66_completion_oversight_status",
    "p66_oversee_dispute_review",
    "p66_review_escalation_oversight",
    "p66_escalation_review_status",
    "p66_oversee_sla_review",
    "p66_oversee_extension_review",
    "p66_oversee_annual_review",
    "p66_review_oversight_pack", "p66_daily_pack",
    "p66_checkpoint", "p66_audit_drain", "p66_verify")
USER_OK64 = {("security", "closeout64_inventory"),
             ("security", "sec48_sealed_re" + _R + "_report"),
             ("eco_service", "eco41_unsupervised_scan_reviews"),
             ("eco_service", "eco41_capacity_budget"),
             ("eco_service", "eco41_closure_pack"),
             ("pricing", "p66_completion_oversight_status"),
             ("pricing", "p66_escalation_review_status"),
             ("pricing", "p66_review_oversight_pack"),
             ("pricing", "p66_daily_pack")}
GAPS64 = ("政策真值未登记齐 enforce 默认关(承收口二至六十三)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose64(WireClose63):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco41 = Eco41(base=self.eco40)
        self.security48 = Security48(sealed47=self.security47)
        self.survival_review_oversight66 = \
            SurvivalReviewOversight66(
                review=self.survival_oversight_review65)

    def health(self):
        h = super().health()
        h["gen_close64_layers"] = ["eco-service41", "security48",
                                   "pricing66"]
        h["eco41_wired"] = True
        h["security48_wired"] = True
        h["pricing66_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout64_inventory"
                    or action in SEC48_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO41_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING66_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout64_inventory"
                      or action in SEC48_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO41_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING66_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK64
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout64_inventory":
                    return self._inventory64()
                return self._security48(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco41(action, p, who["actor"])
            return self._pricing66(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory64(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close64_layers": h["gen_close64_layers"],
                "eco41_wired": True,
                "security48_wired": True,
                "pricing66_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS64) + list(GAPS63),
                "verdict": "待补",
                "note": "收口六十四清 eco41/security48/pricing66 "
                        "入总线缺口; cockpit 快照/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _eco41(self, a, p, actor):
        e = self.eco41
        if a == "eco41_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco41_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco41_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco41_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco41_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco41_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco41_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco41_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco41_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco41_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco41_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco41_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service41 action {a}")

    def _security48(self, a, p, actor):
        s = self.security48
        if a == "sec48_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec48_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec48_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec48_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec48_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec48_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec48_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security48 action {a}")

    def _pricing66(self, a, p, actor):
        r = self.survival_review_oversight66
        if a == "p66_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p66_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p66_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p66_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p66_escalation_review_status":
            return r.escalation_review_status()
        if a == "p66_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p66_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p66_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p66_review_oversight_pack":
            return r.review_oversight_pack66(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p66_daily_pack":
            return r.daily_pack66(p["today"], p["month"])
        if a == "p66_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p66_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p66_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing66 action {a}")
