"""接线收口九十八 (batch154 逐线补位线): eco62/security69/pricing100 入总线。

承 batch153 收口九十七(eco61/security68/pricing99 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch124 eco-service62 六十二层挂 eco_service 器官
  (base=收口九十七同一 eco61, 全代同账; 收口九十七时
  未落盘齐、本轮落盘齐自身测试 12/12 后补接): 扫描监督
  复核(late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch154 pricing100 一百代挂 pricing 器官
  (review=收口九十七同一 pricing99, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- batch129 security69 六十九层挂 security 器官
  (sealed68=收口九十七同一 security68, 全代同账;
  施工中落盘齐、自身测试 12/12 后本轮补接): 再验证/
  逾期处置/升级/交接封存再复核链、封存包无记录判待补。
eco-service63 施工时未落盘(终查无目录), eco63_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至九十七; security 盘点面豁免前置
策略闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch153/wire-close97", "batch124/eco-service62",
          "batch129/security69",
          "batch154/pricing100",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close97 import WireClose97, GAPS97        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing100 import SurvivalReviewOversight100   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco62 = _cls("eco_service62", "EcoServiceClosure")
Security69 = _cls("security69", "SecuritySealed")
_R = "_review" * 56
SEC69_ACTIONS = (
    "sec69_review_reverify_sealed_re" + _R,
    "sec69_review_disposition_sealed_re" + _R,
    "sec69_review_escalation_sealed_re" + _R,
    "sec69_review_handover_sealed_re" + _R,
    "sec69_sealed_re" + _R + "_report",
    "sec69_checkpoint", "sec69_audit_drain")
ECO62_ACTIONS = (
    "eco62_review_scan_supervision",
    "eco62_unreviewed_scan_supervisions",
    "eco62_supervise_dispute_review",
    "eco62_supervise_escalation_review",
    "eco62_supervise_extension_review",
    "eco62_review_amount_supervision",
    "eco62_review_handover_supervision",
    "eco62_capacity_budget", "eco62_closure_pack",
    "eco62_checkpoint", "eco62_audit_drain", "eco62_verify")

PRICING100_ACTIONS = (
    "p100_oversee_completion_review",
    "p100_completion_oversight_status",
    "p100_oversee_dispute_review",
    "p100_review_escalation_oversight",
    "p100_escalation_review_status",
    "p100_oversee_sla_review",
    "p100_oversee_extension_review",
    "p100_oversee_annual_review",
    "p100_review_oversight_pack", "p100_daily_pack",
    "p100_checkpoint", "p100_audit_drain", "p100_verify")
USER_OK98 = {("security", "closeout98_inventory"),
             ("security", "sec69_sealed_re" + _R + "_report"),
             ("eco_service", "eco62_unreviewed_scan_supervisions"),
             ("eco_service", "eco62_capacity_budget"),
             ("eco_service", "eco62_closure_pack"),
             ("pricing", "p100_completion_oversight_status"),
             ("pricing", "p100_escalation_review_status"),
             ("pricing", "p100_review_oversight_pack"),
             ("pricing", "p100_daily_pack")}
GAPS98 = ("eco-service63 未落盘未接, "
          "待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至九十七)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose98(WireClose97):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco62 = Eco62(base=self.eco61)
        self.security69 = Security69(sealed68=self.security68)
        self.survival_review_oversight100 = \
            SurvivalReviewOversight100(
                review=self.survival_oversight_review99)

    def health(self):
        h = super().health()
        h["gen_close98_layers"] = ["eco-service62", "security69",
                                   "pricing100"]
        h["eco62_wired"] = True
        h["eco63_wired"] = False
        h["security69_wired"] = True
        h["pricing100_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout98_inventory"
                     or action in SEC69_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO62_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING100_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout98_inventory"
                      or action in SEC69_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO62_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING100_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK98
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout98_inventory":
                    return self._inventory98()
                return self._security69(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco62(action, p, who["actor"])
            return self._pricing100(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory98(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close98_layers": h["gen_close98_layers"],
                "eco62_wired": True,
                "eco63_wired": False,
                "security69_wired": True,
                "pricing100_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS98) + list(GAPS97),
                "verdict": "待补",
                "note": "收口九十八清 eco62/security69/pricing100 入总线缺口; "
                        "eco63 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing100(self, a, p, actor):
        r = self.survival_review_oversight100
        if a == "p100_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p100_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p100_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p100_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p100_escalation_review_status":
            return r.escalation_review_status()
        if a == "p100_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p100_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p100_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p100_review_oversight_pack":
            return r.review_oversight_pack100(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p100_daily_pack":
            return r.daily_pack100(p["today"], p["month"])
        if a == "p100_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p100_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p100_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing100 action {a}")

    def _eco62(self, a, p, actor):
        e = self.eco62
        if a == "eco62_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco62_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco62_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco62_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco62_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco62_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco62_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco62_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco62_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco62_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco62_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco62_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service62 action {a}")


    def _security69(self, a, p, actor):
        s = self.security69
        if a == "sec69_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec69_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec69_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec69_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec69_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec69_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec69_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security69 action {a}")
