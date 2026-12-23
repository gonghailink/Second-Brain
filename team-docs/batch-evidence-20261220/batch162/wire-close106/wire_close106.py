"""接线收口一零六 (batch162 逐线补位线): eco71/security77/pricing108 入总线。

承 batch161 收口一零五(eco70/security76/pricing107 入总线, eco71
当时未落盘诚实未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch133 eco-service71 七十一层挂 eco_service 器官
  (base=收口一零五同一 eco70, 全代同账; 自身测试 12/12
  本席实跑): 扫描复核监督(late 不洗白)、争议/升级/延期
  监督复核(不转已核验 amount=None was_overdue 留痕)、
  金额/交接复核监督(不开通不接支付不自动排班/认领)、
  收口包。
- batch137 security77 七十七层挂 security 器官
  (sealed76=收口一零五同一 security76, 全代同账, guard 同一
  账本; 自身测试 12/12 本席实跑): 再验证/逾期处置/升级/
  交接封存再复核链、封存包无记录判待补, 封存链方法名
  代际计数 _R=64 实测。
- batch162 pricing108 一零八代挂 pricing 器官
  (review=收口一零五同一 pricing107, ops 一本账; 自身
  测试 12/12 本席实跑): 完成复核监督(late 不洗白)、争议
  复核监督(不转 confirmed)、升级监督复核、SLA/延期/年度
  复核监督、复核监督包, 空登记面判待补、金额建议明标。
eco-service72/security78/pricing109 施工中落盘齐,
eco72_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一零五; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch161/wire-close105", "batch133/eco-service71",
          "batch137/security77", "batch162/pricing108",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close105 import WireClose105, GAPS105     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing108 import SurvivalReviewOversight108   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco71 = _cls("eco_service71", "EcoServiceClosure")
Security77 = _cls("security77", "SecuritySealed")
_R = "_review" * 64
ECO71_ACTIONS = (
    "eco71_supervise_scan_review",
    "eco71_unsupervised_scan_reviews",
    "eco71_review_dispute_supervision",
    "eco71_review_escalation_supervision",
    "eco71_review_extension_supervision",
    "eco71_supervise_amount_review",
    "eco71_supervise_handover_review",
    "eco71_capacity_budget", "eco71_closure_pack",
    "eco71_checkpoint", "eco71_audit_drain", "eco71_verify")
SEC77_ACTIONS = (
    "sec77_review_reverify_sealed_re" + _R,
    "sec77_review_disposition_sealed_re" + _R,
    "sec77_review_escalation_sealed_re" + _R,
    "sec77_review_handover_sealed_re" + _R,
    "sec77_sealed_re" + _R + "_report",
    "sec77_checkpoint", "sec77_audit_drain")
PRICING108_ACTIONS = (
    "p108_oversee_completion_review",
    "p108_completion_oversight_status",
    "p108_oversee_dispute_review",
    "p108_review_escalation_oversight",
    "p108_escalation_review_status",
    "p108_oversee_sla_review",
    "p108_oversee_extension_review",
    "p108_oversee_annual_review",
    "p108_review_oversight_pack", "p108_daily_pack",
    "p108_checkpoint", "p108_audit_drain", "p108_verify")
USER_OK106 = {("security", "closeout106_inventory"),
              ("security", "sec77_sealed_re" + _R + "_report"),
              ("eco_service", "eco71_unsupervised_scan_reviews"),
              ("eco_service", "eco71_capacity_budget"),
              ("eco_service", "eco71_closure_pack"),
              ("pricing", "p108_completion_oversight_status"),
              ("pricing", "p108_escalation_review_status"),
              ("pricing", "p108_review_oversight_pack"),
              ("pricing", "p108_daily_pack")}
GAPS106 = ("eco-service72/security78/pricing109 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一零五)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose106(WireClose105):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco71 = Eco71(base=self.eco70)
        self.security77 = Security77(sealed76=self.security76)
        self.survival_review_oversight108 = \
            SurvivalReviewOversight108(
                review=self.survival_oversight_review107)

    def health(self):
        h = super().health()
        h["gen_close106_layers"] = ["eco71", "security77",
                                    "pricing108"]
        h["eco71_wired"] = True
        h["eco72_wired"] = False
        h["security77_wired"] = True
        h["pricing108_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout106_inventory"
                     or action in SEC77_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO71_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING108_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout106_inventory"
                      or action in SEC77_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO71_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING108_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK106
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout106_inventory":
                    return self._inventory106()
                return self._security77(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco71(action, p, who["actor"])
            return self._pricing108(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory106(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close106_layers": h["gen_close106_layers"],
                "eco71_wired": True,
                "eco72_wired": False,
                "security77_wired": True,
                "pricing108_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS106) + list(GAPS105),
                "verdict": "待补",
                "note": "收口一零六清 eco71/security77/pricing108 "
                        "入总线缺口; eco72 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco71(self, a, p, actor):
        e = self.eco71
        if a == "eco71_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco71_unsupervised_scan_reviews":
            return {"unreviewed":
                    e.unsupervised_scan_reviews()}
        if a == "eco71_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco71_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco71_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco71_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco71_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco71_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco71_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco71_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco71_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco71_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service70 action {a}")

    def _pricing108(self, a, p, actor):
        r = self.survival_review_oversight108
        if a == "p108_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p108_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p108_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p108_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p108_escalation_review_status":
            return r.escalation_review_status()
        if a == "p108_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p108_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p108_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p108_review_oversight_pack":
            return r.review_oversight_pack108(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p108_daily_pack":
            return r.daily_pack108(p["today"], p["month"])
        if a == "p108_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p108_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p108_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing108 action {a}")

    def _security77(self, a, p, actor):
        s = self.security77
        if a == "sec77_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec77_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec77_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec77_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec77_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec77_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec77_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security77 action {a}")
