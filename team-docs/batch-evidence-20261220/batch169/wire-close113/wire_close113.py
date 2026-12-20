"""接线收口一一三 (batch169 逐线补位线): eco78/security84/pricing115 入总线。

承 batch168 收口一一二(eco77/security83/pricing114 入总线,
eco78/security84/pricing115 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch140 eco-service78 七十八层挂 eco_service 器官
  (base=收口一一二同一 eco77, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch144 security84 八十四层挂 security 器官
  (sealed83=收口一一二同一 security83, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=71 实测。
- batch169 pricing115 一一五代挂 pricing 器官
  (oversight=收口一一二同一 pricing114, ops 一本账): 完成监督
  复核(late 不洗白)、争议监督复核(不转 confirmed)、升级
  监督复核、SLA/延期/年度监督复核、监督复核包, 空登记面
  判待补、金额建议明标。
eco-service79/security85/pricing116 已落盘,
eco79_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一一二; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch168/wire-close112", "batch140/eco-service78",
          "batch144/security84", "batch169/pricing115",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close112 import WireClose112, GAPS112     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing115 import SurvivalOversightReview115   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco78 = _cls("eco_service78", "EcoServiceClosure")
Security84 = _cls("security84", "SecuritySealed")
_R = "_review" * 71
ECO78_ACTIONS = (
    "eco78_review_scan_supervision",
    "eco78_unreviewed_scan_supervisions",
    "eco78_supervise_dispute_review",
    "eco78_supervise_escalation_review",
    "eco78_supervise_extension_review",
    "eco78_review_amount_supervision",
    "eco78_review_handover_supervision",
    "eco78_capacity_budget", "eco78_closure_pack",
    "eco78_checkpoint", "eco78_audit_drain", "eco78_verify")
SEC84_ACTIONS = (
    "sec84_review_reverify_sealed_re" + _R,
    "sec84_review_disposition_sealed_re" + _R,
    "sec84_review_escalation_sealed_re" + _R,
    "sec84_review_handover_sealed_re" + _R,
    "sec84_sealed_re" + _R + "_report",
    "sec84_checkpoint", "sec84_audit_drain")
PRICING115_ACTIONS = (
    "p115_review_completion_oversight",
    "p115_completion_review_status",
    "p115_review_dispute_oversight",
    "p115_oversee_escalation_review",
    "p115_escalation_oversight_status",
    "p115_review_sla_oversight",
    "p115_review_extension_oversight",
    "p115_review_annual_oversight",
    "p115_review_oversight_pack", "p115_daily_pack",
    "p115_checkpoint", "p115_audit_drain", "p115_verify")
USER_OK113 = {("security", "closeout113_inventory"),
              ("security", "sec84_sealed_re" + _R + "_report"),
              ("eco_service", "eco78_unreviewed_scan_supervisions"),
              ("eco_service", "eco78_capacity_budget"),
              ("eco_service", "eco78_closure_pack"),
              ("pricing", "p115_completion_review_status"),
              ("pricing", "p115_escalation_oversight_status"),
              ("pricing", "p115_review_oversight_pack"),
              ("pricing", "p115_daily_pack")}
GAPS113 = ("eco-service79/security85/pricing116 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一一二)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose113(WireClose112):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco78 = Eco78(base=self.eco77)
        self.security84 = Security84(sealed83=self.security83)
        self.survival_oversight_review115 = \
            SurvivalOversightReview115(
                oversight=self.survival_review_oversight114)

    def health(self):
        h = super().health()
        h["gen_close113_layers"] = ["eco78", "security84",
                                    "pricing115"]
        h["eco78_wired"] = True
        h["eco79_wired"] = False
        h["security84_wired"] = True
        h["pricing115_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout113_inventory"
                     or action in SEC84_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO78_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING115_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout113_inventory"
                      or action in SEC84_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO78_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING115_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK113
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout113_inventory":
                    return self._inventory113()
                return self._security84(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco78(action, p, who["actor"])
            return self._pricing115(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory113(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close113_layers": h["gen_close113_layers"],
                "eco78_wired": True,
                "eco79_wired": False,
                "security84_wired": True,
                "pricing115_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS113) + list(GAPS112),
                "verdict": "待补",
                "note": "收口一一三清 eco78/security84/pricing115 "
                        "入总线缺口; eco79 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco78(self, a, p, actor):
        e = self.eco78
        if a == "eco78_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco78_unreviewed_scan_supervisions":
            return {"unsupervised":
                    e.unreviewed_scan_supervisions()}
        if a == "eco78_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco78_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco78_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco78_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco78_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco78_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco78_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco78_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco78_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco78_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service78 action {a}")

    def _pricing115(self, a, p, actor):
        r = self.survival_oversight_review115
        if a == "p115_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p115_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p115_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p115_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p115_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p115_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p115_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p115_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p115_review_oversight_pack":
            return r.oversight_review_pack115(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p115_daily_pack":
            return r.daily_pack115(p["today"], p["month"])
        if a == "p115_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p115_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p115_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing115 action {a}")

    def _security84(self, a, p, actor):
        s = self.security84
        if a == "sec84_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec84_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec84_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec84_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec84_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec84_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec84_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security84 action {a}")
