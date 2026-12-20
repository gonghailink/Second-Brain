"""接线收口六十三 (batch119 逐线补位线): pricing65 入总线。

承 batch118 收口六十二(security47/pricing64 入总线,
eco41 未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch119 pricing65 六十五代挂 pricing 器官
  (oversight=收口六十二同一 pricing64, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service41 施工中主文件+测试落盘、README 未齐,
本轮不接半成品, eco41_wired=False 诚实登记;
security48 施工时为空目录未落盘, security48_wired=False
诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十二; security 豁免前置策略闸, pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch118/wire-close62", "batch119/pricing65",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close62 import WireClose62, GAPS62        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing65 import SurvivalOversightReview65     # noqa: E402

PRICING65_ACTIONS = (
    "p65_review_completion_oversight",
    "p65_completion_review_status",
    "p65_review_dispute_oversight",
    "p65_oversee_escalation_review",
    "p65_escalation_oversight_status",
    "p65_review_sla_oversight",
    "p65_review_extension_oversight",
    "p65_review_annual_oversight",
    "p65_oversight_review_pack", "p65_daily_pack",
    "p65_checkpoint", "p65_audit_drain", "p65_verify")
USER_OK63 = {("security", "closeout63_inventory"),
             ("pricing", "p65_completion_review_status"),
             ("pricing", "p65_escalation_oversight_status"),
             ("pricing", "p65_oversight_review_pack"),
             ("pricing", "p65_daily_pack")}
GAPS63 = ("政策真值未登记齐 enforce 默认关(承收口二至六十二)",
          "eco-service41 README 齐后接线",
          "security48 落盘后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose63(WireClose62):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_oversight_review65 = \
            SurvivalOversightReview65(
                oversight=self.survival_review_oversight64)

    def health(self):
        h = super().health()
        h["gen_close63_layers"] = ["pricing65"]
        h["pricing65_wired"] = True
        h["eco41_wired"] = False
        h["security48_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" \
                    and action == "closeout63_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING65_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout63_inventory")
                or (organ == "pricing"
                    and action in PRICING65_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK63
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory63()
            return self._pricing65(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory63(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close63_layers": h["gen_close63_layers"],
                "pricing65_wired": True,
                "eco41_wired": False,
                "security48_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS63) + list(GAPS62),
                "verdict": "待补",
                "note": "收口六十三清 pricing65 入总线缺口; "
                        "eco41 README 未齐/security48 未落盘"
                        "诚实登记; cockpit 快照/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing65(self, a, p, actor):
        r = self.survival_oversight_review65
        if a == "p65_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p65_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p65_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p65_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p65_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p65_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p65_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p65_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p65_oversight_review_pack":
            return r.oversight_review_pack65(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p65_daily_pack":
            return r.daily_pack65(p["today"], p["month"])
        if a == "p65_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p65_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p65_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing65 action {a}")
