"""接线收口四十三 (batch99 逐线补位线): pricing45 入总线。

承 batch98 收口四十二(eco30/pricing44 入总线, security37 当时
未落盘未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch99 pricing45 四十五代挂 pricing 器官
  (oversight=收口四十二同一 pricing44, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
security37 主文件+测试已落盘但 README 未落盘(施工中),
eco-service31 尚未落盘, 本轮无 security/eco 新层可接,
security37_wired=False/eco31_wired=False 诚实登记不冒充,
待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十二; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch98/wire-close42", "batch99/pricing45",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close42 import WireClose42, GAPS42        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing45 import SurvivalOversightReview45     # noqa: E402

PRICING45_ACTIONS = (
    "p45_review_completion_oversight",
    "p45_completion_review_status",
    "p45_review_dispute_oversight",
    "p45_oversee_escalation_review",
    "p45_escalation_oversight_status",
    "p45_review_sla_oversight",
    "p45_review_extension_oversight",
    "p45_review_annual_oversight",
    "p45_oversight_review_pack", "p45_daily_pack",
    "p45_checkpoint", "p45_audit_drain", "p45_verify")
USER_OK43 = {("security", "closeout43_inventory"),
             ("pricing", "p45_completion_review_status"),
             ("pricing", "p45_escalation_oversight_status"),
             ("pricing", "p45_oversight_review_pack"),
             ("pricing", "p45_daily_pack")}
GAPS43 = ("security37 README 未落盘未接线",
          "eco-service31 未落盘未接线",
          "政策真值未登记齐 enforce 默认关(承收口二至四十二)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose43(WireClose42):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_oversight_review45 = \
            SurvivalOversightReview45(
                oversight=self.survival_review_oversight44)

    def health(self):
        h = super().health()
        h["gen_close43_layers"] = ["pricing45"]
        h["pricing45_wired"] = True
        h["security37_wired"] = False
        h["eco31_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout43_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING45_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout43_inventory")
                or (organ == "pricing"
                    and action in PRICING45_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK43
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory43()
            return self._pricing45(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory43(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close43_layers": h["gen_close43_layers"],
                "pricing45_wired": True,
                "security37_wired": False,
                "eco31_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS43) + list(GAPS42),
                "verdict": "待补",
                "note": "收口四十三清 pricing45 入总线缺口; "
                        "security37 README 未落盘、eco31 未落盘"
                        "未接; cockpit 快照/治理/双账底稿非器官"
                        "未入总线, 已知待补不因接线消失, 未部署"}

    def _pricing45(self, a, p, actor):
        r = self.survival_oversight_review45
        if a == "p45_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p45_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p45_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p45_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p45_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p45_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p45_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p45_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p45_oversight_review_pack":
            return r.oversight_review_pack45(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p45_daily_pack":
            return r.daily_pack45(p["today"], p["month"])
        if a == "p45_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p45_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p45_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing45 action {a}")
