"""接线收口三十二 (batch88 逐线补位线): security28/pricing34 入总线。

承 batch87 收口三十一(eco25/security27/pricing33 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch88 pricing34 三十四代挂 pricing 器官
  (oversight=收口三十一同一 pricing33, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch88 security28 二十八层挂 security 器官
  (sealed27=收口三十一同一 security27, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
eco-service26 尚未落盘, 本轮无 eco 新层可接, 诚实登记不冒充;
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十一; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch87/wire-close31", "batch88/pricing34",
          "batch88/security28", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close31 import WireClose31, GAPS31        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing34 import SurvivalReviewOversight34     # noqa: E402
from security28 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

_R = "_review" * 15
_RR = "_review" * 16
SEC28_ACTIONS = (
    "sec28_review_reverify_sealed_re" + _R,
    "sec28_review_disposition_sealed_re" + _R,
    "sec28_review_escalation_sealed_re" + _R,
    "sec28_review_handover_sealed_re" + _R,
    "sec28_sealed_re" + _RR + "_report",
    "sec28_checkpoint", "sec28_audit_drain")
PRICING34_ACTIONS = (
    "p34_oversee_completion_review",
    "p34_completion_oversight_status",
    "p34_oversee_dispute_review",
    "p34_review_escalation_oversight",
    "p34_escalation_review_status",
    "p34_oversee_sla_review",
    "p34_oversee_extension_review",
    "p34_oversee_annual_review",
    "p34_review_oversight_pack", "p34_daily_pack",
    "p34_checkpoint", "p34_audit_drain", "p34_verify")
USER_OK32 = {("security", "closeout32_inventory"),
             ("security", "sec28_sealed_re" + _RR + "_report"),
             ("pricing", "p34_completion_oversight_status"),
             ("pricing", "p34_escalation_review_status"),
             ("pricing", "p34_review_oversight_pack"),
             ("pricing", "p34_daily_pack")}
GAPS32 = ("eco-service26 未落盘, eco 新层待其交付后下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至三十一)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose32(WireClose31):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security28 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed27=self.security27)
        self.survival_review_oversight34 = SurvivalReviewOversight34(
            oversight=self.survival_oversight_review33)

    def health(self):
        h = super().health()
        h["gen_close32_layers"] = ["security28", "pricing34"]
        h["pricing34_wired"] = True
        h["security28_wired"] = True
        h["eco26_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout32_inventory"
                    or action in SEC28_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING34_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout32_inventory"
                         or action in SEC28_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING34_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK32
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout32_inventory":
                    return self._inventory32()
                return self._security28(action, p, who["actor"])
            return self._pricing34(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory32(self):
        h = self.health()
        report = getattr(
            self.security28,
            "sealed_re" + _RR + "_report")()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close32_layers": h["gen_close32_layers"],
                "pricing34_wired": True,
                "security28_wired": True,
                "eco26_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict": report["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS32) + list(GAPS31),
                "verdict": "待补",
                "note": "收口三十二清 security28/pricing34 "
                        "入总线缺口; eco26 未落盘未接, "
                        "cockpit 快照/治理/双账底稿非器官"
                        "未入总线, 已知待补不因接线消失, 未部署"}

    def _security28(self, a, p, actor):
        s = self.security28
        if a == "sec28_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec28_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec28_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec28_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec28_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec28_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec28_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security28 action {a}")

    def _pricing34(self, a, p, actor):
        r = self.survival_review_oversight34
        if a == "p34_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p34_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p34_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p34_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p34_escalation_review_status":
            return r.escalation_review_status()
        if a == "p34_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p34_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p34_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p34_review_oversight_pack":
            return r.review_oversight_pack34(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p34_daily_pack":
            return r.daily_pack34(p["today"], p["month"])
        if a == "p34_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p34_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p34_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing34 action {a}")
