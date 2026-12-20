"""接线收口九十九 (batch155 逐线补位线): eco63/eco64/security70/pricing101 入总线。

承 batch154 收口九十八(eco62/security69/pricing100 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch125 eco-service63 六十三层挂 eco_service 器官
  (base=收口九十八同一 eco62, 全代同账; 施工中落盘齐、
  自身测试 12/12 后本轮补接): 扫描复核监督(late 不
  洗白)、争议/升级/延期监督复核(不转已核验 amount=None
  was_overdue 留痕)、金额/交接复核监督(不开通不接支付
  不自动排班/认领)、收口包。
- batch155 pricing101 一零一代挂 pricing 器官
  (oversight=收口九十八同一 pricing100, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch130 security70 七十层挂 security 器官
  (sealed69=收口九十八同一 security69, 全代同账;
  施工中落盘齐、自身测试 12/12 后本轮补接): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch126 eco-service64 六十四层同挂 eco_service 器官
  (base=本轮同一 eco63; 施工中落盘齐、自身测试 12/12
  后本轮一并补接): 扫描监督复核、争议/升级/延期复核
  监督、金额/交接监督复核、收口包。
eco-service65 施工时未落盘(终查无目录), eco65_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十八; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch154/wire-close98", "batch125/eco-service63",
          "batch130/security70", "batch126/eco-service64",
          "batch155/pricing101",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close98 import WireClose98, GAPS98        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing101 import SurvivalOversightReview101     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco63 = _cls("eco_service63", "EcoServiceClosure")
Eco64 = _cls("eco_service64", "EcoServiceClosure")
Security70 = _cls("security70", "SecuritySealed")
_R = "_review" * 57
SEC70_ACTIONS = (
    "sec70_review_reverify_sealed_re" + _R,
    "sec70_review_disposition_sealed_re" + _R,
    "sec70_review_escalation_sealed_re" + _R,
    "sec70_review_handover_sealed_re" + _R,
    "sec70_sealed_re" + _R + "_report",
    "sec70_checkpoint", "sec70_audit_drain")
ECO63_ACTIONS = (
    "eco63_supervise_scan_review",
    "eco63_unsupervised_scan_reviews",
    "eco63_review_dispute_supervision",
    "eco63_review_escalation_supervision",
    "eco63_review_extension_supervision",
    "eco63_supervise_amount_review",
    "eco63_supervise_handover_review",
    "eco63_capacity_budget", "eco63_closure_pack",
    "eco63_checkpoint", "eco63_audit_drain", "eco63_verify")

ECO64_ACTIONS = (
    "eco64_review_scan_supervision",
    "eco64_unreviewed_scan_supervisions",
    "eco64_supervise_dispute_review",
    "eco64_supervise_escalation_review",
    "eco64_supervise_extension_review",
    "eco64_review_amount_supervision",
    "eco64_review_handover_supervision",
    "eco64_capacity_budget", "eco64_closure_pack",
    "eco64_checkpoint", "eco64_audit_drain", "eco64_verify")
PRICING101_ACTIONS = (
    "p101_review_completion_oversight",
    "p101_completion_review_status",
    "p101_review_dispute_oversight",
    "p101_oversee_escalation_review",
    "p101_escalation_oversight_status",
    "p101_review_sla_oversight",
    "p101_review_extension_oversight",
    "p101_review_annual_oversight",
    "p101_oversight_review_pack", "p101_daily_pack",
    "p101_checkpoint", "p101_audit_drain", "p101_verify")
USER_OK99 = {("security", "closeout99_inventory"),
             ("security", "sec70_sealed_re" + _R + "_report"),
             ("eco_service", "eco63_unsupervised_scan_reviews"),
             ("eco_service", "eco63_capacity_budget"),
             ("eco_service", "eco63_closure_pack"),
             ("eco_service", "eco64_unreviewed_scan_supervisions"),
             ("eco_service", "eco64_capacity_budget"),
             ("eco_service", "eco64_closure_pack"),
             ("pricing", "p101_completion_review_status"),
             ("pricing", "p101_escalation_oversight_status"),
             ("pricing", "p101_oversight_review_pack"),
             ("pricing", "p101_daily_pack")}
GAPS99 = ("eco-service65 未落盘未接, "
          "待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至九十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose99(WireClose98):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco63 = Eco63(base=self.eco62)
        self.eco64 = Eco64(base=self.eco63)
        self.security70 = Security70(sealed69=self.security69)
        self.survival_oversight_review101 = \
            SurvivalOversightReview101(
                oversight=self.survival_review_oversight100)

    def health(self):
        h = super().health()
        h["gen_close99_layers"] = ["eco-service63", "eco-service64",
                                   "security70",
                                   "pricing101"]
        h["eco63_wired"] = True
        h["eco64_wired"] = True
        h["eco65_wired"] = False
        h["security70_wired"] = True
        h["pricing101_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout99_inventory"
                     or action in SEC70_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO63_ACTIONS + ECO64_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING101_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout99_inventory"
                      or action in SEC70_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO63_ACTIONS + ECO64_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING101_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK99
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout99_inventory":
                    return self._inventory99()
                return self._security70(action, p, who["actor"])
            if organ == "eco_service":
                if action in ECO64_ACTIONS:
                    return self._eco64(action, p, who["actor"])
                return self._eco63(action, p, who["actor"])
            return self._pricing101(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory99(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close99_layers": h["gen_close99_layers"],
                "eco63_wired": True,
                "eco64_wired": True,
                "eco65_wired": False,
                "security70_wired": True,
                "pricing101_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS99) + list(GAPS98),
                "verdict": "待补",
                "note": "收口九十九清 eco63/eco64/security70/pricing101 入总线缺口; "
                        "eco65 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing101(self, a, p, actor):
        r = self.survival_oversight_review101
        if a == "p101_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p101_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p101_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p101_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p101_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p101_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p101_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p101_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p101_oversight_review_pack":
            return r.oversight_review_pack101(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p101_daily_pack":
            return r.daily_pack101(p["today"], p["month"])
        if a == "p101_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p101_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p101_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing101 action {a}")

    def _eco63(self, a, p, actor):
        e = self.eco63
        if a == "eco63_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco63_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco63_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco63_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco63_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco63_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco63_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco63_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco63_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco63_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco63_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco63_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service63 action {a}")


    def _security70(self, a, p, actor):
        s = self.security70
        if a == "sec70_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec70_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec70_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec70_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec70_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec70_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec70_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security70 action {a}")

    def _eco64(self, a, p, actor):
        e = self.eco64
        if a == "eco64_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco64_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco64_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco64_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco64_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco64_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco64_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco64_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco64_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco64_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco64_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco64_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service64 action {a}")
