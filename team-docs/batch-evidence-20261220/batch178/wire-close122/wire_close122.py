"""接线收口一二二 (batch178 逐线补位线): eco87/security93/pricing124 入总线。

承 batch177 收口一二一(eco86/security92/pricing123 入总线,
eco87/security93/pricing124 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch149 eco-service87 八十七层挂 eco_service 器官:
  扫描复核监督(late 不洗白)、争议/升级/延期监督复核
  (不转已核验 amount=None was_overdue 留痕)、金额/交接
  复核监督(不开通不接支付不自动排班/认领)、收口包。
  实查纠偏: 收口一二一的 eco86 对象模块实为 eco_service84
  (同奇偶方法名掩盖), 真 eco87 挂其上收口包断链; 本代
  先以真 eco_service86(base=同一 eco85)重建 eco86 再挂
  eco87, 全代同账, eco86 动作面不变。
- batch153 security93 九十三层挂 security 器官
  (sealed92=收口一二一同一 security92, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=80 实测。
- batch178 pricing124 一二四代挂 pricing 器官
  (review=收口一二一同一 pricing123, ops 一本账): 完成复核
  监督(late 不洗白)、争议复核监督(不转 confirmed)、升级
  监督复核、SLA/延期/年度复核监督、复核监督包, 空登记面
  判待补、金额建议明标。
eco-service88/security94/pricing125 已落盘,
eco88_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一二一; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch177/wire-close121", "batch148/eco-service86",
          "batch149/eco-service87", "batch153/security93",
          "batch178/pricing124", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close121 import WireClose121, GAPS121     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing124 import SurvivalReviewOversight124   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco86True = _cls("eco_service86", "EcoServiceClosure")
Eco87 = _cls("eco_service87", "EcoServiceClosure")
Security93 = _cls("security93", "SecuritySealed")
_R = "_review" * 80
ECO87_ACTIONS = (
    "eco87_supervise_scan_review",
    "eco87_unsupervised_scan_reviews",
    "eco87_review_dispute_supervision",
    "eco87_review_escalation_supervision",
    "eco87_review_extension_supervision",
    "eco87_supervise_amount_review",
    "eco87_supervise_handover_review",
    "eco87_capacity_budget", "eco87_closure_pack",
    "eco87_checkpoint", "eco87_audit_drain", "eco87_verify")
SEC93_ACTIONS = (
    "sec93_review_reverify_sealed_re" + _R,
    "sec93_review_disposition_sealed_re" + _R,
    "sec93_review_escalation_sealed_re" + _R,
    "sec93_review_handover_sealed_re" + _R,
    "sec93_sealed_re" + _R + "_report",
    "sec93_checkpoint", "sec93_audit_drain")
PRICING124_ACTIONS = (
    "p124_oversee_completion_review",
    "p124_completion_oversight_status",
    "p124_oversee_dispute_review",
    "p124_review_escalation_oversight",
    "p124_escalation_review_status",
    "p124_oversee_sla_review",
    "p124_oversee_extension_review",
    "p124_oversee_annual_review",
    "p124_review_oversight_pack", "p124_daily_pack",
    "p124_checkpoint", "p124_audit_drain", "p124_verify")
USER_OK122 = {("security", "closeout122_inventory"),
              ("security", "sec93_sealed_re" + _R + "_report"),
              ("eco_service", "eco87_unsupervised_scan_reviews"),
              ("eco_service", "eco87_capacity_budget"),
              ("eco_service", "eco87_closure_pack"),
              ("pricing", "p124_completion_oversight_status"),
              ("pricing", "p124_escalation_review_status"),
              ("pricing", "p124_review_oversight_pack"),
              ("pricing", "p124_daily_pack")}
GAPS122 = ("eco-service88/security94/pricing125 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一二一)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose122(WireClose121):
    def __init__(self, **kw):
        super().__init__(**kw)
        # 纠偏: 一二一 eco86 实为 eco_service84 对象, 真 eco86 重建
        self.eco86 = Eco86True(base=self.eco85)
        self.eco87 = Eco87(base=self.eco86)
        self.security93 = Security93(sealed92=self.security92)
        self.survival_review_oversight124 = \
            SurvivalReviewOversight124(
                review=self.survival_oversight_review123)

    def health(self):
        h = super().health()
        h["gen_close122_layers"] = ["eco87", "security93",
                                    "pricing124"]
        h["eco87_wired"] = True
        h["eco88_wired"] = False
        h["security93_wired"] = True
        h["pricing124_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout122_inventory"
                     or action in SEC93_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO87_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING124_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout122_inventory"
                      or action in SEC93_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO87_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING124_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK122
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout122_inventory":
                    return self._inventory122()
                return self._security93(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco87(action, p, who["actor"])
            return self._pricing124(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory122(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close122_layers": h["gen_close122_layers"],
                "eco87_wired": True,
                "eco88_wired": False,
                "security93_wired": True,
                "pricing124_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS122) + list(GAPS121),
                "verdict": "待补",
                "note": "收口一二二清 eco87/security93/pricing124 "
                        "入总线缺口; eco88 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco87(self, a, p, actor):
        e = self.eco87
        if a == "eco87_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco87_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco87_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco87_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco87_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco87_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco87_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco87_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco87_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco87_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco87_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco87_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service87 action {a}")

    def _pricing124(self, a, p, actor):
        r = self.survival_review_oversight124
        if a == "p124_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p124_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p124_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p124_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p124_escalation_review_status":
            return r.escalation_review_status()
        if a == "p124_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p124_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p124_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p124_review_oversight_pack":
            return r.review_oversight_pack124(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p124_daily_pack":
            return r.daily_pack124(p["today"], p["month"])
        if a == "p124_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p124_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p124_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing124 action {a}")

    def _security93(self, a, p, actor):
        s = self.security93
        if a == "sec93_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec93_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec93_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec93_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec93_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec93_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec93_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security93 action {a}")
