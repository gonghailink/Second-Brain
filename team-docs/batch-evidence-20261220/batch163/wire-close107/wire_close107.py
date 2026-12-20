"""接线收口一零七 (batch163 逐线补位线): eco72/security78/pricing109 入总线。

承 batch162 收口一零六(eco71/security77/pricing108 入总线, eco72
当时已落盘诚实未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch134 eco-service72 七十二层挂 eco_service 器官
  (base=收口一零六同一 eco71, 全代同账; 自身测试 12/12
  本席实跑): 扫描监督复核(late 不洗白)、争议/升级/延期
  复核监督(不转已核验 amount=None was_overdue 留痕)、
  金额/交接监督复核(不开通不接支付不自动排班/认领)、
  收口包。
- batch138 security78 七十八层挂 security 器官
  (sealed77=收口一零六同一 security77, 全代同账, guard 同一
  账本; 自身测试 12/12 本席实跑): 再验证/逾期处置/升级/
  交接封存再复核链、封存包无记录判待补, 封存链方法名
  代际计数 _R=65 实测。
- batch163 pricing109 一零九代挂 pricing 器官
  (oversight=收口一零六同一 pricing108, ops 一本账; 自身
  测试 12/12 本席实跑): 完成监督复核(late 不洗白)、争议
  监督复核(不转 confirmed)、升级复核监督、SLA/延期/年度
  监督复核、监督复核包, 空登记面判待补、金额建议明标。
eco-service73/security79/pricing110 已落盘,
eco73_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一零六; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch162/wire-close106", "batch134/eco-service72",
          "batch138/security78", "batch163/pricing109",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close106 import WireClose106, GAPS106     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing109 import SurvivalOversightReview109   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco72 = _cls("eco_service72", "EcoServiceClosure")
Security78 = _cls("security78", "SecuritySealed")
_R = "_review" * 65
ECO72_ACTIONS = (
    "eco72_review_scan_supervision",
    "eco72_unreviewed_scan_supervisions",
    "eco72_supervise_dispute_review",
    "eco72_supervise_escalation_review",
    "eco72_supervise_extension_review",
    "eco72_review_amount_supervision",
    "eco72_review_handover_supervision",
    "eco72_capacity_budget", "eco72_closure_pack",
    "eco72_checkpoint", "eco72_audit_drain", "eco72_verify")
SEC78_ACTIONS = (
    "sec78_review_reverify_sealed_re" + _R,
    "sec78_review_disposition_sealed_re" + _R,
    "sec78_review_escalation_sealed_re" + _R,
    "sec78_review_handover_sealed_re" + _R,
    "sec78_sealed_re" + _R + "_report",
    "sec78_checkpoint", "sec78_audit_drain")
PRICING109_ACTIONS = (
    "p109_review_completion_oversight",
    "p109_completion_review_status",
    "p109_review_dispute_oversight",
    "p109_oversee_escalation_review",
    "p109_escalation_oversight_status",
    "p109_review_sla_oversight",
    "p109_review_extension_oversight",
    "p109_review_annual_oversight",
    "p109_oversight_review_pack", "p109_daily_pack",
    "p109_checkpoint", "p109_audit_drain", "p109_verify")
USER_OK107 = {("security", "closeout107_inventory"),
              ("security", "sec78_sealed_re" + _R + "_report"),
              ("eco_service", "eco72_unreviewed_scan_supervisions"),
              ("eco_service", "eco72_capacity_budget"),
              ("eco_service", "eco72_closure_pack"),
              ("pricing", "p109_completion_review_status"),
              ("pricing", "p109_escalation_oversight_status"),
              ("pricing", "p109_oversight_review_pack"),
              ("pricing", "p109_daily_pack")}
GAPS107 = ("eco-service73/security79/pricing110 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一零六)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose107(WireClose106):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco72 = Eco72(base=self.eco71)
        self.security78 = Security78(sealed77=self.security77)
        self.survival_oversight_review109 = \
            SurvivalOversightReview109(
                oversight=self.survival_review_oversight108)

    def health(self):
        h = super().health()
        h["gen_close107_layers"] = ["eco72", "security78",
                                    "pricing109"]
        h["eco72_wired"] = True
        h["eco73_wired"] = False
        h["security78_wired"] = True
        h["pricing109_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout107_inventory"
                     or action in SEC78_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO72_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING109_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout107_inventory"
                      or action in SEC78_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO72_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING109_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK107
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout107_inventory":
                    return self._inventory107()
                return self._security78(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco72(action, p, who["actor"])
            return self._pricing109(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory107(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close107_layers": h["gen_close107_layers"],
                "eco72_wired": True,
                "eco73_wired": False,
                "security78_wired": True,
                "pricing109_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS107) + list(GAPS106),
                "verdict": "待补",
                "note": "收口一零七清 eco72/security78/pricing109 "
                        "入总线缺口; eco73 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco72(self, a, p, actor):
        e = self.eco72
        if a == "eco72_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco72_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco72_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco72_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco72_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco72_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco72_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco72_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco72_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco72_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco72_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco72_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service72 action {a}")

    def _pricing109(self, a, p, actor):
        r = self.survival_oversight_review109
        if a == "p109_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p109_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p109_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p109_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p109_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p109_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p109_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p109_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p109_oversight_review_pack":
            return r.oversight_review_pack109(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p109_daily_pack":
            return r.daily_pack109(p["today"], p["month"])
        if a == "p109_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p109_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p109_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing109 action {a}")

    def _security78(self, a, p, actor):
        s = self.security78
        if a == "sec78_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec78_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec78_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec78_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec78_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec78_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec78_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security78 action {a}")
