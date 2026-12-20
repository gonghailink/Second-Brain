"""接线收口二十四 (batch80 逐线补位线): eco18/pricing26/security20 入总线。

承 batch79 收口二十三(security19 入总线, eco18 当时未落盘),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch78 eco-service18 十八层挂 eco_service 器官
  (EcoService...Supervision base=收口二十三同一 eco17, 全代同账):
  扫描监督复核(late 不洗白)、争议/升级/延期复核监督
  (不转已核验、amount=None、was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付、不自动排班/认领)、收口包。收口二十三时
  eco18_wired=False 的缺口就此清掉。
- batch79 pricing26 二十六代挂 pricing 器官
  (SurvivalReviewOversight26 oversight=收口二十二同一 pricing25,
  ops/gov 一本账): 完成复核监督(late 不洗白)、争议复核监督
  (不转 confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch79 security20 二十层挂 security 器官
  (SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReview
  sealed19=收口二十三同一 security19, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核复核复核、
  封存包(无记录判待补)。注: security20 开工时仅主文件落盘, 其 test/README 施工中
  落盘, 本线复跑 12/12。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十三; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch79/wire-close23", "batch78/eco-service18",
          "batch79/pricing26", "batch79/security20",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close23 import WireClose23, GAPS23        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from eco_service18 import (                         # noqa: E402
    EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision)
from pricing26 import SurvivalReviewOversight26     # noqa: E402
from security20 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReview)

ECO18_ACTIONS = (
    "eco18_review_scan_supervision",
    "eco18_unreviewed_scan_supervisions",
    "eco18_supervise_dispute_review",
    "eco18_supervise_escalation_review",
    "eco18_supervise_extension_review",
    "eco18_review_amount_supervision",
    "eco18_review_handover_supervision",
    "eco18_capacity_budget",
    "eco18_closure_pack",
    "eco18_checkpoint", "eco18_audit_drain", "eco18_verify")
PRICING26_ACTIONS = (
    "p26_oversee_completion_review",
    "p26_completion_oversight_status",
    "p26_oversee_dispute_review",
    "p26_review_escalation_oversight",
    "p26_escalation_review_status",
    "p26_oversee_sla_review",
    "p26_oversee_extension_review",
    "p26_oversee_annual_review",
    "p26_review_oversight_pack", "p26_daily_pack",
    "p26_checkpoint", "p26_audit_drain", "p26_verify")
SEC20_ACTIONS = (
    "sec20_review_reverify_sealed_re_review_review_review_review_review_review_review",
    "sec20_review_disposition_sealed_re_review_review_review_review_review_review_review",
    "sec20_review_escalation_sealed_re_review_review_review_review_review_review_review",
    "sec20_review_handover_sealed_re_review_review_review_review_review_review_review",
    "sec20_sealed_re_review_review_review_review_review_review_review_review_report",
    "sec20_checkpoint", "sec20_audit_drain")
USER_OK24 = {("security", "closeout24_inventory"),
             ("security",
              "sec20_sealed_re_review_review_review_review_review_review_review_review_report"),
             ("eco_service", "eco18_unreviewed_scan_supervisions"),
             ("eco_service", "eco18_capacity_budget"),
             ("eco_service", "eco18_closure_pack"),
             ("pricing", "p26_completion_oversight_status"),
             ("pricing", "p26_escalation_review_status"),
             ("pricing", "p26_review_oversight_pack"),
             ("pricing", "p26_daily_pack")}
GAPS24 = ("security20 test 施工中落盘已复跑 12/12, 归其线回报",
          "政策真值未登记齐 enforce 默认关(承收口二至二十三)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose24(WireClose23):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco18 = \
            EcoServiceClosureSupervisionReviewSupervisionReviewSupervisionReviewSupervisionReviewSupervision(
                base=self.eco17)
        self.survival_review_oversight26 = SurvivalReviewOversight26(
            oversight=self.survival_oversight_review25)
        self.security20 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReviewReview(
                sealed19=self.security19)

    def health(self):
        h = super().health()
        h["gen_close24_layers"] = ["eco18", "pricing26", "security20"]
        h["eco18_wired"] = True
        h["pricing26_wired"] = True
        h["security20_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout24_inventory"
                    or action in SEC20_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service" and action in ECO18_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING26_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout24_inventory"
                         or action in SEC20_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO18_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING26_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK24
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout24_inventory":
                    return self._inventory24()
                return self._security20(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco18(action, p, who["actor"])
            return self._pricing26(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory24(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close24_layers": h["gen_close24_layers"],
                "eco18_wired": True, "pricing26_wired": True,
                "security20_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_report_verdict":
                    self.security20
                    .sealed_re_review_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS24) + list(GAPS23),
                "verdict": "待补",
                "note": "收口二十四清 eco18/pricing26/security20 "
                        "入总线缺口; cockpit 快照/治理/双账底稿非"
                        "器官未入总线, 已知待补不因接线消失, 未部署"}

    def _eco18(self, a, p, actor):
        e = self.eco18
        if a == "eco18_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco18_unreviewed_scan_supervisions":
            return {"unreviewed": e.unreviewed_scan_supervisions()}
        if a == "eco18_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco18_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco18_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco18_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco18_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco18_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco18_closure_pack":
            return e.closure_supervision_review_supervision_review_supervision_review_supervision_review_supervision_pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco18_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco18_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco18_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service18 action {a}")

    def _pricing26(self, a, p, actor):
        r = self.survival_review_oversight26
        if a == "p26_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p26_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p26_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p26_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p26_escalation_review_status":
            return r.escalation_review_status()
        if a == "p26_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p26_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p26_oversee_annual_review":
            return r.oversee_annual_review(actor, p["evidence_hash"])
        if a == "p26_review_oversight_pack":
            return r.review_oversight_pack26(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p26_daily_pack":
            return r.daily_pack26(p["today"], p["month"])
        if a == "p26_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p26_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p26_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing26 action {a}")

    def _security20(self, a, p, actor):
        s = self.security20
        if a == "sec20_review_reverify_sealed_re_review_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec20_review_disposition_sealed_re_review_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec20_review_escalation_sealed_re_review_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec20_review_handover_sealed_re_review_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec20_sealed_re_review_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec20_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec20_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security20 action {a}")
