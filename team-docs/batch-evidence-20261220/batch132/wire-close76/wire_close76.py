"""接线收口七十六 (batch132 逐线补位线): security54/pricing78 入总线。

承 batch131 收口七十五(security53/eco46/pricing77 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch132 pricing78 七十八代挂 pricing 器官
  (review=收口七十五同一 pricing77, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch114 security54 五十四层挂 security 器官
  (sealed53=收口七十五同一 security53, 全代同账, guard
  同一账本): 再验证/逾期处置/升级/交接封存再复核链、
  封存包无记录判待补 (施工中落盘齐, 本轮一并接)。
eco-service47 施工时主文件+测试落盘、README 未齐,
本轮不接半成品,
eco47_wired=False 诚实
登记不冒充, 待其交付下轮收口。cockpit 快照/治理/双账
底稿非器官不入总线。身份只来自令牌(payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至七十五; security
豁免前置策略闸, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch131/wire-close75", "batch114/security54",
          "batch132/pricing78",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close75 import WireClose75, GAPS75        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing78 import SurvivalReviewOversight78     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security54 = _cls("security54", "SecuritySealed")
_R = "_review" * 41
SEC54_ACTIONS = (
    "sec54_review_reverify_sealed_re" + _R,
    "sec54_review_disposition_sealed_re" + _R,
    "sec54_review_escalation_sealed_re" + _R,
    "sec54_review_handover_sealed_re" + _R,
    "sec54_sealed_re" + _R + "_report",
    "sec54_checkpoint", "sec54_audit_drain")

PRICING78_ACTIONS = (
    "p78_oversee_completion_review",
    "p78_completion_oversight_status",
    "p78_oversee_dispute_review",
    "p78_review_escalation_oversight",
    "p78_escalation_review_status",
    "p78_oversee_sla_review",
    "p78_oversee_extension_review",
    "p78_oversee_annual_review",
    "p78_review_oversight_pack", "p78_daily_pack",
    "p78_checkpoint", "p78_audit_drain", "p78_verify")
USER_OK76 = {("security", "closeout76_inventory"),
             ("security", "sec54_sealed_re" + _R + "_report"),
             ("pricing", "p78_completion_oversight_status"),
             ("pricing", "p78_escalation_review_status"),
             ("pricing", "p78_review_oversight_pack"),
             ("pricing", "p78_daily_pack")}
GAPS76 = ("政策真值未登记齐 enforce 默认关(承收口二至七十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose76(WireClose75):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security54 = Security54(sealed53=self.security53)
        self.survival_review_oversight78 = \
            SurvivalReviewOversight78(
                review=self.survival_oversight_review77)

    def health(self):
        h = super().health()
        h["gen_close76_layers"] = ["security54", "pricing78"]
        h["pricing78_wired"] = True
        h["eco47_wired"] = False
        h["security54_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout76_inventory"
                     or action in SEC54_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING78_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout76_inventory"
                      or action in SEC54_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING78_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK76
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout76_inventory":
                    return self._inventory76()
                return self._security54(action, p, who["actor"])
            return self._pricing78(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory76(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close76_layers": h["gen_close76_layers"],
                "pricing78_wired": True,
                "eco47_wired": False,
                "security54_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS76) + list(GAPS75),
                "verdict": "待补",
                "note": "收口七十六清 security54/pricing78 入总线缺口; "
                        "eco47/security54 未落盘未接诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security54(self, a, p, actor):
        s = self.security54
        if a == "sec54_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec54_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec54_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec54_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec54_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec54_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec54_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security54 action {a}")

    def _pricing78(self, a, p, actor):
        r = self.survival_review_oversight78
        if a == "p78_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p78_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p78_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p78_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p78_escalation_review_status":
            return r.escalation_review_status()
        if a == "p78_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p78_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p78_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p78_review_oversight_pack":
            return r.review_oversight_pack78(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p78_daily_pack":
            return r.daily_pack78(p["today"], p["month"])
        if a == "p78_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p78_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p78_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing78 action {a}")
