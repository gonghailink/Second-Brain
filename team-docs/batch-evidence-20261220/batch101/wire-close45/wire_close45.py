"""接线收口四十五 (batch101 逐线补位线): eco31/pricing47 入总线。

承 batch100 收口四十四(security37/pricing46 入总线, eco31 当时
测试/README 未落盘未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch93 eco-service31 三十一层挂 eco_service 器官
  (base=收口四十二同一 eco30, 全代同一账本): 扫描复核监督
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督(不开通
  不接支付不自动排班/认领)、收口包。
- batch101 pricing47 四十七代挂 pricing 器官
  (oversight=收口四十四同一 pricing46, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
security38 主文件+测试已落盘、README 未落盘, 本轮无 security
新层可接, security38_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十四; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch100/wire-close44", "batch101/pricing47",
          "batch93/eco-service31", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close44 import WireClose44, GAPS44        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing47 import SurvivalOversightReview47     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco31 = _cls("eco_service31", "EcoServiceClosure")
ECO31_ACTIONS = (
    "eco31_supervise_scan_review",
    "eco31_unsupervised_scan_reviews",
    "eco31_review_dispute_supervision",
    "eco31_review_escalation_supervision",
    "eco31_review_extension_supervision",
    "eco31_supervise_amount_review",
    "eco31_supervise_handover_review",
    "eco31_capacity_budget",
    "eco31_closure_pack",
    "eco31_checkpoint", "eco31_audit_drain", "eco31_verify")
PRICING47_ACTIONS = (
    "p47_review_completion_oversight",
    "p47_completion_review_status",
    "p47_review_dispute_oversight",
    "p47_oversee_escalation_review",
    "p47_escalation_oversight_status",
    "p47_review_sla_oversight",
    "p47_review_extension_oversight",
    "p47_review_annual_oversight",
    "p47_oversight_review_pack", "p47_daily_pack",
    "p47_checkpoint", "p47_audit_drain", "p47_verify")
USER_OK45 = {("security", "closeout45_inventory"),
             ("eco_service", "eco31_unsupervised_scan_reviews"),
             ("eco_service", "eco31_capacity_budget"),
             ("eco_service", "eco31_closure_pack"),
             ("pricing", "p47_completion_review_status"),
             ("pricing", "p47_escalation_oversight_status"),
             ("pricing", "p47_oversight_review_pack"),
             ("pricing", "p47_daily_pack")}
GAPS45 = ("security38 README 未落盘未接线",
          "政策真值未登记齐 enforce 默认关(承收口二至四十四)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose45(WireClose44):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco31 = Eco31(base=self.eco30)
        self.survival_oversight_review47 = \
            SurvivalOversightReview47(
                oversight=self.survival_review_oversight46)

    def health(self):
        h = super().health()
        h["gen_close45_layers"] = ["eco31", "pricing47"]
        h["eco31_wired"] = True
        h["pricing47_wired"] = True
        h["security38_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout45_inventory":
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO31_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING47_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout45_inventory")
                or (organ == "eco_service"
                    and action in ECO31_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING47_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK45
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory45()
            if organ == "eco_service":
                return self._eco31(action, p, who["actor"])
            return self._pricing47(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory45(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close45_layers": h["gen_close45_layers"],
                "eco31_wired": True,
                "pricing47_wired": True,
                "security38_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS45) + list(GAPS44),
                "verdict": "待补",
                "note": "收口四十五清 eco31/pricing47 入总线"
                        "缺口; security38 README 未落盘未接; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco31(self, a, p, actor):
        e = self.eco31
        if a == "eco31_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco31_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco31_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco31_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco31_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco31_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco31_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco31_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco31_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco31_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco31_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco31_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service31 action {a}")

    def _pricing47(self, a, p, actor):
        r = self.survival_oversight_review47
        if a == "p47_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p47_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p47_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p47_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p47_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p47_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p47_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p47_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p47_oversight_review_pack":
            return r.oversight_review_pack47(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p47_daily_pack":
            return r.daily_pack47(p["today"], p["month"])
        if a == "p47_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p47_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p47_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing47 action {a}")
