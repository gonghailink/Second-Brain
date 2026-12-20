"""接线收口一一二 (batch168 逐线补位线): eco77/security83/pricing114 入总线。

承 batch167 收口一一一(eco76/security82/pricing113 入总线,
eco77/security83/pricing114 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch139 eco-service77 七十七层挂 eco_service 器官
  (base=收口一一一同一 eco76, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch143 security83 八十三层挂 security 器官
  (sealed82=收口一一一同一 security82, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=70 实测。
- batch168 pricing114 一一四代挂 pricing 器官
  (review=收口一一一同一 pricing113, ops 一本账): 完成复核
  监督(late 不洗白)、争议复核监督(不转 confirmed)、升级
  监督复核、SLA/延期/年度复核监督、复核监督包, 空登记面
  判待补、金额建议明标。
eco-service78/security84/pricing115 已落盘,
eco78_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一一一; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch167/wire-close111", "batch139/eco-service77",
          "batch143/security83", "batch168/pricing114",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close111 import WireClose111, GAPS111     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing114 import SurvivalReviewOversight114   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco77 = _cls("eco_service77", "EcoServiceClosure")
Security83 = _cls("security83", "SecuritySealed")
_R = "_review" * 70
ECO77_ACTIONS = (
    "eco77_supervise_scan_review",
    "eco77_unsupervised_scan_reviews",
    "eco77_review_dispute_supervision",
    "eco77_review_escalation_supervision",
    "eco77_review_extension_supervision",
    "eco77_supervise_amount_review",
    "eco77_supervise_handover_review",
    "eco77_capacity_budget", "eco77_closure_pack",
    "eco77_checkpoint", "eco77_audit_drain", "eco77_verify")
SEC83_ACTIONS = (
    "sec83_review_reverify_sealed_re" + _R,
    "sec83_review_disposition_sealed_re" + _R,
    "sec83_review_escalation_sealed_re" + _R,
    "sec83_review_handover_sealed_re" + _R,
    "sec83_sealed_re" + _R + "_report",
    "sec83_checkpoint", "sec83_audit_drain")
PRICING114_ACTIONS = (
    "p114_oversee_completion_review",
    "p114_completion_oversight_status",
    "p114_oversee_dispute_review",
    "p114_review_escalation_oversight",
    "p114_escalation_review_status",
    "p114_oversee_sla_review",
    "p114_oversee_extension_review",
    "p114_oversee_annual_review",
    "p114_review_oversight_pack", "p114_daily_pack",
    "p114_checkpoint", "p114_audit_drain", "p114_verify")
USER_OK112 = {("security", "closeout112_inventory"),
              ("security", "sec83_sealed_re" + _R + "_report"),
              ("eco_service", "eco77_unsupervised_scan_reviews"),
              ("eco_service", "eco77_capacity_budget"),
              ("eco_service", "eco77_closure_pack"),
              ("pricing", "p114_completion_oversight_status"),
              ("pricing", "p114_escalation_review_status"),
              ("pricing", "p114_review_oversight_pack"),
              ("pricing", "p114_daily_pack")}
GAPS112 = ("eco-service78/security84/pricing115 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一一一)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose112(WireClose111):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco77 = Eco77(base=self.eco76)
        self.security83 = Security83(sealed82=self.security82)
        self.survival_review_oversight114 = \
            SurvivalReviewOversight114(
                review=self.survival_oversight_review113)

    def health(self):
        h = super().health()
        h["gen_close112_layers"] = ["eco77", "security83",
                                    "pricing114"]
        h["eco77_wired"] = True
        h["eco78_wired"] = False
        h["security83_wired"] = True
        h["pricing114_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout112_inventory"
                     or action in SEC83_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO77_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING114_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout112_inventory"
                      or action in SEC83_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO77_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING114_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK112
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout112_inventory":
                    return self._inventory112()
                return self._security83(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco77(action, p, who["actor"])
            return self._pricing114(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory112(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close112_layers": h["gen_close112_layers"],
                "eco77_wired": True,
                "eco78_wired": False,
                "security83_wired": True,
                "pricing114_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS112) + list(GAPS111),
                "verdict": "待补",
                "note": "收口一一二清 eco77/security83/pricing114 "
                        "入总线缺口; eco78 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco77(self, a, p, actor):
        e = self.eco77
        if a == "eco77_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco77_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco77_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco77_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco77_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco77_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco77_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco77_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco77_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco77_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco77_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco77_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service77 action {a}")

    def _pricing114(self, a, p, actor):
        r = self.survival_review_oversight114
        if a == "p114_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p114_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p114_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p114_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p114_escalation_review_status":
            return r.escalation_review_status()
        if a == "p114_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p114_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p114_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p114_review_oversight_pack":
            return r.review_oversight_pack114(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p114_daily_pack":
            return r.daily_pack114(p["today"], p["month"])
        if a == "p114_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p114_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p114_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing114 action {a}")

    def _security83(self, a, p, actor):
        s = self.security83
        if a == "sec83_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec83_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec83_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec83_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec83_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec83_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec83_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security83 action {a}")
