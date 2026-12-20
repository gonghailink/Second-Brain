"""接线收口八十五 (batch141 逐线补位线): eco51/security58/pricing87 入总线。

承 batch140 收口八十四(pricing86 入总线; eco51/security58
当时未齐诚实未接), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch113 eco-service51 五十一层挂 eco_service 器官
  (base=收口八十三同一 eco50, 全代同账; README 已齐、
  自身测试 12/12 后本轮补接): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch118 security58 五十八层挂 security 器官
  (sealed57=收口八十三同一 security57, 全代同账;
  落盘齐、自身测试 12/12 后本轮补接): 再验证/逾期
  处置/升级/交接封存再复核链、封存包无记录判待补。
- batch141 pricing87 八十七代挂 pricing 器官
  (oversight=收口八十四同一 pricing86, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service52/security59 施工时未落盘(无目录),
eco52_wired/security59_wired=False 诚实登记不冒充
(注: 两者已于本线施工中落盘齐, 待下轮收口补接)。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十四; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch140/wire-close84", "batch113/eco-service51",
          "batch118/security58", "batch141/pricing87",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close84 import WireClose84, GAPS84        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing87 import SurvivalOversightReview87     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco51 = _cls("eco_service51", "EcoServiceClosure")
Security58 = _cls("security58", "SecuritySealed")
_R = "_review" * 44
SEC58_ACTIONS = (
    "sec58_review_reverify_sealed_re" + _R,
    "sec58_review_disposition_sealed_re" + _R,
    "sec58_review_escalation_sealed_re" + _R,
    "sec58_review_handover_sealed_re" + _R,
    "sec58_sealed_re" + _R + "_report",
    "sec58_checkpoint", "sec58_audit_drain")
ECO51_ACTIONS = (
    "eco51_supervise_scan_review",
    "eco51_unsupervised_scan_reviews",
    "eco51_review_dispute_supervision",
    "eco51_review_escalation_supervision",
    "eco51_review_extension_supervision",
    "eco51_supervise_amount_review",
    "eco51_supervise_handover_review",
    "eco51_capacity_budget", "eco51_closure_pack",
    "eco51_checkpoint", "eco51_audit_drain", "eco51_verify")
PRICING87_ACTIONS = (
    "p87_review_completion_oversight",
    "p87_completion_review_status",
    "p87_review_dispute_oversight",
    "p87_oversee_escalation_review",
    "p87_escalation_oversight_status",
    "p87_review_sla_oversight",
    "p87_review_extension_oversight",
    "p87_review_annual_oversight",
    "p87_oversight_review_pack", "p87_daily_pack",
    "p87_checkpoint", "p87_audit_drain", "p87_verify")
USER_OK85 = {("security", "closeout85_inventory"),
             ("security", "sec58_sealed_re" + _R + "_report"),
             ("eco_service", "eco51_unsupervised_scan_reviews"),
             ("eco_service", "eco51_capacity_budget"),
             ("eco_service", "eco51_closure_pack"),
             ("pricing", "p87_completion_review_status"),
             ("pricing", "p87_escalation_oversight_status"),
             ("pricing", "p87_oversight_review_pack"),
             ("pricing", "p87_daily_pack")}
GAPS85 = ("eco-service52/security59 未落盘未接, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十四)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose85(WireClose84):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco51 = Eco51(base=self.eco50)
        self.security58 = Security58(sealed57=self.security57)
        self.survival_oversight_review87 = \
            SurvivalOversightReview87(
                oversight=self.survival_review_oversight86)

    def health(self):
        h = super().health()
        h["gen_close85_layers"] = ["eco-service51", "security58",
                                   "pricing87"]
        h["eco51_wired"] = True
        h["security58_wired"] = True
        h["pricing87_wired"] = True
        h["eco52_wired"] = False
        h["security59_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout85_inventory"
                     or action in SEC58_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO51_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING87_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout85_inventory"
                      or action in SEC58_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO51_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING87_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK85
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout85_inventory":
                    return self._inventory85()
                return self._security58(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco51(action, p, who["actor"])
            return self._pricing87(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory85(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close85_layers": h["gen_close85_layers"],
                "eco51_wired": True,
                "security58_wired": True,
                "pricing87_wired": True,
                "eco52_wired": False,
                "security59_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS85) + list(GAPS84),
                "verdict": "待补",
                "note": "收口八十五清 eco51/security58/pricing87 "
                        "入总线缺口; eco52/security59 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _security58(self, a, p, actor):
        s = self.security58
        if a == "sec58_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec58_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec58_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec58_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec58_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec58_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec58_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security58 action {a}")

    def _eco51(self, a, p, actor):
        e = self.eco51
        if a == "eco51_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco51_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco51_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco51_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco51_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco51_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco51_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco51_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco51_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco51_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco51_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco51_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service51 action {a}")

    def _pricing87(self, a, p, actor):
        r = self.survival_oversight_review87
        if a == "p87_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p87_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p87_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p87_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p87_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p87_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p87_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p87_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p87_oversight_review_pack":
            return r.oversight_review_pack87(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p87_daily_pack":
            return r.daily_pack87(p["today"], p["month"])
        if a == "p87_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p87_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p87_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing87 action {a}")
