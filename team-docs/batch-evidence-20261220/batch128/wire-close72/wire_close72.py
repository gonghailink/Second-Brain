"""接线收口七十二 (batch128 逐线补位线): pricing74 入总线。

承 batch127 收口七十一(security51/pricing73 入总线,
eco44 未落盘诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch128 pricing74 七十四代挂 pricing 器官
  (review=收口七十一同一 pricing73, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service44 施工时主文件+测试落盘、README 未齐,
本轮不接半成品, eco44_wired=False 诚实登记不冒充;
security52 施工时未落盘(无目录), security52_wired=False
诚实登记, 待其交付下轮收口。cockpit 快照/治理/双账
底稿非器官不入总线。身份只来自令牌(payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至七十一; security
豁免前置策略闸, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch127/wire-close71", "batch128/pricing74",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close71 import WireClose71, GAPS71        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing74 import SurvivalReviewOversight74     # noqa: E402

PRICING74_ACTIONS = (
    "p74_oversee_completion_review",
    "p74_completion_oversight_status",
    "p74_oversee_dispute_review",
    "p74_review_escalation_oversight",
    "p74_escalation_review_status",
    "p74_oversee_sla_review",
    "p74_oversee_extension_review",
    "p74_oversee_annual_review",
    "p74_review_oversight_pack", "p74_daily_pack",
    "p74_checkpoint", "p74_audit_drain", "p74_verify")
USER_OK72 = {("security", "closeout72_inventory"),
             ("pricing", "p74_completion_oversight_status"),
             ("pricing", "p74_escalation_review_status"),
             ("pricing", "p74_review_oversight_pack"),
             ("pricing", "p74_daily_pack")}
GAPS72 = ("政策真值未登记齐 enforce 默认关(承收口二至七十一)",
          "eco-service44 落盘齐后接线",
          "security52 落盘后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose72(WireClose71):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_review_oversight74 = \
            SurvivalReviewOversight74(
                review=self.survival_oversight_review73)

    def health(self):
        h = super().health()
        h["gen_close72_layers"] = ["pricing74"]
        h["pricing74_wired"] = True
        h["eco44_wired"] = False
        h["security52_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" \
                    and action == "closeout72_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING74_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout72_inventory")
                or (organ == "pricing"
                    and action in PRICING74_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK72
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory72()
            return self._pricing74(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory72(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close72_layers": h["gen_close72_layers"],
                "pricing74_wired": True,
                "eco44_wired": False,
                "security52_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS72) + list(GAPS71),
                "verdict": "待补",
                "note": "收口七十二清 pricing74 入总线缺口; "
                        "eco44 未齐/security52 未落盘诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _pricing74(self, a, p, actor):
        r = self.survival_review_oversight74
        if a == "p74_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p74_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p74_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p74_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p74_escalation_review_status":
            return r.escalation_review_status()
        if a == "p74_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p74_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p74_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p74_review_oversight_pack":
            return r.review_oversight_pack74(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p74_daily_pack":
            return r.daily_pack74(p["today"], p["month"])
        if a == "p74_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p74_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p74_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing74 action {a}")
