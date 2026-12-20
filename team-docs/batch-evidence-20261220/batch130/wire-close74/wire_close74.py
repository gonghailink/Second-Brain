"""接线收口七十四 (batch130 逐线补位线): eco45/pricing76 入总线。

承 batch129 收口七十三(eco44/security52/pricing75 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch107 eco-service45 四十五层挂 eco_service 器官
  (base=收口七十三同一 eco44, 全代同账): 扫描复核监督
  不洗白 late、争议/升级/延期监督复核不转已核验
  amount=None was_overdue 留痕、金额/交接复核监督
  不开通不接支付不自动排班/认领、收口包。
- batch130 pricing76 七十六代挂 pricing 器官
  (review=收口七十三同一 pricing75, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- security53 施工时未落盘(无目录), 本轮无新层可接,
  security53_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至七十三; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch129/wire-close73", "batch107/eco-service45",
          "batch130/pricing76", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close73 import WireClose73, GAPS73        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing76 import SurvivalReviewOversight76     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco45 = _cls("eco_service45", "EcoServiceClosure")
ECO45_ACTIONS = (
    "eco45_supervise_scan_review",
    "eco45_unsupervised_scan_reviews",
    "eco45_review_dispute_supervision",
    "eco45_review_escalation_supervision",
    "eco45_review_extension_supervision",
    "eco45_supervise_amount_review",
    "eco45_supervise_handover_review",
    "eco45_capacity_budget", "eco45_closure_pack",
    "eco45_checkpoint", "eco45_audit_drain", "eco45_verify")
PRICING76_ACTIONS = (
    "p76_oversee_completion_review",
    "p76_completion_oversight_status",
    "p76_oversee_dispute_review",
    "p76_review_escalation_oversight",
    "p76_escalation_review_status",
    "p76_oversee_sla_review",
    "p76_oversee_extension_review",
    "p76_oversee_annual_review",
    "p76_review_oversight_pack", "p76_daily_pack",
    "p76_checkpoint", "p76_audit_drain", "p76_verify")
USER_OK74 = {("security", "closeout74_inventory"),
             ("eco_service", "eco45_unsupervised_scan_reviews"),
             ("eco_service", "eco45_capacity_budget"),
             ("eco_service", "eco45_closure_pack"),
             ("pricing", "p76_completion_oversight_status"),
             ("pricing", "p76_escalation_review_status"),
             ("pricing", "p76_review_oversight_pack"),
             ("pricing", "p76_daily_pack")}
GAPS74 = ("security53 未落盘未接线, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至七十三)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose74(WireClose73):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco45 = Eco45(base=self.eco44)
        self.survival_review_oversight76 = \
            SurvivalReviewOversight76(
                review=self.survival_oversight_review75)

    def health(self):
        h = super().health()
        h["gen_close74_layers"] = ["eco-service45", "pricing76"]
        h["eco45_wired"] = True
        h["pricing76_wired"] = True
        h["security53_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout74_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO45_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING76_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout74_inventory")
                or (organ == "eco_service"
                    and action in ECO45_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING76_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK74
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory74()
            if organ == "eco_service":
                return self._eco45(action, p, who["actor"])
            return self._pricing76(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory74(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close74_layers": h["gen_close74_layers"],
                "eco45_wired": True,
                "pricing76_wired": True,
                "security53_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS74) + list(GAPS73),
                "verdict": "待补",
                "note": "收口七十四清 eco45/pricing76 入总线缺口; "
                        "security53 未落盘诚实登记未接; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco45(self, a, p, actor):
        e = self.eco45
        if a == "eco45_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco45_unsupervised_scan_reviews":
            return {"unreviewed": e.unsupervised_scan_reviews()}
        if a == "eco45_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco45_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco45_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco45_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco45_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco45_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco45_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco45_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco45_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco45_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service45 action {a}")

    def _pricing76(self, a, p, actor):
        r = self.survival_review_oversight76
        if a == "p76_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p76_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p76_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p76_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p76_escalation_review_status":
            return r.escalation_review_status()
        if a == "p76_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p76_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p76_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p76_review_oversight_pack":
            return r.review_oversight_pack76(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p76_daily_pack":
            return r.daily_pack76(p["today"], p["month"])
        if a == "p76_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p76_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p76_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing76 action {a}")
