"""接线收口九十一 (batch147 逐线补位线): eco55/security62/pricing93 入总线。

承 batch146 收口九十(eco54/pricing92 入总线;
security62/eco55 当时未落盘诚实未接), 清此后已落盘未入总线
真器官缺口, import 真器官不重写:
- batch117 eco-service55 五十五层挂 eco_service 器官
  (base=收口九十同一 eco54, 全代同账; 施工中落盘齐、
  自身测试 12/12 后本轮补接): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch122 security62 六十二层挂 security 器官
  (sealed61=收口八十九同一 security61, 全代同账;
  施工中落盘齐、自身测试 12/12 后本轮补接): 再验证/逾期
  处置/升级/交接封存再复核链、封存包无记录判待补。
- batch147 pricing93 九十三代挂 pricing 器官
  (oversight=收口九十同一 pricing92, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service56/security63 施工时未落盘(无目录),
eco56_wired/security63_wired=False 诚实登记不冒充,
待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch146/wire-close90", "batch117/eco-service55",
          "batch122/security62", "batch147/pricing93",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close90 import WireClose90, GAPS90        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing93 import SurvivalOversightReview93     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco55 = _cls("eco_service55", "EcoServiceClosure")
Security62 = _cls("security62", "SecuritySealed")
_R = "_review" * 49
SEC62_ACTIONS = (
    "sec62_review_reverify_sealed_re" + _R,
    "sec62_review_disposition_sealed_re" + _R,
    "sec62_review_escalation_sealed_re" + _R,
    "sec62_review_handover_sealed_re" + _R,
    "sec62_sealed_re" + _R + "_report",
    "sec62_checkpoint", "sec62_audit_drain")
ECO55_ACTIONS = (
    "eco55_supervise_scan_review",
    "eco55_unsupervised_scan_reviews",
    "eco55_review_dispute_supervision",
    "eco55_review_escalation_supervision",
    "eco55_review_extension_supervision",
    "eco55_supervise_amount_review",
    "eco55_supervise_handover_review",
    "eco55_capacity_budget", "eco55_closure_pack",
    "eco55_checkpoint", "eco55_audit_drain", "eco55_verify")
PRICING93_ACTIONS = (
    "p93_review_completion_oversight",
    "p93_completion_review_status",
    "p93_review_dispute_oversight",
    "p93_oversee_escalation_review",
    "p93_escalation_oversight_status",
    "p93_review_sla_oversight",
    "p93_review_extension_oversight",
    "p93_review_annual_oversight",
    "p93_oversight_review_pack", "p93_daily_pack",
    "p93_checkpoint", "p93_audit_drain", "p93_verify")
USER_OK91 = {("security", "closeout91_inventory"),
             ("security", "sec62_sealed_re" + _R + "_report"),
             ("eco_service", "eco55_unsupervised_scan_reviews"),
             ("eco_service", "eco55_capacity_budget"),
             ("eco_service", "eco55_closure_pack"),
             ("pricing", "p93_completion_review_status"),
             ("pricing", "p93_escalation_oversight_status"),
             ("pricing", "p93_oversight_review_pack"),
             ("pricing", "p93_daily_pack")}
GAPS91 = ("eco-service56/security63 未落盘未接, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至九十)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose91(WireClose90):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco55 = Eco55(base=self.eco54)
        self.security62 = Security62(sealed61=self.security61)
        self.survival_oversight_review93 = \
            SurvivalOversightReview93(
                oversight=self.survival_review_oversight92)

    def health(self):
        h = super().health()
        h["gen_close91_layers"] = ["eco-service55", "security62",
                                   "pricing93"]
        h["eco55_wired"] = True
        h["security62_wired"] = True
        h["pricing93_wired"] = True
        h["eco56_wired"] = False
        h["security63_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout91_inventory"
                     or action in SEC62_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO55_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING93_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout91_inventory"
                      or action in SEC62_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO55_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING93_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK91
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout91_inventory":
                    return self._inventory91()
                return self._security62(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco55(action, p, who["actor"])
            return self._pricing93(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory91(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close91_layers": h["gen_close91_layers"],
                "eco55_wired": True,
                "security62_wired": True,
                "pricing93_wired": True,
                "eco56_wired": False,
                "security63_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS91) + list(GAPS90),
                "verdict": "待补",
                "note": "收口九十一清 eco55/security62/pricing93 "
                        "入总线缺口; eco56/security63 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _security62(self, a, p, actor):
        s = self.security62
        if a == "sec62_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec62_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec62_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec62_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec62_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec62_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec62_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security62 action {a}")

    def _eco55(self, a, p, actor):
        e = self.eco55
        if a == "eco55_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco55_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco55_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco55_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco55_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco55_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco55_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco55_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco55_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco55_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco55_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco55_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service55 action {a}")

    def _pricing93(self, a, p, actor):
        r = self.survival_oversight_review93
        if a == "p93_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p93_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p93_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p93_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p93_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p93_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p93_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p93_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p93_oversight_review_pack":
            return r.oversight_review_pack93(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p93_daily_pack":
            return r.daily_pack93(p["today"], p["month"])
        if a == "p93_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p93_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p93_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing93 action {a}")
