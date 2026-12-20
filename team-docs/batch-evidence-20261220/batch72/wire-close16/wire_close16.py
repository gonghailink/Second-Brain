"""接线收口十六 (batch72 逐线补位线): security14/pricing19 入总线。

承 batch71 收口十五(pricing18/eco12 入总线), 清此后未入总线
真器官缺口:
- batch72 security14 监督复核封存再复核面挂 security 器官
  (SecuritySealedReReview sealed=收口十四同一
  SecuritySealedClosureReview, 全代同账): 再验证/逾期处置/
  升级/交接封存再复核(异人真人+证据, 漂移重开只报不自动
  关闸, 复核不重置节律不自动认领)、封存再复核包。
- batch71 pricing19 复核监督再复核面挂 pricing 器官
  (SurvivalOversightReview19 oversight=收口十五同一
  SurvivalReviewOversight, ops/gov 一本账): 完成监督复核
  (late 不洗白)、争议监督复核(不转 confirmed)、升级复核
  监督(未复核不可监督冒充)、SLA/延期/年度监督复核、
  监督复核包。
- batch71/72 其余件非器官不入总线: cockpit 快照 HTML、
  治理/双账底稿, 盘点诚实登记。
身份只来自令牌(复核/监督人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至十五; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch71/wire-close15", "batch72/security14",
          "batch71/pricing19", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close15 import WireClose15, GAPS15        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security14 import SecuritySealedReReview       # noqa: E402
from pricing19 import SurvivalOversightReview19     # noqa: E402

SECURITY14_ACTIONS = (
    "sec14_review_reverify_sealed_again",
    "sec14_review_disposition_sealed_again",
    "sec14_review_escalation_sealed_again",
    "sec14_review_handover_sealed_again",
    "sec14_sealed_re_review_report",
    "sec14_checkpoint", "sec14_audit_drain")
PRICING19_ACTIONS = (
    "p19_review_completion_oversight",
    "p19_completion_review_status",
    "p19_review_dispute_oversight",
    "p19_oversee_escalation_review",
    "p19_escalation_oversight_status",
    "p19_review_sla_oversight",
    "p19_review_extension_oversight",
    "p19_review_annual_oversight",
    "p19_oversight_review_pack", "p19_daily_pack",
    "p19_checkpoint", "p19_audit_drain", "p19_verify")
USER_OK16 = {("security", "closeout16_inventory"),
             ("security", "sec14_sealed_re_review_report"),
             ("pricing", "p19_completion_review_status"),
             ("pricing", "p19_escalation_oversight_status"),
             ("pricing", "p19_oversight_review_pack"),
             ("pricing", "p19_daily_pack")}
GAPS16 = ("政策真值未登记齐 enforce 默认关(承收口二至十五)",
          "封存再复核/监督复核节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose16(WireClose15):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security_sealed_re_review = SecuritySealedReReview(
            sealed=self.security_sealed_closure)
        self.survival_oversight_review19 = \
            SurvivalOversightReview19(
                oversight=self.survival_review_oversight)

    def health(self):
        h = super().health()
        h["gen_close16_layers"] = ["security14", "pricing19"]
        h["security14_wired"] = True
        h["pricing19_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout16_inventory"
                    or action in SECURITY14_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING19_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout16_inventory"
                         or action in SECURITY14_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING19_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK16
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout16_inventory":
                    return self._inventory16()
                return self._security14(action, p, who["actor"])
            return self._pricing19(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory16(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close16_layers": h["gen_close16_layers"],
                "security14_wired": True, "pricing19_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_re_review_verdict":
                    self.security_sealed_re_review
                    .sealed_re_review_report()["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS16) + list(GAPS15),
                "verdict": "待补",
                "note": "收口十六清 security14/pricing19 入总线"
                        "缺口; cockpit 快照/治理/双账底稿非器官"
                        "未入总线, 已知待补不因接线消失, 未部署"}

    def _security14(self, a, p, actor):
        s = self.security_sealed_re_review
        if a == "sec14_review_reverify_sealed_again":
            return s.review_reverify_sealed_again(
                p["key"], actor, p["evidence_hash"])
        if a == "sec14_review_disposition_sealed_again":
            return s.review_disposition_sealed_again(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec14_review_escalation_sealed_again":
            return s.review_escalation_sealed_again(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec14_review_handover_sealed_again":
            return s.review_handover_sealed_again(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec14_sealed_re_review_report":
            return s.sealed_re_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec14_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec14_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security14 action {a}")

    def _pricing19(self, a, p, actor):
        r = self.survival_oversight_review19
        if a == "p19_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p19_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p19_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p19_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p19_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p19_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p19_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p19_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p19_oversight_review_pack":
            return r.oversight_review_pack(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p19_daily_pack":
            return r.daily_pack19(p["today"], p["month"])
        if a == "p19_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p19_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p19_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing19 action {a}")
