"""接线收口八十六 (batch142 逐线补位线): eco52/security59/pricing88 入总线。

承 batch141 收口八十五(eco51/security58/pricing87 入总线;
eco52/security59 当时未齐诚实未接), 清此后已落盘未入总线
真器官缺口, import 真器官不重写:
- batch114 eco-service52 五十二层挂 eco_service 器官
  (base=收口八十五同一 eco51, 全代同账; 落盘齐、
  自身测试 12/12 后本轮补接): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch119 security59 五十九层挂 security 器官
  (sealed58=收口八十五同一 security58, 全代同账;
  落盘齐、自身测试 12/12 后本轮补接): 再验证/逾期
  处置/升级/交接封存再复核链、封存包无记录判待补。
- batch142 pricing88 八十八代挂 pricing 器官
  (review=收口八十五同一 pricing87, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service53 施工时未齐(security60 未落盘),
eco53_wired/security60_wired=False 诚实登记不冒充,
待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十五; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch141/wire-close85", "batch114/eco-service52",
          "batch119/security59", "batch142/pricing88",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close85 import WireClose85, GAPS85        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing88 import SurvivalReviewOversight88     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco52 = _cls("eco_service52", "EcoServiceClosure")
Security59 = _cls("security59", "SecuritySealed")
_R = "_review" * 46
SEC59_ACTIONS = (
    "sec59_review_reverify_sealed_re" + _R,
    "sec59_review_disposition_sealed_re" + _R,
    "sec59_review_escalation_sealed_re" + _R,
    "sec59_review_handover_sealed_re" + _R,
    "sec59_sealed_re" + _R + "_report",
    "sec59_checkpoint", "sec59_audit_drain")
ECO52_ACTIONS = (
    "eco52_review_scan_supervision",
    "eco52_unreviewed_scan_supervisions",
    "eco52_supervise_dispute_review",
    "eco52_supervise_escalation_review",
    "eco52_supervise_extension_review",
    "eco52_review_amount_supervision",
    "eco52_review_handover_supervision",
    "eco52_capacity_budget", "eco52_closure_pack",
    "eco52_checkpoint", "eco52_audit_drain", "eco52_verify")
PRICING88_ACTIONS = (
    "p88_oversee_completion_review",
    "p88_completion_oversight_status",
    "p88_oversee_dispute_review",
    "p88_review_escalation_oversight",
    "p88_escalation_review_status",
    "p88_oversee_sla_review",
    "p88_oversee_extension_review",
    "p88_oversee_annual_review",
    "p88_review_oversight_pack", "p88_daily_pack",
    "p88_checkpoint", "p88_audit_drain", "p88_verify")
USER_OK86 = {("security", "closeout86_inventory"),
             ("security", "sec59_sealed_re" + _R + "_report"),
             ("eco_service", "eco52_unreviewed_scan_supervisions"),
             ("eco_service", "eco52_capacity_budget"),
             ("eco_service", "eco52_closure_pack"),
             ("pricing", "p88_completion_oversight_status"),
             ("pricing", "p88_escalation_review_status"),
             ("pricing", "p88_review_oversight_pack"),
             ("pricing", "p88_daily_pack")}
GAPS86 = ("eco-service53 未齐/security60 未落盘未接, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose86(WireClose85):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco52 = Eco52(base=self.eco51)
        self.security59 = Security59(sealed58=self.security58)
        self.survival_review_oversight88 = \
            SurvivalReviewOversight88(
                review=self.survival_oversight_review87)

    def health(self):
        h = super().health()
        h["gen_close86_layers"] = ["eco-service52", "security59",
                                   "pricing88"]
        h["eco52_wired"] = True
        h["security59_wired"] = True
        h["pricing88_wired"] = True
        h["eco53_wired"] = False
        h["security60_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout86_inventory"
                     or action in SEC59_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO52_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING88_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout86_inventory"
                      or action in SEC59_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO52_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING88_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK86
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout86_inventory":
                    return self._inventory86()
                return self._security59(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco52(action, p, who["actor"])
            return self._pricing88(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory86(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close86_layers": h["gen_close86_layers"],
                "eco52_wired": True,
                "security59_wired": True,
                "pricing88_wired": True,
                "eco53_wired": False,
                "security60_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS86) + list(GAPS85),
                "verdict": "待补",
                "note": "收口八十六清 eco52/security59/pricing88 "
                        "入总线缺口; eco53 未齐/security60 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _security59(self, a, p, actor):
        s = self.security59
        if a == "sec59_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec59_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec59_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec59_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec59_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec59_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec59_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security59 action {a}")

    def _eco52(self, a, p, actor):
        e = self.eco52
        if a == "eco52_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco52_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco52_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco52_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco52_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco52_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco52_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco52_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco52_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco52_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco52_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco52_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service52 action {a}")

    def _pricing88(self, a, p, actor):
        r = self.survival_review_oversight88
        if a == "p88_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p88_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p88_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p88_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p88_escalation_review_status":
            return r.escalation_review_status()
        if a == "p88_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p88_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p88_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p88_review_oversight_pack":
            return r.review_oversight_pack88(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p88_daily_pack":
            return r.daily_pack88(p["today"], p["month"])
        if a == "p88_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p88_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p88_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing88 action {a}")
