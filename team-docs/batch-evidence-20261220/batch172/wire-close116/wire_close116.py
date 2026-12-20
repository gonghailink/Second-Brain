"""接线收口一一六 (batch172 逐线补位线): eco81/security87/pricing118 入总线。

承 batch171 收口一一五(eco80/security86/pricing117 入总线,
eco81/security87/pricing118 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch143 eco-service81 八十一层挂 eco_service 器官
  (base=收口一一五同一 eco80, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch147 security87 八十七层挂 security 器官
  (sealed86=收口一一五同一 security86, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=74 实测。
- batch172 pricing118 一一八代挂 pricing 器官
  (review=收口一一五同一 pricing117, ops 一本账): 完成复核
  监督(late 不洗白)、争议复核监督(不转 confirmed)、升级
  监督复核、SLA/延期/年度复核监督、复核监督包, 空登记面
  判待补、金额建议明标。
eco-service82/security88/pricing119 已落盘,
eco82_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一一五; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch171/wire-close115", "batch143/eco-service81",
          "batch147/security87", "batch172/pricing118",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close115 import WireClose115, GAPS115     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing118 import SurvivalReviewOversight118   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco81 = _cls("eco_service81", "EcoServiceClosure")
Security87 = _cls("security87", "SecuritySealed")
_R = "_review" * 74
ECO81_ACTIONS = (
    "eco81_supervise_scan_review",
    "eco81_unsupervised_scan_reviews",
    "eco81_review_dispute_supervision",
    "eco81_review_escalation_supervision",
    "eco81_review_extension_supervision",
    "eco81_supervise_amount_review",
    "eco81_supervise_handover_review",
    "eco81_capacity_budget", "eco81_closure_pack",
    "eco81_checkpoint", "eco81_audit_drain", "eco81_verify")
SEC87_ACTIONS = (
    "sec87_review_reverify_sealed_re" + _R,
    "sec87_review_disposition_sealed_re" + _R,
    "sec87_review_escalation_sealed_re" + _R,
    "sec87_review_handover_sealed_re" + _R,
    "sec87_sealed_re" + _R + "_report",
    "sec87_checkpoint", "sec87_audit_drain")
PRICING118_ACTIONS = (
    "p118_oversee_completion_review",
    "p118_completion_oversight_status",
    "p118_oversee_dispute_review",
    "p118_review_escalation_oversight",
    "p118_escalation_review_status",
    "p118_oversee_sla_review",
    "p118_oversee_extension_review",
    "p118_oversee_annual_review",
    "p118_review_oversight_pack", "p118_daily_pack",
    "p118_checkpoint", "p118_audit_drain", "p118_verify")
USER_OK116 = {("security", "closeout116_inventory"),
              ("security", "sec87_sealed_re" + _R + "_report"),
              ("eco_service", "eco81_unsupervised_scan_reviews"),
              ("eco_service", "eco81_capacity_budget"),
              ("eco_service", "eco81_closure_pack"),
              ("pricing", "p118_completion_oversight_status"),
              ("pricing", "p118_escalation_review_status"),
              ("pricing", "p118_review_oversight_pack"),
              ("pricing", "p118_daily_pack")}
GAPS116 = ("eco-service82/security88/pricing119 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一一五)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose116(WireClose115):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco81 = Eco81(base=self.eco80)
        self.security87 = Security87(sealed86=self.security86)
        self.survival_review_oversight118 = \
            SurvivalReviewOversight118(
                review=self.survival_oversight_review117)

    def health(self):
        h = super().health()
        h["gen_close116_layers"] = ["eco81", "security87",
                                    "pricing118"]
        h["eco81_wired"] = True
        h["eco82_wired"] = False
        h["security87_wired"] = True
        h["pricing118_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout116_inventory"
                     or action in SEC87_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO81_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING118_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout116_inventory"
                      or action in SEC87_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO81_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING118_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK116
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout116_inventory":
                    return self._inventory116()
                return self._security87(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco81(action, p, who["actor"])
            return self._pricing118(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory116(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close116_layers": h["gen_close116_layers"],
                "eco81_wired": True,
                "eco82_wired": False,
                "security87_wired": True,
                "pricing118_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS116) + list(GAPS115),
                "verdict": "待补",
                "note": "收口一一六清 eco81/security87/pricing118 "
                        "入总线缺口; eco82 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco81(self, a, p, actor):
        e = self.eco81
        if a == "eco81_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco81_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco81_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco81_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco81_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco81_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco81_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco81_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco81_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco81_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco81_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco81_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service81 action {a}")

    def _pricing118(self, a, p, actor):
        r = self.survival_review_oversight118
        if a == "p118_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p118_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p118_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p118_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p118_escalation_review_status":
            return r.escalation_review_status()
        if a == "p118_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p118_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p118_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p118_review_oversight_pack":
            return r.review_oversight_pack118(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p118_daily_pack":
            return r.daily_pack118(p["today"], p["month"])
        if a == "p118_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p118_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p118_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing118 action {a}")

    def _security87(self, a, p, actor):
        s = self.security87
        if a == "sec87_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec87_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec87_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec87_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec87_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec87_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec87_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security87 action {a}")
