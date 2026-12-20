"""接线收口七十七 (batch133 逐线补位线): eco47/pricing79 入总线。

承 batch132 收口七十六(security54/pricing78 入总线,
eco47 当时 README 未齐诚实未接),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch109 eco-service47 四十七层挂 eco_service 器官
  (base=收口七十五同一 eco46, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch133 pricing79 七十九代挂 pricing 器官
  (oversight=收口七十六同一 pricing78, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
security55 施工时未落盘(无目录), 本轮无新层可接,
security55_wired=False 诚实登记不冒充, 待其交付下轮
收口。cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至七十六; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch132/wire-close76", "batch109/eco-service47",
          "batch133/pricing79",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close76 import WireClose76, GAPS76        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing79 import SurvivalOversightReview79     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco47 = _cls("eco_service47", "EcoServiceClosure")
ECO47_ACTIONS = (
    "eco47_supervise_scan_review",
    "eco47_unsupervised_scan_reviews",
    "eco47_review_dispute_supervision",
    "eco47_review_escalation_supervision",
    "eco47_review_extension_supervision",
    "eco47_supervise_amount_review",
    "eco47_supervise_handover_review",
    "eco47_capacity_budget", "eco47_closure_pack",
    "eco47_checkpoint", "eco47_audit_drain", "eco47_verify")
PRICING79_ACTIONS = (
    "p79_review_completion_oversight",
    "p79_completion_review_status",
    "p79_review_dispute_oversight",
    "p79_oversee_escalation_review",
    "p79_escalation_oversight_status",
    "p79_review_sla_oversight",
    "p79_review_extension_oversight",
    "p79_review_annual_oversight",
    "p79_oversight_review_pack", "p79_daily_pack",
    "p79_checkpoint", "p79_audit_drain", "p79_verify")
USER_OK77 = {("security", "closeout77_inventory"),
             ("eco_service", "eco47_unsupervised_scan_reviews"),
             ("eco_service", "eco47_capacity_budget"),
             ("eco_service", "eco47_closure_pack"),
             ("pricing", "p79_completion_review_status"),
             ("pricing", "p79_escalation_oversight_status"),
             ("pricing", "p79_oversight_review_pack"),
             ("pricing", "p79_daily_pack")}
GAPS77 = ("政策真值未登记齐 enforce 默认关(承收口二至七十六)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose77(WireClose76):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco47 = Eco47(base=self.eco46)
        self.survival_oversight_review79 = \
            SurvivalOversightReview79(
                oversight=self.survival_review_oversight78)

    def health(self):
        h = super().health()
        h["gen_close77_layers"] = ["eco-service47", "pricing79"]
        h["eco47_wired"] = True
        h["pricing79_wired"] = True
        h["security55_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout77_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO47_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING79_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout77_inventory")
                or (organ == "eco_service"
                    and action in ECO47_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING79_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK77
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory77()
            if organ == "eco_service":
                return self._eco47(action, p, who["actor"])
            return self._pricing79(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory77(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close77_layers": h["gen_close77_layers"],
                "eco47_wired": True,
                "pricing79_wired": True,
                "security55_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS77) + list(GAPS76),
                "verdict": "待补",
                "note": "收口七十七清 eco47/pricing79 入总线缺口; "
                        "security55 未落盘未接诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco47(self, a, p, actor):
        e = self.eco47
        if a == "eco47_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco47_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco47_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco47_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco47_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco47_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco47_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco47_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco47_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco47_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco47_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco47_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service47 action {a}")

    def _pricing79(self, a, p, actor):
        r = self.survival_oversight_review79
        if a == "p79_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p79_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p79_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p79_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p79_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p79_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p79_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p79_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p79_oversight_review_pack":
            return r.oversight_review_pack79(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p79_daily_pack":
            return r.daily_pack79(p["today"], p["month"])
        if a == "p79_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p79_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p79_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing79 action {a}")
