"""接线收口七十九 (batch135 逐线补位线): pricing81 入总线。

承 batch134 收口七十八(security55/pricing80 入总线,
eco48 当时未齐诚实未接),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch135 pricing81 八十一代挂 pricing 器官
  (oversight=收口七十八同一 pricing80, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service48 施工时主文件+测试落盘、README 未齐,
本轮不接半成品, eco48_wired=False 诚实登记不冒充
(注: README 已于本线施工中落盘齐, 待下轮收口补接);
security56 施工时未落盘(无目录),
security56_wired=False 诚实登记, 待交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至七十八; security 豁免前置策略
闸, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch134/wire-close78", "batch135/pricing81",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close78 import WireClose78, GAPS78        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing81 import SurvivalOversightReview81     # noqa: E402

PRICING81_ACTIONS = (
    "p81_review_completion_oversight",
    "p81_completion_review_status",
    "p81_review_dispute_oversight",
    "p81_oversee_escalation_review",
    "p81_escalation_oversight_status",
    "p81_review_sla_oversight",
    "p81_review_extension_oversight",
    "p81_review_annual_oversight",
    "p81_oversight_review_pack", "p81_daily_pack",
    "p81_checkpoint", "p81_audit_drain", "p81_verify")
USER_OK79 = {("security", "closeout79_inventory"),
             ("pricing", "p81_completion_review_status"),
             ("pricing", "p81_escalation_oversight_status"),
             ("pricing", "p81_oversight_review_pack"),
             ("pricing", "p81_daily_pack")}
GAPS79 = ("政策真值未登记齐 enforce 默认关(承收口二至七十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose79(WireClose78):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_oversight_review81 = \
            SurvivalOversightReview81(
                oversight=self.survival_review_oversight80)

    def health(self):
        h = super().health()
        h["gen_close79_layers"] = ["pricing81"]
        h["pricing81_wired"] = True
        h["eco48_wired"] = False
        h["security56_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout79_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING81_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout79_inventory")
                or (organ == "pricing"
                    and action in PRICING81_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK79
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory79()
            return self._pricing81(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory79(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close79_layers": h["gen_close79_layers"],
                "pricing81_wired": True,
                "eco48_wired": False,
                "security56_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS79) + list(GAPS78),
                "verdict": "待补",
                "note": "收口七十九清 pricing81 入总线缺口; "
                        "eco48 施工时未齐/security56 未落盘"
                        "未接诚实登记; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing81(self, a, p, actor):
        r = self.survival_oversight_review81
        if a == "p81_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p81_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p81_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p81_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p81_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p81_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p81_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p81_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p81_oversight_review_pack":
            return r.oversight_review_pack81(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p81_daily_pack":
            return r.daily_pack81(p["today"], p["month"])
        if a == "p81_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p81_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p81_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing81 action {a}")
