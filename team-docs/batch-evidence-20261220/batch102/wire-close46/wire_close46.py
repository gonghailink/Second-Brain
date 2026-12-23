"""接线收口四十六 (batch102 逐线补位线): security38/pricing48 入总线。

承 batch101 收口四十五(eco31/pricing47 入总线, security38 当时
README 未落盘未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch98 security38 三十八层挂 security 器官
  (sealed37=收口四十四同一 security37, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
- batch102 pricing48 四十八代挂 pricing 器官
  (review=收口四十五同一 pricing47, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service32 尚未落盘, 本轮无 eco 新层可接,
eco32_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十五; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch101/wire-close45", "batch102/pricing48",
          "batch98/security38", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close45 import WireClose45, GAPS45        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing48 import SurvivalReviewOversight48     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security38 = _cls("security38", "SecuritySealed")
_R = "_review" * 25
_RR = "_review" * 26
SEC38_ACTIONS = (
    "sec38_review_reverify_sealed_re" + _R,
    "sec38_review_disposition_sealed_re" + _R,
    "sec38_review_escalation_sealed_re" + _R,
    "sec38_review_handover_sealed_re" + _R,
    "sec38_sealed_re" + _RR + "_report",
    "sec38_checkpoint", "sec38_audit_drain")
PRICING48_ACTIONS = (
    "p48_oversee_completion_review",
    "p48_completion_oversight_status",
    "p48_oversee_dispute_review",
    "p48_review_escalation_oversight",
    "p48_escalation_review_status",
    "p48_oversee_sla_review",
    "p48_oversee_extension_review",
    "p48_oversee_annual_review",
    "p48_review_oversight_pack", "p48_daily_pack",
    "p48_checkpoint", "p48_audit_drain", "p48_verify")
USER_OK46 = {("security", "closeout46_inventory"),
             ("security", "sec38_sealed_re" + _RR + "_report"),
             ("pricing", "p48_completion_oversight_status"),
             ("pricing", "p48_escalation_review_status"),
             ("pricing", "p48_review_oversight_pack"),
             ("pricing", "p48_daily_pack")}
GAPS46 = ("eco-service32 未落盘未接线",
          "政策真值未登记齐 enforce 默认关(承收口二至四十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose46(WireClose45):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security38 = Security38(sealed37=self.security37)
        self.survival_review_oversight48 = \
            SurvivalReviewOversight48(
                review=self.survival_oversight_review47)

    def health(self):
        h = super().health()
        h["gen_close46_layers"] = ["security38", "pricing48"]
        h["security38_wired"] = True
        h["pricing48_wired"] = True
        h["eco32_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout46_inventory"
                     or action in SEC38_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING48_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout46_inventory"
                         or action in SEC38_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING48_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK46
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout46_inventory":
                    return self._inventory46()
                return self._security38(action, p, who["actor"])
            return self._pricing48(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory46(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close46_layers": h["gen_close46_layers"],
                "security38_wired": True,
                "pricing48_wired": True,
                "eco32_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS46) + list(GAPS45),
                "verdict": "待补",
                "note": "收口四十六清 security38/pricing48 "
                        "入总线缺口; eco32 未落盘未接; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security38(self, a, p, actor):
        s = self.security38
        if a == "sec38_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec38_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec38_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec38_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec38_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec38_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec38_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security38 action {a}")

    def _pricing48(self, a, p, actor):
        r = self.survival_review_oversight48
        if a == "p48_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p48_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p48_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p48_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p48_escalation_review_status":
            return r.escalation_review_status()
        if a == "p48_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p48_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p48_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p48_review_oversight_pack":
            return r.review_oversight_pack48(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p48_daily_pack":
            return r.daily_pack48(p["today"], p["month"])
        if a == "p48_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p48_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p48_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing48 action {a}")
