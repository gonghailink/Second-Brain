"""接线收口一一八 (batch174 逐线补位线): eco83/security89/pricing120 入总线。

承 batch173 收口一一七(eco82/security88/pricing119 入总线,
eco83/security89/pricing120 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch145 eco-service83 八十三层挂 eco_service 器官
  (base=收口一一七同一 eco82, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch149 security89 八十九层挂 security 器官
  (sealed88=收口一一七同一 security88, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=76 实测。
- batch174 pricing120 一二零代挂 pricing 器官
  (review=收口一一七同一 pricing119, ops 一本账): 完成复核
  监督(late 不洗白)、争议复核监督(不转 confirmed)、升级
  监督复核、SLA/延期/年度复核监督、复核监督包, 空登记面
  判待补、金额建议明标。
eco-service84/security90/pricing121 已落盘,
eco84_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一一七; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch173/wire-close117", "batch145/eco-service83",
          "batch149/security89", "batch174/pricing120",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close117 import WireClose117, GAPS117     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing120 import SurvivalReviewOversight120   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco83 = _cls("eco_service83", "EcoServiceClosure")
Security89 = _cls("security89", "SecuritySealed")
_R = "_review" * 76
ECO83_ACTIONS = (
    "eco83_supervise_scan_review",
    "eco83_unsupervised_scan_reviews",
    "eco83_review_dispute_supervision",
    "eco83_review_escalation_supervision",
    "eco83_review_extension_supervision",
    "eco83_supervise_amount_review",
    "eco83_supervise_handover_review",
    "eco83_capacity_budget", "eco83_closure_pack",
    "eco83_checkpoint", "eco83_audit_drain", "eco83_verify")
SEC89_ACTIONS = (
    "sec89_review_reverify_sealed_re" + _R,
    "sec89_review_disposition_sealed_re" + _R,
    "sec89_review_escalation_sealed_re" + _R,
    "sec89_review_handover_sealed_re" + _R,
    "sec89_sealed_re" + _R + "_report",
    "sec89_checkpoint", "sec89_audit_drain")
PRICING120_ACTIONS = (
    "p120_oversee_completion_review",
    "p120_completion_oversight_status",
    "p120_oversee_dispute_review",
    "p120_review_escalation_oversight",
    "p120_escalation_review_status",
    "p120_oversee_sla_review",
    "p120_oversee_extension_review",
    "p120_oversee_annual_review",
    "p120_review_oversight_pack", "p120_daily_pack",
    "p120_checkpoint", "p120_audit_drain", "p120_verify")
USER_OK118 = {("security", "closeout118_inventory"),
              ("security", "sec89_sealed_re" + _R + "_report"),
              ("eco_service", "eco83_unsupervised_scan_reviews"),
              ("eco_service", "eco83_capacity_budget"),
              ("eco_service", "eco83_closure_pack"),
              ("pricing", "p120_completion_oversight_status"),
              ("pricing", "p120_escalation_review_status"),
              ("pricing", "p120_review_oversight_pack"),
              ("pricing", "p120_daily_pack")}
GAPS118 = ("eco-service84/security90/pricing121 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一一七)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose118(WireClose117):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco83 = Eco83(base=self.eco82)
        self.security89 = Security89(sealed88=self.security88)
        self.survival_review_oversight120 = \
            SurvivalReviewOversight120(
                review=self.survival_oversight_review119)

    def health(self):
        h = super().health()
        h["gen_close118_layers"] = ["eco83", "security89",
                                    "pricing120"]
        h["eco83_wired"] = True
        h["eco84_wired"] = False
        h["security89_wired"] = True
        h["pricing120_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout118_inventory"
                     or action in SEC89_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO83_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING120_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout118_inventory"
                      or action in SEC89_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO83_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING120_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK118
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout118_inventory":
                    return self._inventory118()
                return self._security89(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco83(action, p, who["actor"])
            return self._pricing120(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory118(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close118_layers": h["gen_close118_layers"],
                "eco83_wired": True,
                "eco84_wired": False,
                "security89_wired": True,
                "pricing120_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS118) + list(GAPS117),
                "verdict": "待补",
                "note": "收口一一八清 eco83/security89/pricing120 "
                        "入总线缺口; eco84 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco83(self, a, p, actor):
        e = self.eco83
        if a == "eco83_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco83_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco83_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco83_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco83_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco83_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco83_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco83_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco83_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco83_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco83_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco83_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service83 action {a}")

    def _pricing120(self, a, p, actor):
        r = self.survival_review_oversight120
        if a == "p120_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p120_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p120_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p120_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p120_escalation_review_status":
            return r.escalation_review_status()
        if a == "p120_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p120_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p120_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p120_review_oversight_pack":
            return r.review_oversight_pack120(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p120_daily_pack":
            return r.daily_pack120(p["today"], p["month"])
        if a == "p120_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p120_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p120_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing120 action {a}")

    def _security89(self, a, p, actor):
        s = self.security89
        if a == "sec89_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec89_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec89_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec89_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec89_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec89_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec89_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security89 action {a}")
