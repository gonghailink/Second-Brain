"""接线收口三十三 (batch89 逐线补位线): security29/pricing35 入总线。

承 batch88 收口三十二(security28/pricing34 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch89 pricing35 三十五代挂 pricing 器官
  (review=收口三十二同一 pricing34, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
- batch89 security29 二十九层挂 security 器官
  (sealed28=收口三十二同一 security28, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
eco-service26 尚未落盘, 本轮无 eco 新层可接, 诚实登记不冒充;
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十二; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch88/wire-close32", "batch89/pricing35",
          "batch89/security29", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close32 import WireClose32, GAPS32        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing35 import SurvivalOversightReview35     # noqa: E402
from security29 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview)

_R = "_review" * 16
_RR = "_review" * 17
SEC29_ACTIONS = (
    "sec29_review_reverify_sealed_re" + _R,
    "sec29_review_disposition_sealed_re" + _R,
    "sec29_review_escalation_sealed_re" + _R,
    "sec29_review_handover_sealed_re" + _R,
    "sec29_sealed_re" + _RR + "_report",
    "sec29_checkpoint", "sec29_audit_drain")
PRICING35_ACTIONS = (
    "p35_review_completion_oversight",
    "p35_completion_review_status",
    "p35_review_dispute_oversight",
    "p35_oversee_escalation_review",
    "p35_escalation_oversight_status",
    "p35_review_sla_oversight",
    "p35_review_extension_oversight",
    "p35_review_annual_oversight",
    "p35_oversight_review_pack", "p35_daily_pack",
    "p35_checkpoint", "p35_audit_drain", "p35_verify")
USER_OK33 = {("security", "closeout33_inventory"),
             ("security", "sec29_sealed_re" + _RR + "_report"),
             ("pricing", "p35_completion_review_status"),
             ("pricing", "p35_escalation_oversight_status"),
             ("pricing", "p35_oversight_review_pack"),
             ("pricing", "p35_daily_pack")}
GAPS33 = ("eco-service26 未落盘, eco 新层待其交付后下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至三十一)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose33(WireClose32):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security29 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed28=self.security28)
        self.survival_oversight_review35 = SurvivalOversightReview35(
            review=self.survival_review_oversight34)

    def health(self):
        h = super().health()
        h["gen_close33_layers"] = ["security29", "pricing35"]
        h["pricing35_wired"] = True
        h["security29_wired"] = True
        h["eco26_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout33_inventory"
                    or action in SEC29_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING35_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout33_inventory"
                         or action in SEC29_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING35_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK33
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout33_inventory":
                    return self._inventory33()
                return self._security29(action, p, who["actor"])
            return self._pricing35(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory33(self):
        h = self.health()
        report = getattr(
            self.security29,
            "sealed_re" + _RR + "_report")()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close33_layers": h["gen_close33_layers"],
                "pricing35_wired": True,
                "security29_wired": True,
                "eco26_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict": report["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS33) + list(GAPS32),
                "verdict": "待补",
                "note": "收口三十三清 security29/pricing35 "
                        "入总线缺口; eco26 未落盘未接, "
                        "cockpit 快照/治理/双账底稿非器官"
                        "未入总线, 已知待补不因接线消失, 未部署"}

    def _security29(self, a, p, actor):
        s = self.security29
        if a == "sec29_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec29_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec29_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec29_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec29_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec29_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec29_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security29 action {a}")

    def _pricing35(self, a, p, actor):
        r = self.survival_oversight_review35
        if a == "p35_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p35_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p35_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p35_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p35_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p35_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p35_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p35_review_annual_oversight":
            return r.review_annual_oversight(actor, p["evidence_hash"])
        if a == "p35_oversight_review_pack":
            return r.oversight_review_pack35(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p35_daily_pack":
            return r.daily_pack35(p["today"], p["month"])
        if a == "p35_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p35_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p35_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing35 action {a}")
