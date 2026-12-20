"""接线收口七十 (batch126 逐线补位线): eco43/pricing72 入总线。

承 batch125 收口六十九(security50/pricing71 入总线, eco43
未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch105 eco-service43 四十三层挂 eco_service 器官
  (base=收口六十七同一 eco42, 全代同账): 扫描复核监督
  不洗白 late、争议/升级/延期监督复核不转已核验
  amount=None was_overdue 留痕、金额/交接复核监督
  不开通不接支付不自动排班/认领、收口包
  (收口六十九时测试/README 未齐, 本轮补接)。
- batch126 pricing72 七十二代挂 pricing 器官
  (review=收口六十九同一 pricing71, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security51 施工时未落盘(无目录), 本轮无新层可接,
security51_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十九; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch125/wire-close69", "batch105/eco-service43",
          "batch126/pricing72", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close69 import WireClose69, GAPS69        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing72 import SurvivalReviewOversight72     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco43 = _cls("eco_service43", "EcoServiceClosure")
ECO43_ACTIONS = (
    "eco43_supervise_scan_review",
    "eco43_unsupervised_scan_reviews",
    "eco43_review_dispute_supervision",
    "eco43_review_escalation_supervision",
    "eco43_review_extension_supervision",
    "eco43_supervise_amount_review",
    "eco43_supervise_handover_review",
    "eco43_capacity_budget", "eco43_closure_pack",
    "eco43_checkpoint", "eco43_audit_drain", "eco43_verify")
PRICING72_ACTIONS = (
    "p72_oversee_completion_review",
    "p72_completion_oversight_status",
    "p72_oversee_dispute_review",
    "p72_review_escalation_oversight",
    "p72_escalation_review_status",
    "p72_oversee_sla_review",
    "p72_oversee_extension_review",
    "p72_oversee_annual_review",
    "p72_review_oversight_pack", "p72_daily_pack",
    "p72_checkpoint", "p72_audit_drain", "p72_verify")
USER_OK70 = {("security", "closeout70_inventory"),
             ("eco_service", "eco43_unsupervised_scan_reviews"),
             ("eco_service", "eco43_capacity_budget"),
             ("eco_service", "eco43_closure_pack"),
             ("pricing", "p72_completion_oversight_status"),
             ("pricing", "p72_escalation_review_status"),
             ("pricing", "p72_review_oversight_pack"),
             ("pricing", "p72_daily_pack")}
GAPS70 = ("政策真值未登记齐 enforce 默认关(承收口二至六十九)",
          "security51 落盘后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose70(WireClose69):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco43 = Eco43(base=self.eco42)
        self.survival_review_oversight72 = \
            SurvivalReviewOversight72(
                review=self.survival_oversight_review71)

    def health(self):
        h = super().health()
        h["gen_close70_layers"] = ["eco-service43", "pricing72"]
        h["eco43_wired"] = True
        h["pricing72_wired"] = True
        h["security51_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" \
                    and action == "closeout70_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO43_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING72_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout70_inventory")
                or (organ == "eco_service"
                    and action in ECO43_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING72_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK70
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory70()
            if organ == "eco_service":
                return self._eco43(action, p, who["actor"])
            return self._pricing72(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory70(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close70_layers": h["gen_close70_layers"],
                "eco43_wired": True,
                "pricing72_wired": True,
                "security51_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS70) + list(GAPS69),
                "verdict": "待补",
                "note": "收口七十清 eco43/pricing72 入总线"
                        "缺口; security51 未落盘诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco43(self, a, p, actor):
        e = self.eco43
        if a == "eco43_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco43_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco43_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco43_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco43_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco43_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco43_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco43_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco43_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco43_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco43_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco43_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service43 action {a}")

    def _pricing72(self, a, p, actor):
        r = self.survival_review_oversight72
        if a == "p72_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p72_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p72_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p72_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p72_escalation_review_status":
            return r.escalation_review_status()
        if a == "p72_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p72_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p72_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p72_review_oversight_pack":
            return r.review_oversight_pack72(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p72_daily_pack":
            return r.daily_pack72(p["today"], p["month"])
        if a == "p72_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p72_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p72_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing72 action {a}")
