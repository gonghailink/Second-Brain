"""接线收口六十五 (batch121 逐线补位线): pricing67 入总线。

承 batch120 收口六十四(eco41/security48/pricing66 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch121 pricing67 六十七代挂 pricing 器官
  (oversight=收口六十四同一 pricing66, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service42 施工时未落盘(无目录), eco42_wired=False
诚实登记; security49 施工时仅主文件落盘、测试/README
未齐, 本轮不接半成品, security49_wired=False 诚实登记
不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十四; security 豁免前置策略闸, pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch120/wire-close64", "batch121/pricing67",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close64 import WireClose64, GAPS64        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing67 import SurvivalOversightReview67     # noqa: E402

PRICING67_ACTIONS = (
    "p67_review_completion_oversight",
    "p67_completion_review_status",
    "p67_review_dispute_oversight",
    "p67_oversee_escalation_review",
    "p67_escalation_oversight_status",
    "p67_review_sla_oversight",
    "p67_review_extension_oversight",
    "p67_review_annual_oversight",
    "p67_oversight_review_pack", "p67_daily_pack",
    "p67_checkpoint", "p67_audit_drain", "p67_verify")
USER_OK65 = {("security", "closeout65_inventory"),
             ("pricing", "p67_completion_review_status"),
             ("pricing", "p67_escalation_oversight_status"),
             ("pricing", "p67_oversight_review_pack"),
             ("pricing", "p67_daily_pack")}
GAPS65 = ("政策真值未登记齐 enforce 默认关(承收口二至六十四)",
          "eco-service42 落盘后接线",
          "security49 测试/README 齐后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose65(WireClose64):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_oversight_review67 = \
            SurvivalOversightReview67(
                oversight=self.survival_review_oversight66)

    def health(self):
        h = super().health()
        h["gen_close65_layers"] = ["pricing67"]
        h["pricing67_wired"] = True
        h["eco42_wired"] = False
        h["security49_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" \
                    and action == "closeout65_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING67_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout65_inventory")
                or (organ == "pricing"
                    and action in PRICING67_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK65
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory65()
            return self._pricing67(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory65(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close65_layers": h["gen_close65_layers"],
                "pricing67_wired": True,
                "eco42_wired": False,
                "security49_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS65) + list(GAPS64),
                "verdict": "待补",
                "note": "收口六十五清 pricing67 入总线缺口; "
                        "eco42 未落盘/security49 测试/README "
                        "未齐诚实登记; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing67(self, a, p, actor):
        r = self.survival_oversight_review67
        if a == "p67_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p67_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p67_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p67_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p67_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p67_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p67_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p67_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p67_oversight_review_pack":
            return r.oversight_review_pack67(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p67_daily_pack":
            return r.daily_pack67(p["today"], p["month"])
        if a == "p67_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p67_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p67_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing67 action {a}")
