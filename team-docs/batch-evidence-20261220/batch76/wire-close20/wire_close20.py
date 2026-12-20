"""接线收口二十 (batch76 逐线补位线): security17/pricing23 入总线。

承 batch75 收口十九(security16/pricing22/eco15 入总线), 清此后
已落盘未入总线真器官缺口:
- batch75 security17 监督复核封存再复核复核复核复核面挂 security
  器官 (SecuritySealedReReviewReviewReviewReview sealed16=收口十九
  同一 SecuritySealedReReviewReviewReview, 全代同一账本): 再验证/
  逾期处置/升级/交接封存再复核复核复核复核(异人护栏承器官, 复核
  不重置节律不自动认领不自动关闸)、封存再复核复核复核复核包。
- batch75 pricing23 监督复核再监督面挂 pricing 器官
  (SurvivalOversightReview23 review=收口十九同一
  SurvivalReviewOversight22, ops/gov 一本账): 完成监督复核
  (late 不洗白)、争议监督复核(不转 confirmed)、升级复核监督
  (未监督不可复核冒充)、SLA/延期/年度监督复核、监督复核包。
- eco-service16 本线开工时未落盘, 不冒充已接, 待下轮收口;
  batch75/76 其余件非器官不入总线: cockpit 快照 HTML、
  治理/双账底稿, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十九; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch75/wire-close19", "batch75/security17",
          "batch75/pricing23", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close19 import WireClose19, GAPS19        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security17 import SecuritySealedReReviewReviewReviewReview  # noqa
from pricing23 import SurvivalOversightReview23     # noqa: E402

SECURITY17_ACTIONS = (
    "sec17_review_reverify_sealed_re_review_review_review",
    "sec17_review_disposition_sealed_re_review_review_review",
    "sec17_review_escalation_sealed_re_review_review_review",
    "sec17_review_handover_sealed_re_review_review_review",
    "sec17_sealed_re_review_review_review_review_report",
    "sec17_checkpoint", "sec17_audit_drain")
PRICING23_ACTIONS = (
    "p23_review_completion_oversight",
    "p23_completion_review_status",
    "p23_review_dispute_oversight",
    "p23_oversee_escalation_review",
    "p23_escalation_oversight_status",
    "p23_review_sla_oversight",
    "p23_review_extension_oversight",
    "p23_review_annual_oversight",
    "p23_oversight_review_pack", "p23_daily_pack",
    "p23_checkpoint", "p23_audit_drain", "p23_verify")
USER_OK20 = {("security", "closeout20_inventory"),
             ("security",
              "sec17_sealed_re_review_review_review_review_report"),
             ("pricing", "p23_completion_review_status"),
             ("pricing", "p23_escalation_oversight_status"),
             ("pricing", "p23_oversight_review_pack"),
             ("pricing", "p23_daily_pack")}
GAPS20 = ("eco-service16 开工时未落盘未入总线, 待下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至十九)",
          "封存再复核复核复核复核/监督复核/升级/交接节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose20(WireClose19):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security_sealed_re_review_review_review_review = \
            SecuritySealedReReviewReviewReviewReview(
                sealed16=self.security_sealed_re_review_review_review)
        self.survival_oversight_review23 = \
            SurvivalOversightReview23(
                review=self.survival_review_oversight22)

    def health(self):
        h = super().health()
        h["gen_close20_layers"] = ["security17", "pricing23"]
        h["security17_wired"] = True
        h["pricing23_wired"] = True
        h["eco16_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout20_inventory"
                    or action in SECURITY17_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING23_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout20_inventory"
                         or action in SECURITY17_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING23_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK20
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout20_inventory":
                    return self._inventory20()
                return self._security17(action, p, who["actor"])
            return self._pricing23(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory20(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close20_layers": h["gen_close20_layers"],
                "security17_wired": True, "pricing23_wired": True,
                "eco16_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_re_review_review_review_review_verdict":
                    self.security_sealed_re_review_review_review_review
                    .sealed_re_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS20) + list(GAPS19),
                "verdict": "待补",
                "note": "收口二十清 security17/pricing23 入总线"
                        "缺口; eco16 未落盘未接、cockpit 快照/"
                        "治理/双账底稿非器官未入总线, 已知待补"
                        "不因接线消失, 未部署"}

    def _security17(self, a, p, actor):
        s = self.security_sealed_re_review_review_review_review
        if a == "sec17_review_reverify_sealed_re_review_review_review":
            return s.review_reverify_sealed_re_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec17_review_disposition_sealed_re_review_review_review":
            return s.review_disposition_sealed_re_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec17_review_escalation_sealed_re_review_review_review":
            return s.review_escalation_sealed_re_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec17_review_handover_sealed_re_review_review_review":
            return s.review_handover_sealed_re_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec17_sealed_re_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec17_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec17_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security17 action {a}")

    def _pricing23(self, a, p, actor):
        r = self.survival_oversight_review23
        if a == "p23_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p23_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p23_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p23_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p23_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p23_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p23_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p23_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p23_oversight_review_pack":
            return r.oversight_review_pack23(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p23_daily_pack":
            return r.daily_pack23(p["today"], p["month"])
        if a == "p23_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p23_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p23_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing23 action {a}")
