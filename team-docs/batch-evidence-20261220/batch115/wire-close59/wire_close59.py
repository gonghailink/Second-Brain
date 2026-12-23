"""接线收口五十九 (batch115 逐线补位线): pricing61 入总线。

承 batch114 收口五十八(eco39/security45/pricing60 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch115 pricing61 六十一代挂 pricing 器官
  (oversight=收口五十八同一 pricing60, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
security46(batch106)/eco-service40(batch102)施工时
测试/README 未齐, 本轮无新层可接, security46_wired/
eco40_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至五十八; security 豁免前置策略闸, pricing 先过
前置闸。恢复不走总线。本地样机未部署, 未接生产总线;
金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch114/wire-close58", "batch115/pricing61",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close58 import WireClose58, GAPS58        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing61 import SurvivalOversightReview61     # noqa: E402

PRICING61_ACTIONS = (
    "p61_review_completion_oversight",
    "p61_completion_review_status",
    "p61_review_dispute_oversight",
    "p61_oversee_escalation_review",
    "p61_escalation_oversight_status",
    "p61_review_sla_oversight",
    "p61_review_extension_oversight",
    "p61_review_annual_oversight",
    "p61_oversight_review_pack", "p61_daily_pack",
    "p61_checkpoint", "p61_audit_drain", "p61_verify")
USER_OK59 = {("security", "closeout59_inventory"),
             ("pricing", "p61_completion_review_status"),
             ("pricing", "p61_escalation_oversight_status"),
             ("pricing", "p61_oversight_review_pack"),
             ("pricing", "p61_daily_pack")}
GAPS59 = ("security46/eco-service40 落盘齐后接线",
          "政策真值未登记齐 enforce 默认关(承收口二至五十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose59(WireClose58):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_oversight_review61 = \
            SurvivalOversightReview61(
                oversight=self.survival_review_oversight60)

    def health(self):
        h = super().health()
        h["gen_close59_layers"] = ["pricing61"]
        h["pricing61_wired"] = True
        h["security46_wired"] = False
        h["eco40_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout59_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING61_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout59_inventory")
                or (organ == "pricing"
                    and action in PRICING61_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK59
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory59()
            return self._pricing61(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory59(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close59_layers": h["gen_close59_layers"],
                "pricing61_wired": True,
                "security46_wired": False,
                "eco40_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS59) + list(GAPS58),
                "verdict": "待补",
                "note": "收口五十九清 pricing61 入总线缺口; "
                        "security46/eco40 未齐诚实登记; cockpit "
                        "快照/治理/双账底稿非器官未入总线, 已知"
                        "待补不因接线消失, 未部署"}

    def _pricing61(self, a, p, actor):
        r = self.survival_oversight_review61
        if a == "p61_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p61_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p61_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p61_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p61_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p61_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p61_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p61_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p61_oversight_review_pack":
            return r.oversight_review_pack61(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p61_daily_pack":
            return r.daily_pack61(p["today"], p["month"])
        if a == "p61_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p61_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p61_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing61 action {a}")
