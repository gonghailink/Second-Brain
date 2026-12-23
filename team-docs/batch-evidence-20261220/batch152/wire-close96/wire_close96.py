"""接线收口九十六 (batch152 逐线补位线): eco60/security67/pricing98 入总线。

承 batch151 收口九十五(eco59/security66/pricing97 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch122 eco-service60 六十层挂 eco_service 器官
  (base=收口九十五同一 eco59, 全代同账; 施工中落盘齐、
  自身测试 12/12 后本轮补接): 扫描监督复核(late 不
  洗白)、争议/升级/延期复核监督(不转已核验 amount=None
  was_overdue 留痕)、金额/交接监督复核(不开通不接支付
  不自动排班/认领)、收口包。
- batch127 security67 六十七层挂 security 器官
  (sealed66=收口九十五同一 security66, 全代同账;
  施工中落盘齐、自身测试 12/12 后本轮补接): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch152 pricing98 九十八代挂 pricing 器官
  (review=收口九十五同一 pricing97, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service61/security68 施工时未落盘齐(eco61 仅空目录、security68 无目录),
eco61_wired/security68_wired=False 诚实登记不冒充,
待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十五; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch151/wire-close95", "batch122/eco-service60",
          "batch127/security67",
          "batch152/pricing98",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close95 import WireClose95, GAPS95        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing98 import SurvivalReviewOversight98     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco60 = _cls("eco_service60", "EcoServiceClosure")
Security67 = _cls("security67", "SecuritySealed")
_R = "_review" * 54
SEC67_ACTIONS = (
    "sec67_review_reverify_sealed_re" + _R,
    "sec67_review_disposition_sealed_re" + _R,
    "sec67_review_escalation_sealed_re" + _R,
    "sec67_review_handover_sealed_re" + _R,
    "sec67_sealed_re" + _R + "_report",
    "sec67_checkpoint", "sec67_audit_drain")
ECO60_ACTIONS = (
    "eco60_review_scan_supervision",
    "eco60_unreviewed_scan_supervisions",
    "eco60_supervise_dispute_review",
    "eco60_supervise_escalation_review",
    "eco60_supervise_extension_review",
    "eco60_review_amount_supervision",
    "eco60_review_handover_supervision",
    "eco60_capacity_budget", "eco60_closure_pack",
    "eco60_checkpoint", "eco60_audit_drain", "eco60_verify")

PRICING98_ACTIONS = (
    "p98_oversee_completion_review",
    "p98_completion_oversight_status",
    "p98_oversee_dispute_review",
    "p98_review_escalation_oversight",
    "p98_escalation_review_status",
    "p98_oversee_sla_review",
    "p98_oversee_extension_review",
    "p98_oversee_annual_review",
    "p98_review_oversight_pack", "p98_daily_pack",
    "p98_checkpoint", "p98_audit_drain", "p98_verify")
USER_OK96 = {("security", "closeout96_inventory"),
             ("security", "sec67_sealed_re" + _R + "_report"),
             ("eco_service", "eco60_unreviewed_scan_supervisions"),
             ("eco_service", "eco60_capacity_budget"),
             ("eco_service", "eco60_closure_pack"),
             ("pricing", "p98_completion_oversight_status"),
             ("pricing", "p98_escalation_review_status"),
             ("pricing", "p98_review_oversight_pack"),
             ("pricing", "p98_daily_pack")}
GAPS96 = ("eco-service61/security68 未落盘未接, "
          "待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至九十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose96(WireClose95):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco60 = Eco60(base=self.eco59)
        self.security67 = Security67(sealed66=self.security66)
        self.survival_review_oversight98 = \
            SurvivalReviewOversight98(
                review=self.survival_oversight_review97)

    def health(self):
        h = super().health()
        h["gen_close96_layers"] = ["eco-service60", "security67",
                                   "pricing98"]
        h["eco60_wired"] = True
        h["eco61_wired"] = False
        h["security68_wired"] = False
        h["security67_wired"] = True
        h["pricing98_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout96_inventory"
                     or action in SEC67_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO60_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING98_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout96_inventory"
                      or action in SEC67_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO60_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING98_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK96
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout96_inventory":
                    return self._inventory96()
                return self._security67(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco60(action, p, who["actor"])
            return self._pricing98(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory96(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close96_layers": h["gen_close96_layers"],
                "eco60_wired": True,
                "eco61_wired": False,
                "security68_wired": False,
                "security67_wired": True,
                "pricing98_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS96) + list(GAPS95),
                "verdict": "待补",
                "note": "收口九十六清 eco60/security67/pricing98 入总线缺口; "
                        "eco61/security68 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing98(self, a, p, actor):
        r = self.survival_review_oversight98
        if a == "p98_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p98_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p98_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p98_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p98_escalation_review_status":
            return r.escalation_review_status()
        if a == "p98_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p98_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p98_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p98_review_oversight_pack":
            return r.review_oversight_pack98(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p98_daily_pack":
            return r.daily_pack98(p["today"], p["month"])
        if a == "p98_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p98_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p98_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing98 action {a}")

    def _eco60(self, a, p, actor):
        e = self.eco60
        if a == "eco60_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco60_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco60_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco60_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco60_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco60_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco60_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco60_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco60_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco60_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco60_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco60_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service60 action {a}")

    def _security67(self, a, p, actor):
        s = self.security67
        if a == "sec67_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec67_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec67_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec67_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec67_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec67_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec67_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security67 action {a}")
