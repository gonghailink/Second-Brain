"""接线收口三十八 (batch94 逐线补位线): eco28/security34/pricing40 入总线。

承 batch93 收口三十七(security33/pricing39 入总线, eco28 当时
测试/README 未落盘未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch90 eco-service28 二十八层挂 eco_service 器官
  (base=收口三十五同一 eco27, 全代同一账本): 扫描复核监督
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch94 security34 三十四层挂 security 器官
  (sealed33=收口三十七同一 security33, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
- batch94 pricing40 四十代挂 pricing 器官
  (oversight=收口三十七同一 pricing39, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十七; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch93/wire-close37", "batch90/eco-service28",
          "batch94/pricing40", "batch94/security34",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close37 import WireClose37, GAPS37        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing40 import SurvivalReviewOversight40     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco28 = _cls("eco_service28", "EcoServiceClosure")
Security34 = _cls("security34", "SecuritySealed")

_R = "_review" * 21
_RR = "_review" * 22
ECO28_ACTIONS = (
    "eco28_review_scan_supervision",
    "eco28_unreviewed_scan_supervisions",
    "eco28_supervise_dispute_review",
    "eco28_supervise_escalation_review",
    "eco28_supervise_extension_review",
    "eco28_review_amount_supervision",
    "eco28_review_handover_supervision",
    "eco28_capacity_budget",
    "eco28_closure_pack",
    "eco28_checkpoint", "eco28_audit_drain", "eco28_verify")
SEC34_ACTIONS = (
    "sec34_review_reverify_sealed_re" + _R,
    "sec34_review_disposition_sealed_re" + _R,
    "sec34_review_escalation_sealed_re" + _R,
    "sec34_review_handover_sealed_re" + _R,
    "sec34_sealed_re" + _RR + "_report",
    "sec34_checkpoint", "sec34_audit_drain")
PRICING40_ACTIONS = (
    "p40_oversee_completion_review",
    "p40_completion_oversight_status",
    "p40_oversee_dispute_review",
    "p40_review_escalation_oversight",
    "p40_escalation_review_status",
    "p40_oversee_sla_review",
    "p40_oversee_extension_review",
    "p40_oversee_annual_review",
    "p40_review_oversight_pack", "p40_daily_pack",
    "p40_checkpoint", "p40_audit_drain", "p40_verify")
USER_OK38 = {("security", "closeout38_inventory"),
             ("security", "sec34_sealed_re" + _RR + "_report"),
             ("eco_service", "eco28_unreviewed_scan_supervisions"),
             ("eco_service", "eco28_capacity_budget"),
             ("eco_service", "eco28_closure_pack"),
             ("pricing", "p40_completion_oversight_status"),
             ("pricing", "p40_escalation_review_status"),
             ("pricing", "p40_review_oversight_pack"),
             ("pricing", "p40_daily_pack")}
GAPS38 = ("政策真值未登记齐 enforce 默认关(承收口二至三十七)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose38(WireClose37):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco28 = Eco28(base=self.eco27)
        self.security34 = Security34(sealed33=self.security33)
        self.survival_review_oversight40 = \
            SurvivalReviewOversight40(
                oversight=self.survival_oversight_review39)

    def health(self):
        h = super().health()
        h["gen_close38_layers"] = ["eco28", "security34",
                                   "pricing40"]
        h["eco28_wired"] = True
        h["pricing40_wired"] = True
        h["security34_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout38_inventory"
                    or action in SEC34_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO28_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING40_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout38_inventory"
                         or action in SEC34_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO28_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING40_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK38
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout38_inventory":
                    return self._inventory38()
                return self._security34(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco28(action, p, who["actor"])
            return self._pricing40(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory38(self):
        h = self.health()
        report = getattr(
            self.security34,
            "sealed_re" + _RR + "_report")()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close38_layers": h["gen_close38_layers"],
                "eco28_wired": True,
                "pricing40_wired": True,
                "security34_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict": report["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS38) + list(GAPS37),
                "verdict": "待补",
                "note": "收口三十八清 eco28/security34/"
                        "pricing40 入总线缺口; cockpit 快照/"
                        "治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco28(self, a, p, actor):
        e = self.eco28
        if a == "eco28_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco28_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco28_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco28_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco28_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco28_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco28_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco28_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco28_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco28_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco28_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco28_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service28 action {a}")

    def _security34(self, a, p, actor):
        s = self.security34
        if a == "sec34_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec34_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec34_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec34_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec34_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec34_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec34_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security34 action {a}")

    def _pricing40(self, a, p, actor):
        r = self.survival_review_oversight40
        if a == "p40_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p40_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p40_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p40_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p40_escalation_review_status":
            return r.escalation_review_status()
        if a == "p40_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p40_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p40_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p40_review_oversight_pack":
            return r.review_oversight_pack40(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p40_daily_pack":
            return r.daily_pack40(p["today"], p["month"])
        if a == "p40_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p40_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p40_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing40 action {a}")
