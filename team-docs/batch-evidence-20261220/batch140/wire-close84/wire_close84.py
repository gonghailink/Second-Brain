"""接线收口八十四 (batch140 逐线补位线): pricing86 入总线。

承 batch139 收口八十三(eco50/security57/pricing85 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch140 pricing86 八十六代挂 pricing 器官
  (review=收口八十三同一 pricing85, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service51 施工时主文件+测试落盘、README 未齐,
本轮不接半成品, eco51_wired=False 诚实登记
(注: README 已于本线施工中落盘齐, 待下轮收口补接);
security58 施工时未落盘(无目录), security58_wired=False
诚实登记(注: 已于本线施工中落盘齐, 待下轮收口补接)。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十三; security 豁免前置策略
闸, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch139/wire-close83", "batch140/pricing86",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close83 import WireClose83, GAPS83        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing86 import SurvivalReviewOversight86     # noqa: E402

PRICING86_ACTIONS = (
    "p86_oversee_completion_review",
    "p86_completion_oversight_status",
    "p86_oversee_dispute_review",
    "p86_review_escalation_oversight",
    "p86_escalation_review_status",
    "p86_oversee_sla_review",
    "p86_oversee_extension_review",
    "p86_oversee_annual_review",
    "p86_review_oversight_pack", "p86_daily_pack",
    "p86_checkpoint", "p86_audit_drain", "p86_verify")
USER_OK84 = {("security", "closeout84_inventory"),
             ("pricing", "p86_completion_oversight_status"),
             ("pricing", "p86_escalation_review_status"),
             ("pricing", "p86_review_oversight_pack"),
             ("pricing", "p86_daily_pack")}
GAPS84 = ("eco-service51 README 未齐/security58 未落盘未接, "
          "待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十三)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose84(WireClose83):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.survival_review_oversight86 = \
            SurvivalReviewOversight86(
                review=self.survival_oversight_review85)

    def health(self):
        h = super().health()
        h["gen_close84_layers"] = ["pricing86"]
        h["eco51_wired"] = False
        h["security58_wired"] = False
        h["pricing86_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout84_inventory":
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING86_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout84_inventory")
                or (organ == "pricing"
                    and action in PRICING86_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK84
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory84()
            return self._pricing86(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory84(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close84_layers": h["gen_close84_layers"],
                "eco51_wired": False,
                "security58_wired": False,
                "pricing86_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS84) + list(GAPS83),
                "verdict": "待补",
                "note": "收口八十四清 pricing86 入总线缺口; "
                        "eco-service51 README 未齐/security58 "
                        "未落盘诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing86(self, a, p, actor):
        r = self.survival_review_oversight86
        if a == "p86_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p86_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p86_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p86_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p86_escalation_review_status":
            return r.escalation_review_status()
        if a == "p86_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p86_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p86_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p86_review_oversight_pack":
            return r.review_oversight_pack86(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p86_daily_pack":
            return r.daily_pack86(p["today"], p["month"])
        if a == "p86_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p86_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p86_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing86 action {a}")
