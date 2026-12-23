"""接线收口四十二 (batch98 逐线补位线): eco30/pricing44 入总线。

承 batch97 收口四十一(security36/pricing43 入总线, eco30 当时
测试/README 未落盘未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch92 eco-service30 三十层挂 eco_service 器官
  (base=收口四十同一 eco29, 全代同一账本): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch98 pricing44 四十四代挂 pricing 器官
  (review=收口四十一同一 pricing43, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security37 尚未落盘, 本轮无 security 新层可接,
security37_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十一; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch97/wire-close41", "batch92/eco-service30",
          "batch98/pricing44", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close41 import WireClose41, GAPS41        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing44 import SurvivalReviewOversight44     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco30 = _cls("eco_service30", "EcoServiceClosure")

ECO30_ACTIONS = (
    "eco30_review_scan_supervision",
    "eco30_unreviewed_scan_supervisions",
    "eco30_supervise_dispute_review",
    "eco30_supervise_escalation_review",
    "eco30_supervise_extension_review",
    "eco30_review_amount_supervision",
    "eco30_review_handover_supervision",
    "eco30_capacity_budget",
    "eco30_closure_pack",
    "eco30_checkpoint", "eco30_audit_drain", "eco30_verify")
PRICING44_ACTIONS = (
    "p44_oversee_completion_review",
    "p44_completion_oversight_status",
    "p44_oversee_dispute_review",
    "p44_review_escalation_oversight",
    "p44_escalation_review_status",
    "p44_oversee_sla_review",
    "p44_oversee_extension_review",
    "p44_oversee_annual_review",
    "p44_review_oversight_pack", "p44_daily_pack",
    "p44_checkpoint", "p44_audit_drain", "p44_verify")
USER_OK42 = {("security", "closeout42_inventory"),
             ("eco_service", "eco30_unreviewed_scan_supervisions"),
             ("eco_service", "eco30_capacity_budget"),
             ("eco_service", "eco30_closure_pack"),
             ("pricing", "p44_completion_oversight_status"),
             ("pricing", "p44_escalation_review_status"),
             ("pricing", "p44_review_oversight_pack"),
             ("pricing", "p44_daily_pack")}
GAPS42 = ("security37 未落盘未接线",
          "政策真值未登记齐 enforce 默认关(承收口二至四十一)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose42(WireClose41):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco30 = Eco30(base=self.eco29)
        self.survival_review_oversight44 = \
            SurvivalReviewOversight44(
                review=self.survival_oversight_review43)

    def health(self):
        h = super().health()
        h["gen_close42_layers"] = ["eco30", "pricing44"]
        h["eco30_wired"] = True
        h["pricing44_wired"] = True
        h["security37_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout42_inventory":
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO30_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING44_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout42_inventory")
                or (organ == "eco_service"
                    and action in ECO30_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING44_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK42
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory42()
            if organ == "eco_service":
                return self._eco30(action, p, who["actor"])
            return self._pricing44(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory42(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close42_layers": h["gen_close42_layers"],
                "eco30_wired": True,
                "pricing44_wired": True,
                "security37_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS42) + list(GAPS41),
                "verdict": "待补",
                "note": "收口四十二清 eco30/pricing44 入总线"
                        "缺口; security37 未落盘未接; cockpit "
                        "快照/治理/双账底稿非器官未入总线, "
                        "已知待补不因接线消失, 未部署"}

    def _eco30(self, a, p, actor):
        e = self.eco30
        if a == "eco30_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco30_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco30_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco30_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco30_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco30_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco30_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco30_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco30_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco30_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco30_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco30_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service30 action {a}")

    def _pricing44(self, a, p, actor):
        r = self.survival_review_oversight44
        if a == "p44_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p44_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p44_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p44_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p44_escalation_review_status":
            return r.escalation_review_status()
        if a == "p44_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p44_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p44_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p44_review_oversight_pack":
            return r.review_oversight_pack44(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p44_daily_pack":
            return r.daily_pack44(p["today"], p["month"])
        if a == "p44_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p44_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p44_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing44 action {a}")
