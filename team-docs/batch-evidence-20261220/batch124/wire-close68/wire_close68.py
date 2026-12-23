"""接线收口六十八 (batch124 逐线补位线): pricing70 入总线。

承 batch123 收口六十七(eco42/pricing69 入总线, security50
未落盘诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch124 pricing70 七十代挂 pricing 器官
  (review=收口六十七同一 pricing69, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service43 施工时未落盘(无目录)、security50 施工时
为空目录未落盘, 本轮无新层可接, eco43_wired=False /
security50_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十七; security 豁免前置策略闸, pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch123/wire-close67", "batch124/pricing70",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close67 import WireClose67, GAPS67        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing70 import SurvivalReviewOversight70     # noqa: E402

PRICING70_ACTIONS = (
    "p70_oversee_completion_review",
    "p70_completion_oversight_status",
    "p70_oversee_dispute_review",
    "p70_review_escalation_oversight",
    "p70_escalation_review_status",
    "p70_oversee_sla_review",
    "p70_oversee_extension_review",
    "p70_oversee_annual_review",
    "p70_review_oversight_pack", "p70_daily_pack",
    "p70_checkpoint", "p70_audit_drain", "p70_verify")
USER_OK68 = {("security", "closeout68_inventory"),
             ("pricing", "p70_completion_oversight_status"),
             ("pricing", "p70_escalation_review_status"),
             ("pricing", "p70_review_oversight_pack"),
             ("pricing", "p70_daily_pack")}
GAPS68 = ("政策真值未登记齐 enforce 默认关(承收口二至六十七)",
          "eco-service43/security50 落盘后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose68(WireClose67):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_review_oversight70 = \
            SurvivalReviewOversight70(
                review=self.survival_oversight_review69)

    def health(self):
        h = super().health()
        h["gen_close68_layers"] = ["pricing70"]
        h["pricing70_wired"] = True
        h["eco43_wired"] = False
        h["security50_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" \
                    and action == "closeout68_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING70_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout68_inventory")
                or (organ == "pricing"
                    and action in PRICING70_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK68
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory68()
            return self._pricing70(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory68(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close68_layers": h["gen_close68_layers"],
                "pricing70_wired": True,
                "eco43_wired": False,
                "security50_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS68) + list(GAPS67),
                "verdict": "待补",
                "note": "收口六十八清 pricing70 入总线"
                        "缺口; eco43/security50 未落盘诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _pricing70(self, a, p, actor):
        r = self.survival_review_oversight70
        if a == "p70_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p70_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p70_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p70_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p70_escalation_review_status":
            return r.escalation_review_status()
        if a == "p70_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p70_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p70_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p70_review_oversight_pack":
            return r.review_oversight_pack70(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p70_daily_pack":
            return r.daily_pack70(p["today"], p["month"])
        if a == "p70_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p70_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p70_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing70 action {a}")
