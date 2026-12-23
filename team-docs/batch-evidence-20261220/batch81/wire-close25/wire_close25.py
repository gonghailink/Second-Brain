"""接线收口二十五 (batch81 逐线补位线): eco19/security21/pricing27 入总线。

承 batch80 收口二十四(eco18/pricing26/security20 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch80 eco-service19 十九层挂 eco_service 器官
  (EcoService...SupervisionReview base=收口二十四同一 eco18,
  全代同账): 扫描复核监督(late 不洗白)、争议/升级/延期监督
  复核(不转已核验、amount=None、was_overdue 留痕)、金额/交接
  复核监督(不开通不接支付、不自动排班/认领)、收口包。注:
  eco19 开工时仅主文件落盘, test/README 在制, 不冒充已验。
- batch81 security21 二十一层挂 security 器官
  (SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReview
  sealed20=收口二十四同一 security20, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核复核
  复核复核、封存包(无记录判待补)。
- batch80 pricing27 二十七代挂 pricing 器官
  (SurvivalOversightReview27 review=收口二十四同一 pricing26,
  ops/gov 一本账): 完成监督复核(late 不洗白)、争议监督复核
  (不转 confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。注: pricing27
  开工时目录为空, 主文件/test 施工中落盘, 本线复跑 12/12。cockpit 快照/
治理/双账/夜交接底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十四; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch80/wire-close24", "batch80/eco-service19",
          "batch81/security21", "batch80/pricing27",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close24 import WireClose24, GAPS24        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service19 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview)
from security21 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReview)
from pricing27 import SurvivalOversightReview27     # noqa: E402

ECO19_ACTIONS = (
    "eco19_supervise_scan_review",
    "eco19_unsupervised_scan_reviews",
    "eco19_review_dispute_supervision",
    "eco19_review_escalation_supervision",
    "eco19_review_extension_supervision",
    "eco19_supervise_amount_review",
    "eco19_supervise_handover_review",
    "eco19_capacity_budget",
    "eco19_closure_pack",
    "eco19_checkpoint", "eco19_audit_drain", "eco19_verify")
SEC21_ACTIONS = (
    "sec21_review_reverify_sealed_re_review_review_review_review_review_review_review_review",
    "sec21_review_disposition_sealed_re_review_review_review_review_review_review_review_review",
    "sec21_review_escalation_sealed_re_review_review_review_review_review_review_review_review",
    "sec21_review_handover_sealed_re_review_review_review_review_review_review_review_review",
    "sec21_sealed_re_review_review_review_review_review_review_review_review_review_report",
    "sec21_checkpoint", "sec21_audit_drain")
PRICING27_ACTIONS = (
    "p27_review_completion_oversight",
    "p27_completion_review_status",
    "p27_review_dispute_oversight",
    "p27_oversee_escalation_review",
    "p27_escalation_oversight_status",
    "p27_review_sla_oversight",
    "p27_review_extension_oversight",
    "p27_review_annual_oversight",
    "p27_oversight_review_pack", "p27_daily_pack",
    "p27_checkpoint", "p27_audit_drain", "p27_verify")
USER_OK25 = {("security", "closeout25_inventory"),
             ("security",
              "sec21_sealed_re_review_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco19_unsupervised_scan_reviews"),
             ("eco_service", "eco19_capacity_budget"),
             ("eco_service", "eco19_closure_pack"),
             ("pricing", "p27_completion_review_status"),
             ("pricing", "p27_escalation_oversight_status"),
             ("pricing", "p27_oversight_review_pack"),
             ("pricing", "p27_daily_pack")}
GAPS25 = ("eco-service19/pricing27 test 施工中落盘已复跑 12/12, 归其线回报",
          "security21 自测一度红、其线已修复跑 12/12",
          "政策真值未登记齐 enforce 默认关(承收口二至二十四)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose25(WireClose24):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco19 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReview(
                base=self.eco18)
        self.security21 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReviewReview(
                sealed20=self.security20)
        self.survival_oversight_review27 = SurvivalOversightReview27(
            review=self.survival_review_oversight26)

    def health(self):
        h = super().health()
        h["gen_close25_layers"] = ["eco19", "security21", "pricing27"]
        h["eco19_wired"] = True
        h["security21_wired"] = True
        h["pricing27_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout25_inventory"
                    or action in SEC21_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO19_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING27_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout25_inventory"
                         or action in SEC21_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO19_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING27_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK25
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout25_inventory":
                    return self._inventory25()
                return self._security21(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco19(action, p, who["actor"])
            return self._pricing27(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory25(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close25_layers": h["gen_close25_layers"],
                "eco19_wired": True, "security21_wired": True,
                "pricing27_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_report_verdict":
                    self.security21
                    .sealed_re_review_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS25) + list(GAPS24),
                "verdict": "待补",
                "note": "收口二十五清 eco19/security21/pricing27 "
                        "入总线缺口; cockpit 快照/治理/"
                        "双账底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco19(self, a, p, actor):
        e = self.eco19
        if a == "eco19_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco19_unsupervised_scan_reviews":
            return {"unsupervised": e.unsupervised_scan_reviews()}
        if a == "eco19_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco19_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco19_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco19_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco19_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco19_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco19_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_review_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco19_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco19_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco19_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service19 action {a}")

    def _security21(self, a, p, actor):
        s = self.security21
        if a == "sec21_review_reverify_sealed_re_review_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec21_review_disposition_sealed_re_review_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec21_review_escalation_sealed_re_review_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec21_review_handover_sealed_re_review_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec21_sealed_re_review_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec21_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec21_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security21 action {a}")

    def _pricing27(self, a, p, actor):
        r = self.survival_oversight_review27
        if a == "p27_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p27_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p27_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p27_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p27_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p27_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p27_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p27_review_annual_oversight":
            return r.review_annual_oversight(actor, p["evidence_hash"])
        if a == "p27_oversight_review_pack":
            return r.oversight_review_pack27(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p27_daily_pack":
            return r.daily_pack27(p["today"], p["month"])
        if a == "p27_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p27_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p27_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing27 action {a}")
