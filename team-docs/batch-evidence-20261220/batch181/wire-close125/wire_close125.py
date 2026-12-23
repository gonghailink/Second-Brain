"""接线收口一二五 (batch181 逐线补位线): eco90/security96/pricing127 入总线。

承 batch180 收口一二四(eco89/security95/pricing126 入总线,
eco90/security96/pricing127 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch152 eco-service90 九十层挂 eco_service 器官
  (base=收口一二四同一 eco89, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch156 security96 九十六层挂 security 器官
  (sealed95=收口一二四同一 security95, 全代同账, guard
  同一账本): 再验证/逾期处置/升级/交接封存再复核链、
  封存包无记录判待补, 封存链方法名代际计数 _R=83 实测。
- batch181 pricing127 一二七代挂 pricing 器官
  (oversight=收口一二四同一 pricing126, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
历代 eco 错位核查承收口一二三结论: 唯一错位收口一二一
Eco86<-eco_service84, 一二二已纠偏; 本代 eco88/89/90
模块名断言入测试, 防同病再发。
eco-service91/security97/pricing128 已落盘(其后各代
亦续落盘), eco91_wired=False 诚实登记不冒充, 待下轮
收口逐代补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一二四; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch180/wire-close124", "batch152/eco-service90",
          "batch156/security96", "batch181/pricing127",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close124 import WireClose124, GAPS124     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing127 import SurvivalOversightReview127   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco90 = _cls("eco_service90", "EcoServiceClosure")
Security96 = _cls("security96", "SecuritySealed")
_R = "_review" * 83
ECO90_ACTIONS = (
    "eco90_review_scan_supervision",
    "eco90_unreviewed_scan_supervisions",
    "eco90_supervise_dispute_review",
    "eco90_supervise_escalation_review",
    "eco90_supervise_extension_review",
    "eco90_review_amount_supervision",
    "eco90_review_handover_supervision",
    "eco90_capacity_budget", "eco90_closure_pack",
    "eco90_checkpoint", "eco90_audit_drain", "eco90_verify")
SEC96_ACTIONS = (
    "sec96_review_reverify_sealed_re" + _R,
    "sec96_review_disposition_sealed_re" + _R,
    "sec96_review_escalation_sealed_re" + _R,
    "sec96_review_handover_sealed_re" + _R,
    "sec96_sealed_re" + _R + "_report",
    "sec96_checkpoint", "sec96_audit_drain")
PRICING127_ACTIONS = (
    "p127_review_completion_oversight",
    "p127_completion_review_status",
    "p127_review_dispute_oversight",
    "p127_oversee_escalation_review",
    "p127_escalation_oversight_status",
    "p127_review_sla_oversight",
    "p127_review_extension_oversight",
    "p127_review_annual_oversight",
    "p127_oversight_review_pack", "p127_daily_pack",
    "p127_checkpoint", "p127_audit_drain", "p127_verify")
USER_OK125 = {("security", "closeout125_inventory"),
              ("security", "sec96_sealed_re" + _R + "_report"),
              ("eco_service", "eco90_unreviewed_scan_supervisions"),
              ("eco_service", "eco90_capacity_budget"),
              ("eco_service", "eco90_closure_pack"),
              ("pricing", "p127_completion_review_status"),
              ("pricing", "p127_escalation_oversight_status"),
              ("pricing", "p127_oversight_review_pack"),
              ("pricing", "p127_daily_pack")}
ECO_MODULE_AUDIT = (
    "历代 eco 模块名核查: wire_close 全 122 件唯一错位"
    "收口一二一 Eco86<-eco_service84, 一二二已纠偏; "
    "eco 器官 90 件前代导入仅 eco17 双导入 15+16 非错位")
GAPS125 = ("eco-service91/security97/pricing128 已落盘"
           "(其后各代续落盘), 待下轮收口逐代补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一二四)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose125(WireClose124):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco90 = Eco90(base=self.eco89)
        self.security96 = Security96(sealed95=self.security95)
        self.survival_oversight_review127 = \
            SurvivalOversightReview127(
                oversight=self.survival_review_oversight126)

    def health(self):
        h = super().health()
        h["gen_close125_layers"] = ["eco90", "security96",
                                    "pricing127"]
        h["eco90_wired"] = True
        h["eco91_wired"] = False
        h["security96_wired"] = True
        h["pricing127_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout125_inventory"
                     or action in SEC96_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO90_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING127_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout125_inventory"
                      or action in SEC96_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO90_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING127_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK125
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout125_inventory":
                    return self._inventory125()
                return self._security96(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco90(action, p, who["actor"])
            return self._pricing127(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory125(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close125_layers": h["gen_close125_layers"],
                "eco90_wired": True,
                "eco91_wired": False,
                "security96_wired": True,
                "pricing127_wired": True,
                "eco_module_audit": ECO_MODULE_AUDIT,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS125) + list(GAPS124),
                "verdict": "待补",
                "note": "收口一二五清 eco90/security96/pricing127 "
                        "入总线缺口; eco91 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco90(self, a, p, actor):
        e = self.eco90
        if a == "eco90_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco90_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco90_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco90_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco90_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco90_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco90_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco90_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco90_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco90_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco90_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco90_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service90 action {a}")

    def _pricing127(self, a, p, actor):
        r = self.survival_oversight_review127
        if a == "p127_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p127_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p127_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p127_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p127_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p127_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p127_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p127_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p127_oversight_review_pack":
            return r.oversight_review_pack127(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p127_daily_pack":
            return r.daily_pack127(p["today"], p["month"])
        if a == "p127_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p127_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p127_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing127 action {a}")

    def _security96(self, a, p, actor):
        s = self.security96
        if a == "sec96_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec96_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec96_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec96_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec96_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec96_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec96_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security96 action {a}")
