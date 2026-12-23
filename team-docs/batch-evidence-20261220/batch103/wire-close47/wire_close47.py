"""接线收口四十七 (batch103 逐线补位线): eco32/pricing49/security39 入总线。

承 batch102 收口四十六(security38/pricing48 入总线, eco32 当时
未落盘未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch94 eco-service32 三十二层挂 eco_service 器官
  (base=收口四十五同一 eco31, 全代同一账本): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch103 pricing49 四十九代挂 pricing 器官
  (oversight=收口四十六同一 pricing48, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch99 security39 三十九层挂 security 器官
  (sealed38=收口四十六同一 security38, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十六; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch102/wire-close46", "batch94/eco-service32",
          "batch103/pricing49", "batch99/security39",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close46 import WireClose46, GAPS46        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing49 import SurvivalOversightReview49     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco32 = _cls("eco_service32", "EcoServiceClosure")
Security39 = _cls("security39", "SecuritySealed")
_R = "_review" * 26
_RR = "_review" * 27
ECO32_ACTIONS = (
    "eco32_review_scan_supervision",
    "eco32_unreviewed_scan_supervisions",
    "eco32_supervise_dispute_review",
    "eco32_supervise_escalation_review",
    "eco32_supervise_extension_review",
    "eco32_review_amount_supervision",
    "eco32_review_handover_supervision",
    "eco32_capacity_budget", "eco32_closure_pack",
    "eco32_checkpoint", "eco32_audit_drain", "eco32_verify")
PRICING49_ACTIONS = (
    "p49_review_completion_oversight",
    "p49_completion_review_status",
    "p49_review_dispute_oversight",
    "p49_oversee_escalation_review",
    "p49_escalation_oversight_status",
    "p49_review_sla_oversight",
    "p49_review_extension_oversight",
    "p49_review_annual_oversight",
    "p49_oversight_review_pack", "p49_daily_pack",
    "p49_checkpoint", "p49_audit_drain", "p49_verify")
SEC39_ACTIONS = (
    "sec39_review_reverify_sealed_re" + _R,
    "sec39_review_disposition_sealed_re" + _R,
    "sec39_review_escalation_sealed_re" + _R,
    "sec39_review_handover_sealed_re" + _R,
    "sec39_sealed_re" + _RR + "_report",
    "sec39_checkpoint", "sec39_audit_drain")
USER_OK47 = {("security", "closeout47_inventory"),
             ("security", "sec39_sealed_re" + _RR + "_report"),
             ("eco_service", "eco32_unreviewed_scan_supervisions"),
             ("eco_service", "eco32_capacity_budget"),
             ("eco_service", "eco32_closure_pack"),
             ("pricing", "p49_completion_review_status"),
             ("pricing", "p49_escalation_oversight_status"),
             ("pricing", "p49_oversight_review_pack"),
             ("pricing", "p49_daily_pack")}
GAPS47 = ("政策真值未登记齐 enforce 默认关(承收口二至四十六)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose47(WireClose46):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco32 = Eco32(base=self.eco31)
        self.survival_oversight_review49 = \
            SurvivalOversightReview49(
                oversight=self.survival_review_oversight48)
        self.security39 = Security39(sealed38=self.security38)

    def health(self):
        h = super().health()
        h["gen_close47_layers"] = ["eco-service32", "pricing49",
                                   "security39"]
        h["eco32_wired"] = True
        h["pricing49_wired"] = True
        h["security39_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout47_inventory"
                     or action in SEC39_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO32_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING49_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout47_inventory"
                         or action in SEC39_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO32_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING49_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK47
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout47_inventory":
                    return self._inventory47()
                return self._security39(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco32(action, p, who["actor"])
            return self._pricing49(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory47(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close47_layers": h["gen_close47_layers"],
                "eco32_wired": True,
                "pricing49_wired": True,
                "security39_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS47) + list(GAPS46),
                "verdict": "待补",
                "note": "收口四十七清 eco32/pricing49/security39 "
                        "入总线缺口; cockpit 快照/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _eco32(self, a, p, actor):
        e = self.eco32
        if a == "eco32_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco32_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco32_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco32_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco32_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco32_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco32_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco32_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco32_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco32_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco32_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco32_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service32 action {a}")

    def _pricing49(self, a, p, actor):
        r = self.survival_oversight_review49
        if a == "p49_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p49_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p49_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p49_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p49_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p49_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p49_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p49_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p49_oversight_review_pack":
            return r.oversight_review_pack49(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p49_daily_pack":
            return r.daily_pack49(p["today"], p["month"])
        if a == "p49_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p49_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p49_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing49 action {a}")

    def _security39(self, a, p, actor):
        s = self.security39
        if a == "sec39_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec39_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec39_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec39_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec39_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec39_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec39_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security39 action {a}")
