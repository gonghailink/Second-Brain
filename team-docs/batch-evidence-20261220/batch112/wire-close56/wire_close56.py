"""接线收口五十六 (batch112 逐线补位线): eco38/pricing58 入总线。

承 batch111 收口五十五(pricing57 入总线, security44/eco38
未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch100 eco-service38 三十八层挂 eco_service 器官
  (base=收口五十四同一 eco37, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch112 pricing58 五十八代挂 pricing 器官
  (review=收口五十五同一 pricing57, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security44 施工时仍无目录未落盘, 本轮无新层可接,
security44_wired=False 诚实登记不冒充, 待其交付下轮
收口。cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/
审计链承收口一至五十五; security 豁免前置策略闸,
eco/pricing 先过前置闸。恢复不走总线。本地样机未部署,
未接生产总线; 金额建议非定案, 钱/处罚永不 AI 终裁,
正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch111/wire-close55", "batch100/eco-service38",
          "batch112/pricing58", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close55 import WireClose55, GAPS55        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing58 import SurvivalReviewOversight58     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco38 = _cls("eco_service38", "EcoServiceClosure")
ECO38_ACTIONS = (
    "eco38_review_scan_supervision",
    "eco38_unreviewed_scan_supervisions",
    "eco38_supervise_dispute_review",
    "eco38_supervise_escalation_review",
    "eco38_supervise_extension_review",
    "eco38_review_amount_supervision",
    "eco38_review_handover_supervision",
    "eco38_capacity_budget", "eco38_closure_pack",
    "eco38_checkpoint", "eco38_audit_drain", "eco38_verify")
PRICING58_ACTIONS = (
    "p58_oversee_completion_review",
    "p58_completion_oversight_status",
    "p58_oversee_dispute_review",
    "p58_review_escalation_oversight",
    "p58_escalation_review_status",
    "p58_oversee_sla_review",
    "p58_oversee_extension_review",
    "p58_oversee_annual_review",
    "p58_review_oversight_pack", "p58_daily_pack",
    "p58_checkpoint", "p58_audit_drain", "p58_verify")
USER_OK56 = {("security", "closeout56_inventory"),
             ("eco_service", "eco38_unreviewed_scan_supervisions"),
             ("eco_service", "eco38_capacity_budget"),
             ("eco_service", "eco38_closure_pack"),
             ("pricing", "p58_completion_oversight_status"),
             ("pricing", "p58_escalation_review_status"),
             ("pricing", "p58_review_oversight_pack"),
             ("pricing", "p58_daily_pack")}
GAPS56 = ("security44 未落盘待下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至五十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose56(WireClose55):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco38 = Eco38(base=self.eco37)
        self.survival_review_oversight58 = \
            SurvivalReviewOversight58(
                review=self.survival_oversight_review57)

    def health(self):
        h = super().health()
        h["gen_close56_layers"] = ["eco-service38", "pricing58"]
        h["eco38_wired"] = True
        h["pricing58_wired"] = True
        h["security44_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout56_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO38_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING58_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout56_inventory")
                or (organ == "eco_service"
                    and action in ECO38_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING58_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK56
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory56()
            if organ == "eco_service":
                return self._eco38(action, p, who["actor"])
            return self._pricing58(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory56(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close56_layers": h["gen_close56_layers"],
                "eco38_wired": True,
                "pricing58_wired": True,
                "security44_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS56) + list(GAPS55),
                "verdict": "待补",
                "note": "收口五十六清 eco38/pricing58 入总线"
                        "缺口; security44 未落盘诚实登记未接, "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco38(self, a, p, actor):
        e = self.eco38
        if a == "eco38_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco38_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco38_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco38_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco38_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco38_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco38_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco38_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco38_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco38_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco38_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco38_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service38 action {a}")

    def _pricing58(self, a, p, actor):
        r = self.survival_review_oversight58
        if a == "p58_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p58_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p58_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p58_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p58_escalation_review_status":
            return r.escalation_review_status()
        if a == "p58_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p58_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p58_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p58_review_oversight_pack":
            return r.review_oversight_pack58(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p58_daily_pack":
            return r.daily_pack58(p["today"], p["month"])
        if a == "p58_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p58_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p58_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing58 action {a}")
