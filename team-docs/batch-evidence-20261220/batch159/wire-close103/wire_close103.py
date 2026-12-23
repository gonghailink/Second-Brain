"""接线收口一零三 (batch159 逐线补位线): eco69/security74/pricing105 入总线。

承 batch158 收口一零二(eco67/68/security73/pricing104 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch131 eco-service69 六十九层挂 eco_service 器官
  (base=收口一零二同一 eco68, 全代同账; 施工中落盘齐、自身测试
  12/12 本席实跑后本轮补接): 扫描监督复核、争议/升级/延期
  复核监督、金额/交接监督复核、收口包。
- batch134 security74 七十四层挂 security 器官
  (sealed73=收口一零二同一 security73, 全代同账): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch159 pricing105 一零五代挂 pricing 器官
  (oversight=收口一零二同一 pricing104, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service70 施工时未落盘(终查无目录), eco70_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一零二; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch158/wire-close102", "batch131/eco-service69",
          "batch134/security74",
          "batch159/pricing105", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close102 import WireClose102, GAPS102     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing105 import SurvivalOversightReview105   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco69 = _cls("eco_service69", "EcoServiceClosure")
Security74 = _cls("security74", "SecuritySealed")
_R = "_review" * 61
SEC74_ACTIONS = (
    "sec74_review_reverify_sealed_re" + _R,
    "sec74_review_disposition_sealed_re" + _R,
    "sec74_review_escalation_sealed_re" + _R,
    "sec74_review_handover_sealed_re" + _R,
    "sec74_sealed_re" + _R + "_report",
    "sec74_checkpoint", "sec74_audit_drain")
ECO69_ACTIONS = (
    "eco69_supervise_scan_review",
    "eco69_unsupervised_scan_reviews",
    "eco69_review_dispute_supervision",
    "eco69_review_escalation_supervision",
    "eco69_review_extension_supervision",
    "eco69_supervise_amount_review",
    "eco69_supervise_handover_review",
    "eco69_capacity_budget", "eco69_closure_pack",
    "eco69_checkpoint", "eco69_audit_drain", "eco69_verify")
PRICING105_ACTIONS = (
    "p105_review_completion_oversight",
    "p105_completion_review_status",
    "p105_review_dispute_oversight",
    "p105_oversee_escalation_review",
    "p105_escalation_oversight_status",
    "p105_review_sla_oversight",
    "p105_review_extension_oversight",
    "p105_review_annual_oversight",
    "p105_oversight_review_pack", "p105_daily_pack",
    "p105_checkpoint", "p105_audit_drain", "p105_verify")
USER_OK103 = {("security", "closeout103_inventory"),
              ("security", "sec74_sealed_re" + _R + "_report"),
              ("pricing", "p105_completion_review_status"),
              ("pricing", "p105_escalation_oversight_status"),
              ("pricing", "p105_oversight_review_pack"),
              ("eco_service", "eco69_unsupervised_scan_reviews"),
              ("eco_service", "eco69_capacity_budget"),
              ("eco_service", "eco69_closure_pack"),
              ("pricing", "p105_daily_pack")}
GAPS103 = ("eco-service70 未落盘未接, "
           "待交付下轮收口",
           "政策真值未登记齐 enforce 默认关(承收口二至一零二)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose103(WireClose102):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco69 = Eco69(base=self.eco68)
        self.security74 = Security74(sealed73=self.security73)
        self.survival_oversight_review105 = \
            SurvivalOversightReview105(
                oversight=self.survival_review_oversight104)

    def health(self):
        h = super().health()
        h["gen_close103_layers"] = ["eco-service69", "security74",
                                   "pricing105"]
        h["eco69_wired"] = True
        h["eco70_wired"] = False
        h["security74_wired"] = True
        h["pricing105_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout103_inventory"
                     or action in SEC74_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO69_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING105_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout103_inventory"
                      or action in SEC74_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO69_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING105_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK103
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout103_inventory":
                    return self._inventory103()
                return self._security74(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco69(action, p, who["actor"])
            return self._pricing105(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory103(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close103_layers": h["gen_close103_layers"],
                "eco69_wired": True,
                "eco70_wired": False,
                "security74_wired": True,
                "pricing105_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS103) + list(GAPS102),
                "verdict": "待补",
                "note": "收口一零三清 eco69/security74/pricing105 入总线缺口; "
                        "eco70 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing105(self, a, p, actor):
        r = self.survival_oversight_review105
        if a == "p105_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p105_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p105_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p105_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p105_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p105_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p105_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p105_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p105_oversight_review_pack":
            return r.oversight_review_pack105(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p105_daily_pack":
            return r.daily_pack105(p["today"], p["month"])
        if a == "p105_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p105_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p105_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing105 action {a}")

    def _security74(self, a, p, actor):
        s = self.security74
        if a == "sec74_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec74_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec74_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec74_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec74_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec74_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec74_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security74 action {a}")

    def _eco69(self, a, p, actor):
        e = self.eco69
        if a == "eco69_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco69_unsupervised_scan_reviews":
            return {"unreviewed":
                    e.unsupervised_scan_reviews()}
        if a == "eco69_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco69_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco69_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco69_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco69_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco69_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco69_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco69_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco69_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco69_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service69 action {a}")
