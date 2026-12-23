"""接线收口一零一 (batch157 逐线补位线): eco66/security72/pricing103 入总线。

承 batch156 收口一百(eco65/security71/pricing102 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch128 eco-service66 六十六层挂 eco_service 器官
  (base=收口一百同一 eco65, 全代同账; 施工中落盘齐、自身测试
  12/12 本席实跑后本轮补接): 扫描监督复核、争议/升级/延期复核监督、
  金额/交接监督复核、收口包。
- batch132 security72 七十二层挂 security 器官
  (sealed71=收口一百同一 security71, 全代同账): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch157 pricing103 一零三代挂 pricing 器官
  (oversight=收口一百同一 pricing102, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service67 施工时未落盘(终查无目录), eco67_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一百; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch156/wire-close100", "batch128/eco-service66",
          "batch132/security72",
          "batch157/pricing103", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close100 import WireClose100, GAPS100     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing103 import SurvivalOversightReview103   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco66 = _cls("eco_service66", "EcoServiceClosure")
Security72 = _cls("security72", "SecuritySealed")
_R = "_review" * 59
SEC72_ACTIONS = (
    "sec72_review_reverify_sealed_re" + _R,
    "sec72_review_disposition_sealed_re" + _R,
    "sec72_review_escalation_sealed_re" + _R,
    "sec72_review_handover_sealed_re" + _R,
    "sec72_sealed_re" + _R + "_report",
    "sec72_checkpoint", "sec72_audit_drain")
ECO66_ACTIONS = (
    "eco66_review_scan_supervision",
    "eco66_unreviewed_scan_supervisions",
    "eco66_supervise_dispute_review",
    "eco66_supervise_escalation_review",
    "eco66_supervise_extension_review",
    "eco66_review_amount_supervision",
    "eco66_review_handover_supervision",
    "eco66_capacity_budget", "eco66_closure_pack",
    "eco66_checkpoint", "eco66_audit_drain", "eco66_verify")
PRICING103_ACTIONS = (
    "p103_review_completion_oversight",
    "p103_completion_review_status",
    "p103_review_dispute_oversight",
    "p103_oversee_escalation_review",
    "p103_escalation_oversight_status",
    "p103_review_sla_oversight",
    "p103_review_extension_oversight",
    "p103_review_annual_oversight",
    "p103_oversight_review_pack", "p103_daily_pack",
    "p103_checkpoint", "p103_audit_drain", "p103_verify")
USER_OK101 = {("security", "closeout101_inventory"),
              ("security", "sec72_sealed_re" + _R + "_report"),
              ("pricing", "p103_completion_review_status"),
              ("pricing", "p103_escalation_oversight_status"),
              ("pricing", "p103_oversight_review_pack"),
              ("eco_service", "eco66_unreviewed_scan_supervisions"),
              ("eco_service", "eco66_capacity_budget"),
              ("eco_service", "eco66_closure_pack"),
              ("pricing", "p103_daily_pack")}
GAPS101 = ("eco-service67 未落盘未接, "
           "待交付下轮收口",
           "政策真值未登记齐 enforce 默认关(承收口二至一百)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose101(WireClose100):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco66 = Eco66(base=self.eco65)
        self.security72 = Security72(sealed71=self.security71)
        self.survival_oversight_review103 = \
            SurvivalOversightReview103(
                oversight=self.survival_review_oversight102)

    def health(self):
        h = super().health()
        h["gen_close101_layers"] = ["eco-service66", "security72",
                                   "pricing103"]
        h["eco66_wired"] = True
        h["eco67_wired"] = False
        h["security72_wired"] = True
        h["pricing103_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout101_inventory"
                     or action in SEC72_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO66_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING103_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout101_inventory"
                      or action in SEC72_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO66_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING103_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK101
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout101_inventory":
                    return self._inventory101()
                return self._security72(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco66(action, p, who["actor"])
            return self._pricing103(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory101(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close101_layers": h["gen_close101_layers"],
                "eco66_wired": True,
                "eco67_wired": False,
                "security72_wired": True,
                "pricing103_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS101) + list(GAPS100),
                "verdict": "待补",
                "note": "收口一零一清 eco66/security72/pricing103 入总线缺口; "
                        "eco67 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing103(self, a, p, actor):
        r = self.survival_oversight_review103
        if a == "p103_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p103_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p103_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p103_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p103_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p103_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p103_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p103_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p103_oversight_review_pack":
            return r.oversight_review_pack103(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p103_daily_pack":
            return r.daily_pack103(p["today"], p["month"])
        if a == "p103_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p103_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p103_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing103 action {a}")

    def _security72(self, a, p, actor):
        s = self.security72
        if a == "sec72_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec72_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec72_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec72_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec72_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec72_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec72_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security72 action {a}")

    def _eco66(self, a, p, actor):
        e = self.eco66
        if a == "eco66_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco66_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco66_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco66_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco66_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco66_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco66_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco66_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco66_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco66_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco66_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco66_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service66 action {a}")
