"""接线收口一零五 (batch161 逐线补位线): eco70/security76/pricing107 入总线。

承 batch160 收口一零四(security75/pricing106 入总线, eco70
当时未落盘诚实未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch132 eco-service70 七十层挂 eco_service 器官
  (base=收口一零三同一 eco69, 全代同账; 自身测试 12/12
  本席实跑): 扫描监督复核(late 不洗白)、争议/升级/延期
  复核监督(不转已核验 amount=None was_overdue 留痕)、
  金额/交接监督复核(不开通不接支付不自动排班/认领)、
  收口包。
- batch136 security76 七十六层挂 security 器官
  (sealed75=收口一零四同一 security75, 全代同账, guard 同一
  账本; 自身测试 12/12 本席实跑): 再验证/逾期处置/升级/
  交接封存再复核链、封存包无记录判待补, 封存链方法名
  代际计数 _R=63 实测。
- batch161 pricing107 一零七代挂 pricing 器官
  (oversight=收口一零四同一 pricing106, ops 一本账; 自身
  测试 12/12 本席实跑): 完成监督复核(late 不洗白)、争议
  监督复核(不转 confirmed)、升级复核监督、SLA/延期/年度
  监督复核、监督复核包, 空登记面判待补、金额建议明标。
eco-service71 施工时未落盘(终查无目录), eco71_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一零四; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch160/wire-close104", "batch132/eco-service70",
          "batch136/security76", "batch161/pricing107",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close104 import WireClose104, GAPS104     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing107 import SurvivalOversightReview107   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco70 = _cls("eco_service70", "EcoServiceClosure")
Security76 = _cls("security76", "SecuritySealed")
_R = "_review" * 63
ECO70_ACTIONS = (
    "eco70_review_scan_supervision",
    "eco70_unreviewed_scan_supervisions",
    "eco70_supervise_dispute_review",
    "eco70_supervise_escalation_review",
    "eco70_supervise_extension_review",
    "eco70_review_amount_supervision",
    "eco70_review_handover_supervision",
    "eco70_capacity_budget", "eco70_closure_pack",
    "eco70_checkpoint", "eco70_audit_drain", "eco70_verify")
SEC76_ACTIONS = (
    "sec76_review_reverify_sealed_re" + _R,
    "sec76_review_disposition_sealed_re" + _R,
    "sec76_review_escalation_sealed_re" + _R,
    "sec76_review_handover_sealed_re" + _R,
    "sec76_sealed_re" + _R + "_report",
    "sec76_checkpoint", "sec76_audit_drain")
PRICING107_ACTIONS = (
    "p107_review_completion_oversight",
    "p107_completion_review_status",
    "p107_review_dispute_oversight",
    "p107_oversee_escalation_review",
    "p107_escalation_oversight_status",
    "p107_review_sla_oversight",
    "p107_review_extension_oversight",
    "p107_review_annual_oversight",
    "p107_oversight_review_pack", "p107_daily_pack",
    "p107_checkpoint", "p107_audit_drain", "p107_verify")
USER_OK105 = {("security", "closeout105_inventory"),
              ("security", "sec76_sealed_re" + _R + "_report"),
              ("eco_service", "eco70_unreviewed_scan_supervisions"),
              ("eco_service", "eco70_capacity_budget"),
              ("eco_service", "eco70_closure_pack"),
              ("pricing", "p107_completion_review_status"),
              ("pricing", "p107_escalation_oversight_status"),
              ("pricing", "p107_oversight_review_pack"),
              ("pricing", "p107_daily_pack")}
GAPS105 = ("eco-service71 未落盘未接, "
           "待交付下轮收口",
           "政策真值未登记齐 enforce 默认关(承收口二至一零四)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose105(WireClose104):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco70 = Eco70(base=self.eco69)
        self.security76 = Security76(sealed75=self.security75)
        self.survival_oversight_review107 = \
            SurvivalOversightReview107(
                oversight=self.survival_review_oversight106)

    def health(self):
        h = super().health()
        h["gen_close105_layers"] = ["eco70", "security76",
                                    "pricing107"]
        h["eco70_wired"] = True
        h["eco71_wired"] = False
        h["security76_wired"] = True
        h["pricing107_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout105_inventory"
                     or action in SEC76_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO70_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING107_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout105_inventory"
                      or action in SEC76_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO70_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING107_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK105
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout105_inventory":
                    return self._inventory105()
                return self._security76(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco70(action, p, who["actor"])
            return self._pricing107(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory105(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close105_layers": h["gen_close105_layers"],
                "eco70_wired": True,
                "eco71_wired": False,
                "security76_wired": True,
                "pricing107_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS105) + list(GAPS104),
                "verdict": "待补",
                "note": "收口一零五清 eco70/security76/pricing107 "
                        "入总线缺口; eco71 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco70(self, a, p, actor):
        e = self.eco70
        if a == "eco70_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco70_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco70_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco70_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco70_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco70_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco70_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco70_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco70_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco70_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco70_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco70_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service70 action {a}")

    def _pricing107(self, a, p, actor):
        r = self.survival_oversight_review107
        if a == "p107_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p107_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p107_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p107_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p107_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p107_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p107_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p107_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p107_oversight_review_pack":
            return r.oversight_review_pack107(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p107_daily_pack":
            return r.daily_pack107(p["today"], p["month"])
        if a == "p107_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p107_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p107_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing107 action {a}")

    def _security76(self, a, p, actor):
        s = self.security76
        if a == "sec76_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec76_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec76_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec76_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec76_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec76_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec76_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security76 action {a}")
