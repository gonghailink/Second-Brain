"""接线收口五十七 (batch113 逐线补位线): security44/pricing59 入总线。

承 batch112 收口五十六(eco38/pricing58 入总线, security44
未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch104 security44 四十四层挂 security 器官
  (sealed43=收口五十四同一 security43, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补 (收口五十六时未落盘, 本轮补接)。
- batch113 pricing59 五十九代挂 pricing 器官
  (oversight=收口五十六同一 pricing58, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service39 施工中主文件+测试落盘、README 未齐, 本轮不接半成品,
eco39_wired=False 诚实登记不冒充, 待其交付下轮
收口。cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/
审计链承收口一至五十六; security 豁免前置策略闸,
pricing 先过前置闸。恢复不走总线。本地样机未部署,
未接生产总线; 金额建议非定案, 钱/处罚永不 AI 终裁,
正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch112/wire-close56", "batch104/security44",
          "batch113/pricing59", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close56 import WireClose56, GAPS56        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing59 import SurvivalOversightReview59     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security44 = _cls("security44", "SecuritySealed")
_R = "_review" * 31
SEC44_ACTIONS = (
    "sec44_review_reverify_sealed_re" + _R,
    "sec44_review_disposition_sealed_re" + _R,
    "sec44_review_escalation_sealed_re" + _R,
    "sec44_review_handover_sealed_re" + _R,
    "sec44_sealed_re" + _R + "_report",
    "sec44_checkpoint", "sec44_audit_drain")
PRICING59_ACTIONS = (
    "p59_review_completion_oversight",
    "p59_completion_review_status",
    "p59_review_dispute_oversight",
    "p59_oversee_escalation_review",
    "p59_escalation_oversight_status",
    "p59_review_sla_oversight",
    "p59_review_extension_oversight",
    "p59_review_annual_oversight",
    "p59_oversight_review_pack", "p59_daily_pack",
    "p59_checkpoint", "p59_audit_drain", "p59_verify")
USER_OK57 = {("security", "closeout57_inventory"),
             ("security", "sec44_sealed_re" + _R + "_report"),
             ("pricing", "p59_completion_review_status"),
             ("pricing", "p59_escalation_oversight_status"),
             ("pricing", "p59_oversight_review_pack"),
             ("pricing", "p59_daily_pack")}
GAPS57 = ("eco-service39 未齐待下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至五十六)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose57(WireClose56):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security44 = Security44(sealed43=self.security43)
        self.survival_oversight_review59 = \
            SurvivalOversightReview59(
                oversight=self.survival_review_oversight58)

    def health(self):
        h = super().health()
        h["gen_close57_layers"] = ["security44", "pricing59"]
        h["security44_wired"] = True
        h["pricing59_wired"] = True
        h["eco39_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout57_inventory"
                    or action in SEC44_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING59_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout57_inventory"
                      or action in SEC44_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING59_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK57
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout57_inventory":
                    return self._inventory57()
                return self._security44(action, p, who["actor"])
            return self._pricing59(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory57(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close57_layers": h["gen_close57_layers"],
                "security44_wired": True,
                "pricing59_wired": True,
                "eco39_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS57) + list(GAPS56),
                "verdict": "待补",
                "note": "收口五十七清 security44/pricing59 入总线"
                        "缺口; eco-service39 未齐诚实登记未接, "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security44(self, a, p, actor):
        s = self.security44
        if a == "sec44_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec44_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec44_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec44_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec44_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec44_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec44_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security44 action {a}")

    def _pricing59(self, a, p, actor):
        r = self.survival_oversight_review59
        if a == "p59_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p59_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p59_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p59_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p59_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p59_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p59_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p59_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p59_oversight_review_pack":
            return r.oversight_review_pack59(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p59_daily_pack":
            return r.daily_pack59(p["today"], p["month"])
        if a == "p59_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p59_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p59_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing59 action {a}")
