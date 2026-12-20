"""接线收口八十九 (batch145 逐线补位线): security61/pricing91 入总线。

承 batch144 收口八十八(eco53/pricing90 入总线;
security61/eco54 未落盘诚实未接), 清此后已落盘未入
总线真器官缺口, import 真器官不重写:
- batch121 security61 六十一层挂 security 器官
  (sealed60=收口八十七同一 security60, 全代同账;
  落盘齐后本轮补接): 再验证/逾期处置/升级/交接
  封存再复核链、封存包无记录判待补。
- batch145 pricing91 九十一代挂 pricing 器官
  (oversight=收口八十八同一 pricing90, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service54 施工时主文件+测试落盘、README 未齐,
本轮不接半成品, eco54_wired=False 诚实登记不冒充,
待落盘齐下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十八; security 豁免前置策略
闸, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch144/wire-close88", "batch121/security61",
          "batch145/pricing91", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close88 import WireClose88, GAPS88        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing91 import SurvivalOversightReview91     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security61 = _cls("security61", "SecuritySealed")
_R = "_review" * 48
SEC61_ACTIONS = (
    "sec61_review_reverify_sealed_re" + _R,
    "sec61_review_disposition_sealed_re" + _R,
    "sec61_review_escalation_sealed_re" + _R,
    "sec61_review_handover_sealed_re" + _R,
    "sec61_sealed_re" + _R + "_report",
    "sec61_checkpoint", "sec61_audit_drain")
PRICING91_ACTIONS = (
    "p91_review_completion_oversight",
    "p91_completion_review_status",
    "p91_review_dispute_oversight",
    "p91_oversee_escalation_review",
    "p91_escalation_oversight_status",
    "p91_review_sla_oversight",
    "p91_review_extension_oversight",
    "p91_review_annual_oversight",
    "p91_oversight_review_pack", "p91_daily_pack",
    "p91_checkpoint", "p91_audit_drain", "p91_verify")
USER_OK89 = {("security", "closeout89_inventory"),
             ("security", "sec61_sealed_re" + _R + "_report"),
             ("pricing", "p91_completion_review_status"),
             ("pricing", "p91_escalation_oversight_status"),
             ("pricing", "p91_oversight_review_pack"),
             ("pricing", "p91_daily_pack")}
GAPS89 = ("eco-service54 README 未齐未接, 待落盘齐下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose89(WireClose88):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security61 = Security61(sealed60=self.security60)
        self.survival_oversight_review91 = \
            SurvivalOversightReview91(
                oversight=self.survival_review_oversight90)

    def health(self):
        h = super().health()
        h["gen_close89_layers"] = ["security61", "pricing91"]
        h["security61_wired"] = True
        h["pricing91_wired"] = True
        h["eco54_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout89_inventory"
                     or action in SEC61_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING91_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout89_inventory"
                      or action in SEC61_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING91_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK89
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout89_inventory":
                    return self._inventory89()
                return self._security61(action, p, who["actor"])
            return self._pricing91(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory89(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close89_layers": h["gen_close89_layers"],
                "security61_wired": True,
                "pricing91_wired": True,
                "eco54_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS89) + list(GAPS88),
                "verdict": "待补",
                "note": "收口八十九清 security61/pricing91 "
                        "入总线缺口; eco54 README 未齐"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _security61(self, a, p, actor):
        s = self.security61
        if a == "sec61_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec61_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec61_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec61_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec61_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec61_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec61_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security61 action {a}")

    def _pricing91(self, a, p, actor):
        r = self.survival_oversight_review91
        if a == "p91_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p91_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p91_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p91_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p91_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p91_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p91_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p91_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p91_oversight_review_pack":
            return r.oversight_review_pack91(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p91_daily_pack":
            return r.daily_pack91(p["today"], p["month"])
        if a == "p91_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p91_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p91_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing91 action {a}")
