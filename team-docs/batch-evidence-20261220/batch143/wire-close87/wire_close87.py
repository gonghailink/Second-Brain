"""接线收口八十七 (batch143 逐线补位线): security60/pricing89 入总线。

承 batch142 收口八十六(eco52/security59/pricing88 入总线;
eco53 未齐/security60 未落盘诚实未接), 清此后已落盘未入
总线真器官缺口, import 真器官不重写:
- batch120 security60 六十层挂 security 器官
  (sealed59=收口八十六同一 security59, 全代同账;
  落盘齐、自身测试 12/12 后本轮补接): 再验证/逾期
  处置/升级/交接封存再复核链、封存包无记录判待补。
- batch143 pricing89 八十九代挂 pricing 器官
  (oversight=收口八十六同一 pricing88, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service53 施工时主文件+测试落盘、README 未齐,
本轮不接半成品, eco53_wired=False 诚实登记不冒充,
待落盘齐下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十六; security 豁免前置策略
闸, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch142/wire-close86", "batch120/security60",
          "batch143/pricing89", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close86 import WireClose86, GAPS86        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing89 import SurvivalOversightReview89     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security60 = _cls("security60", "SecuritySealed")
_R = "_review" * 47
SEC60_ACTIONS = (
    "sec60_review_reverify_sealed_re" + _R,
    "sec60_review_disposition_sealed_re" + _R,
    "sec60_review_escalation_sealed_re" + _R,
    "sec60_review_handover_sealed_re" + _R,
    "sec60_sealed_re" + _R + "_report",
    "sec60_checkpoint", "sec60_audit_drain")
PRICING89_ACTIONS = (
    "p89_review_completion_oversight",
    "p89_completion_review_status",
    "p89_review_dispute_oversight",
    "p89_oversee_escalation_review",
    "p89_escalation_oversight_status",
    "p89_review_sla_oversight",
    "p89_review_extension_oversight",
    "p89_review_annual_oversight",
    "p89_oversight_review_pack", "p89_daily_pack",
    "p89_checkpoint", "p89_audit_drain", "p89_verify")
USER_OK87 = {("security", "closeout87_inventory"),
             ("security", "sec60_sealed_re" + _R + "_report"),
             ("pricing", "p89_completion_review_status"),
             ("pricing", "p89_escalation_oversight_status"),
             ("pricing", "p89_oversight_review_pack"),
             ("pricing", "p89_daily_pack")}
GAPS87 = ("eco-service53 README 未齐未接, 待落盘齐下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十六)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose87(WireClose86):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security60 = Security60(sealed59=self.security59)
        self.survival_oversight_review89 = \
            SurvivalOversightReview89(
                oversight=self.survival_review_oversight88)

    def health(self):
        h = super().health()
        h["gen_close87_layers"] = ["security60", "pricing89"]
        h["security60_wired"] = True
        h["pricing89_wired"] = True
        h["eco53_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout87_inventory"
                     or action in SEC60_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING89_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout87_inventory"
                      or action in SEC60_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING89_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK87
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout87_inventory":
                    return self._inventory87()
                return self._security60(action, p, who["actor"])
            return self._pricing89(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory87(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close87_layers": h["gen_close87_layers"],
                "security60_wired": True,
                "pricing89_wired": True,
                "eco53_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS87) + list(GAPS86),
                "verdict": "待补",
                "note": "收口八十七清 security60/pricing89 "
                        "入总线缺口; eco53 README 未齐"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _security60(self, a, p, actor):
        s = self.security60
        if a == "sec60_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec60_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec60_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec60_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec60_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec60_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec60_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security60 action {a}")

    def _pricing89(self, a, p, actor):
        r = self.survival_oversight_review89
        if a == "p89_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p89_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p89_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p89_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p89_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p89_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p89_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p89_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p89_oversight_review_pack":
            return r.oversight_review_pack89(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p89_daily_pack":
            return r.daily_pack89(p["today"], p["month"])
        if a == "p89_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p89_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p89_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing89 action {a}")
