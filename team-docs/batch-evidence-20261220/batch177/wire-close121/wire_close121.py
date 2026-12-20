"""接线收口一二一 (batch177 逐线补位线): eco86/security92/pricing123 入总线。

承 batch176 收口一二零(eco85/security91/pricing122 入总线,
eco86/security92/pricing123 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch146 eco-service84 八十六层挂 eco_service 器官
  (base=收口一二零同一 eco85, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch150 security92 九十二层挂 security 器官
  (sealed91=收口一二零同一 security91, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=77 实测。
- batch177 pricing123 一二三代挂 pricing 器官
  (oversight=收口一二零同一 pricing122, ops 一本账): 完成监督
  复核(late 不洗白)、争议监督复核(不转 confirmed)、升级
  监督复核、SLA/延期/年度监督复核、监督复核包, 空登记面
  判待补、金额建议明标。
eco-service87/security93/pricing124 已落盘,
eco87_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一二零; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch176/wire-close120", "batch148/eco-service86",
          "batch152/security92", "batch177/pricing123",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close120 import WireClose120, GAPS120     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing123 import SurvivalOversightReview123   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco86 = _cls("eco_service84", "EcoServiceClosure")
Security92 = _cls("security92", "SecuritySealed")
_R = "_review" * 79
ECO86_ACTIONS = (
    "eco86_review_scan_supervision",
    "eco86_unreviewed_scan_supervisions",
    "eco86_supervise_dispute_review",
    "eco86_supervise_escalation_review",
    "eco86_supervise_extension_review",
    "eco86_review_amount_supervision",
    "eco86_review_handover_supervision",
    "eco86_capacity_budget", "eco86_closure_pack",
    "eco86_checkpoint", "eco86_audit_drain", "eco86_verify")
SEC92_ACTIONS = (
    "sec92_review_reverify_sealed_re" + _R,
    "sec92_review_disposition_sealed_re" + _R,
    "sec92_review_escalation_sealed_re" + _R,
    "sec92_review_handover_sealed_re" + _R,
    "sec92_sealed_re" + _R + "_report",
    "sec92_checkpoint", "sec92_audit_drain")
PRICING123_ACTIONS = (
    "p123_review_completion_oversight",
    "p123_completion_review_status",
    "p123_review_dispute_oversight",
    "p123_oversee_escalation_review",
    "p123_escalation_oversight_status",
    "p123_review_sla_oversight",
    "p123_review_extension_oversight",
    "p123_review_annual_oversight",
    "p123_review_oversight_pack", "p123_daily_pack",
    "p123_checkpoint", "p123_audit_drain", "p123_verify")
USER_OK121 = {("security", "closeout121_inventory"),
              ("security", "sec92_sealed_re" + _R + "_report"),
              ("eco_service", "eco86_unreviewed_scan_supervisions"),
              ("eco_service", "eco86_capacity_budget"),
              ("eco_service", "eco86_closure_pack"),
              ("pricing", "p123_completion_review_status"),
              ("pricing", "p123_escalation_oversight_status"),
              ("pricing", "p123_review_oversight_pack"),
              ("pricing", "p123_daily_pack")}
GAPS121 = ("eco-service87/security93/pricing124 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一二零)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose121(WireClose120):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco86 = Eco86(base=self.eco85)
        self.security92 = Security92(sealed91=self.security91)
        self.survival_oversight_review123 = \
            SurvivalOversightReview123(
                oversight=self.survival_review_oversight122)

    def health(self):
        h = super().health()
        h["gen_close121_layers"] = ["eco86", "security92",
                                    "pricing123"]
        h["eco86_wired"] = True
        h["eco87_wired"] = False
        h["security92_wired"] = True
        h["pricing123_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout121_inventory"
                     or action in SEC92_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO86_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING123_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout121_inventory"
                      or action in SEC92_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO86_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING123_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK121
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout121_inventory":
                    return self._inventory121()
                return self._security92(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco86(action, p, who["actor"])
            return self._pricing123(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory121(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close121_layers": h["gen_close121_layers"],
                "eco86_wired": True,
                "eco87_wired": False,
                "security92_wired": True,
                "pricing123_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS121) + list(GAPS120),
                "verdict": "待补",
                "note": "收口一二一清 eco86/security92/pricing123 "
                        "入总线缺口; eco87 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco86(self, a, p, actor):
        e = self.eco86
        if a == "eco86_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco86_unreviewed_scan_supervisions":
            return {"unsupervised":
                    e.unreviewed_scan_supervisions()}
        if a == "eco86_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco86_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco86_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco86_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco86_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco86_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco86_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco86_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco86_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco86_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service84 action {a}")

    def _pricing123(self, a, p, actor):
        r = self.survival_oversight_review123
        if a == "p123_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p123_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p123_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p123_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p123_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p123_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p123_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p123_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p123_review_oversight_pack":
            return r.oversight_review_pack123(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p123_daily_pack":
            return r.daily_pack123(p["today"], p["month"])
        if a == "p123_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p123_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p123_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing123 action {a}")

    def _security92(self, a, p, actor):
        s = self.security92
        if a == "sec92_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec92_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec92_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec92_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec92_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec92_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec92_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security92 action {a}")
