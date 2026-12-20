"""接线收口八十一 (batch137 逐线补位线): eco49/pricing83 入总线。

承 batch136 收口八十(eco48/security56/pricing82 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch111 eco-service49 四十九层挂 eco_service 器官
  (base=收口八十同一 eco48, 全代同账; README 施工中
  落盘齐、自身测试 12/12 后本轮一并接): 扫描复核监督
  (不洗白 late)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch137 pricing83 八十三代挂 pricing 器官
  (oversight=收口八十同一 pricing82, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
security57 施工时未落盘(无目录), security57_wired=False
诚实登记, 待其交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch136/wire-close80", "batch111/eco-service49",
          "batch137/pricing83",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close80 import WireClose80, GAPS80        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing83 import SurvivalOversightReview83     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco49 = _cls("eco_service49", "EcoServiceClosure")
ECO49_ACTIONS = (
    "eco49_supervise_scan_review",
    "eco49_unsupervised_scan_reviews",
    "eco49_review_dispute_supervision",
    "eco49_review_escalation_supervision",
    "eco49_review_extension_supervision",
    "eco49_supervise_amount_review",
    "eco49_supervise_handover_review",
    "eco49_capacity_budget", "eco49_closure_pack",
    "eco49_checkpoint", "eco49_audit_drain", "eco49_verify")

PRICING83_ACTIONS = (
    "p83_review_completion_oversight",
    "p83_completion_review_status",
    "p83_review_dispute_oversight",
    "p83_oversee_escalation_review",
    "p83_escalation_oversight_status",
    "p83_review_sla_oversight",
    "p83_review_extension_oversight",
    "p83_review_annual_oversight",
    "p83_oversight_review_pack", "p83_daily_pack",
    "p83_checkpoint", "p83_audit_drain", "p83_verify")
USER_OK81 = {("security", "closeout81_inventory"),
             ("eco_service", "eco49_unsupervised_scan_reviews"),
             ("eco_service", "eco49_capacity_budget"),
             ("eco_service", "eco49_closure_pack"),
             ("pricing", "p83_completion_review_status"),
             ("pricing", "p83_escalation_oversight_status"),
             ("pricing", "p83_oversight_review_pack"),
             ("pricing", "p83_daily_pack")}
GAPS81 = ("security57 未落盘未接, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose81(WireClose80):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco49 = Eco49(base=self.eco48)
        self.survival_oversight_review83 = \
            SurvivalOversightReview83(
                oversight=self.survival_review_oversight82)

    def health(self):
        h = super().health()
        h["gen_close81_layers"] = ["eco-service49", "pricing83"]
        h["eco49_wired"] = True
        h["security57_wired"] = False
        h["pricing83_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout81_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO49_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING83_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout81_inventory")
                or (organ == "eco_service"
                    and action in ECO49_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING83_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK81
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory81()
            if organ == "eco_service":
                return self._eco49(action, p, who["actor"])
            return self._pricing83(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory81(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close81_layers": h["gen_close81_layers"],
                "eco49_wired": True,
                "security57_wired": False,
                "pricing83_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS81) + list(GAPS80),
                "verdict": "待补",
                "note": "收口八十一清 eco49/pricing83 入总线缺口; "
                        "security57 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}


    def _eco49(self, a, p, actor):
        e = self.eco49
        if a == "eco49_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco49_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco49_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco49_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco49_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco49_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco49_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco49_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco49_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco49_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco49_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco49_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service49 action {a}")

    def _pricing83(self, a, p, actor):
        r = self.survival_oversight_review83
        if a == "p83_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p83_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p83_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p83_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p83_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p83_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p83_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p83_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p83_oversight_review_pack":
            return r.oversight_review_pack83(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p83_daily_pack":
            return r.daily_pack83(p["today"], p["month"])
        if a == "p83_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p83_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p83_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing83 action {a}")
