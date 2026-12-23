"""接线收口一零二 (batch158 逐线补位线): eco67/68/security73/pricing104 入总线。

承 batch157 收口一零一(eco66/security72/pricing103 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch129 eco-service67 六十七层挂 eco_service 器官
  (base=收口一零一同一 eco66, 全代同账; 施工中落盘齐、自身测试
  12/12 本席实跑后本轮补接): 扫描复核监督、争议/升级/延期监督复核、
  金额/交接复核监督、收口包。
- batch133 security73 七十三层挂 security 器官
  (sealed72=收口一零一同一 security72, 全代同账): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch158 pricing104 一零四代挂 pricing 器官
  (review=收口一零一同一 pricing103, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch130 eco-service68 六十八层再挂 eco_service 器官
  (base=本轮同一 eco67, 全代同账; 施工中落盘齐、自身测试
  12/12 本席实跑后本轮一并补接): 扫描监督复核、争议/升级/延期
  复核监督、金额/交接监督复核、收口包。
eco-service69 施工时未落盘(终查无目录), eco69_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一零一; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch157/wire-close101", "batch129/eco-service67", "batch130/eco-service68",
          "batch133/security73",
          "batch158/pricing104", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close101 import WireClose101, GAPS101     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing104 import SurvivalReviewOversight104   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco67 = _cls("eco_service67", "EcoServiceClosure")
Eco68 = _cls("eco_service68", "EcoServiceClosure")
Security73 = _cls("security73", "SecuritySealed")
_R = "_review" * 60
SEC73_ACTIONS = (
    "sec73_review_reverify_sealed_re" + _R,
    "sec73_review_disposition_sealed_re" + _R,
    "sec73_review_escalation_sealed_re" + _R,
    "sec73_review_handover_sealed_re" + _R,
    "sec73_sealed_re" + _R + "_report",
    "sec73_checkpoint", "sec73_audit_drain")
ECO67_ACTIONS = (
    "eco67_supervise_scan_review",
    "eco67_unsupervised_scan_reviews",
    "eco67_review_dispute_supervision",
    "eco67_review_escalation_supervision",
    "eco67_review_extension_supervision",
    "eco67_supervise_amount_review",
    "eco67_supervise_handover_review",
    "eco67_capacity_budget", "eco67_closure_pack",
    "eco67_checkpoint", "eco67_audit_drain", "eco67_verify")
ECO68_ACTIONS = (
    "eco68_review_scan_supervision",
    "eco68_unreviewed_scan_supervisions",
    "eco68_supervise_dispute_review",
    "eco68_supervise_escalation_review",
    "eco68_supervise_extension_review",
    "eco68_review_amount_supervision",
    "eco68_review_handover_supervision",
    "eco68_capacity_budget", "eco68_closure_pack",
    "eco68_checkpoint", "eco68_audit_drain", "eco68_verify")
PRICING104_ACTIONS = (
    "p104_oversee_completion_review",
    "p104_completion_oversight_status",
    "p104_oversee_dispute_review",
    "p104_review_escalation_oversight",
    "p104_escalation_review_status",
    "p104_oversee_sla_review",
    "p104_oversee_extension_review",
    "p104_oversee_annual_review",
    "p104_review_oversight_pack", "p104_daily_pack",
    "p104_checkpoint", "p104_audit_drain", "p104_verify")
USER_OK102 = {("security", "closeout102_inventory"),
              ("security", "sec73_sealed_re" + _R + "_report"),
              ("pricing", "p104_completion_oversight_status"),
              ("pricing", "p104_escalation_review_status"),
              ("pricing", "p104_review_oversight_pack"),
              ("eco_service", "eco67_unsupervised_scan_reviews"),
              ("eco_service", "eco67_capacity_budget"),
              ("eco_service", "eco67_closure_pack"),
              ("eco_service", "eco68_unreviewed_scan_supervisions"),
              ("eco_service", "eco68_capacity_budget"),
              ("eco_service", "eco68_closure_pack"),
              ("pricing", "p104_daily_pack")}
GAPS102 = ("eco-service69 未落盘未接, "
           "待交付下轮收口",
           "政策真值未登记齐 enforce 默认关(承收口二至一零一)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose102(WireClose101):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco67 = Eco67(base=self.eco66)
        self.eco68 = Eco68(base=self.eco67)
        self.security73 = Security73(sealed72=self.security72)
        self.survival_review_oversight104 = \
            SurvivalReviewOversight104(
                review=self.survival_oversight_review103)

    def health(self):
        h = super().health()
        h["gen_close102_layers"] = ["eco-service67", "eco-service68",
                                   "security73",
                                   "pricing104"]
        h["eco67_wired"] = True
        h["eco68_wired"] = True
        h["eco69_wired"] = False
        h["security73_wired"] = True
        h["pricing104_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout102_inventory"
                     or action in SEC73_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO67_ACTIONS + ECO68_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING104_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout102_inventory"
                      or action in SEC73_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO67_ACTIONS + ECO68_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING104_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK102
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout102_inventory":
                    return self._inventory102()
                return self._security73(action, p, who["actor"])
            if organ == "eco_service":
                if action in ECO68_ACTIONS:
                    return self._eco68(action, p, who["actor"])
                return self._eco67(action, p, who["actor"])
            return self._pricing104(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory102(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close102_layers": h["gen_close102_layers"],
                "eco67_wired": True,
                "eco68_wired": True,
                "eco69_wired": False,
                "security73_wired": True,
                "pricing104_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS102) + list(GAPS101),
                "verdict": "待补",
                "note": "收口一零二清 eco67/68/security73/pricing104 入总线缺口; "
                        "eco69 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing104(self, a, p, actor):
        r = self.survival_review_oversight104
        if a == "p104_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p104_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p104_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p104_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p104_escalation_review_status":
            return r.escalation_review_status()
        if a == "p104_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p104_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p104_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p104_review_oversight_pack":
            return r.review_oversight_pack104(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p104_daily_pack":
            return r.daily_pack104(p["today"], p["month"])
        if a == "p104_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p104_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p104_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing104 action {a}")

    def _security73(self, a, p, actor):
        s = self.security73
        if a == "sec73_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec73_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec73_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec73_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec73_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec73_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec73_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security73 action {a}")

    def _eco67(self, a, p, actor):
        e = self.eco67
        if a == "eco67_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco67_unsupervised_scan_reviews":
            return {"unreviewed":
                    e.unsupervised_scan_reviews()}
        if a == "eco67_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco67_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco67_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco67_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco67_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco67_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco67_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco67_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco67_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco67_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service67 action {a}")


    def _eco68(self, a, p, actor):
        e = self.eco68
        if a == "eco68_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco68_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco68_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco68_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco68_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco68_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco68_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco68_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco68_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco68_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco68_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco68_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service68 action {a}")
