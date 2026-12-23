"""接线收口一一七 (batch173 逐线补位线): eco82/security88/pricing119 入总线。

承 batch172 收口一一六(eco81/security87/pricing118 入总线,
eco82/security88/pricing119 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch144 eco-service82 八十二层挂 eco_service 器官
  (base=收口一一六同一 eco81, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch148 security88 八十八层挂 security 器官
  (sealed87=收口一一六同一 security87, 全代同账, guard 同一
  账本): 再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补, 封存链方法名代际计数 _R=75 实测。
- batch173 pricing119 一一九代挂 pricing 器官
  (oversight=收口一一六同一 pricing118, ops 一本账): 完成监督
  复核(late 不洗白)、争议监督复核(不转 confirmed)、升级
  监督复核、SLA/延期/年度监督复核、监督复核包, 空登记面
  判待补、金额建议明标。
eco-service83/security89/pricing120 已落盘,
eco83_wired=False 诚实登记不冒充, 待下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一一六; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch172/wire-close116", "batch144/eco-service82",
          "batch148/security88", "batch173/pricing119",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close116 import WireClose116, GAPS116     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing119 import SurvivalOversightReview119   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco82 = _cls("eco_service82", "EcoServiceClosure")
Security88 = _cls("security88", "SecuritySealed")
_R = "_review" * 75
ECO82_ACTIONS = (
    "eco82_review_scan_supervision",
    "eco82_unreviewed_scan_supervisions",
    "eco82_supervise_dispute_review",
    "eco82_supervise_escalation_review",
    "eco82_supervise_extension_review",
    "eco82_review_amount_supervision",
    "eco82_review_handover_supervision",
    "eco82_capacity_budget", "eco82_closure_pack",
    "eco82_checkpoint", "eco82_audit_drain", "eco82_verify")
SEC88_ACTIONS = (
    "sec88_review_reverify_sealed_re" + _R,
    "sec88_review_disposition_sealed_re" + _R,
    "sec88_review_escalation_sealed_re" + _R,
    "sec88_review_handover_sealed_re" + _R,
    "sec88_sealed_re" + _R + "_report",
    "sec88_checkpoint", "sec88_audit_drain")
PRICING119_ACTIONS = (
    "p119_review_completion_oversight",
    "p119_completion_review_status",
    "p119_review_dispute_oversight",
    "p119_oversee_escalation_review",
    "p119_escalation_oversight_status",
    "p119_review_sla_oversight",
    "p119_review_extension_oversight",
    "p119_review_annual_oversight",
    "p119_review_oversight_pack", "p119_daily_pack",
    "p119_checkpoint", "p119_audit_drain", "p119_verify")
USER_OK117 = {("security", "closeout117_inventory"),
              ("security", "sec88_sealed_re" + _R + "_report"),
              ("eco_service", "eco82_unreviewed_scan_supervisions"),
              ("eco_service", "eco82_capacity_budget"),
              ("eco_service", "eco82_closure_pack"),
              ("pricing", "p119_completion_review_status"),
              ("pricing", "p119_escalation_oversight_status"),
              ("pricing", "p119_review_oversight_pack"),
              ("pricing", "p119_daily_pack")}
GAPS117 = ("eco-service83/security89/pricing120 已落盘, "
           "待下轮收口补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一一六)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose117(WireClose116):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco82 = Eco82(base=self.eco81)
        self.security88 = Security88(sealed87=self.security87)
        self.survival_oversight_review119 = \
            SurvivalOversightReview119(
                oversight=self.survival_review_oversight118)

    def health(self):
        h = super().health()
        h["gen_close117_layers"] = ["eco82", "security88",
                                    "pricing119"]
        h["eco82_wired"] = True
        h["eco83_wired"] = False
        h["security88_wired"] = True
        h["pricing119_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout117_inventory"
                     or action in SEC88_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO82_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING119_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout117_inventory"
                      or action in SEC88_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO82_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING119_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK117
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout117_inventory":
                    return self._inventory117()
                return self._security88(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco82(action, p, who["actor"])
            return self._pricing119(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory117(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close117_layers": h["gen_close117_layers"],
                "eco82_wired": True,
                "eco83_wired": False,
                "security88_wired": True,
                "pricing119_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS117) + list(GAPS116),
                "verdict": "待补",
                "note": "收口一一七清 eco82/security88/pricing119 "
                        "入总线缺口; eco83 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco82(self, a, p, actor):
        e = self.eco82
        if a == "eco82_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco82_unreviewed_scan_supervisions":
            return {"unsupervised":
                    e.unreviewed_scan_supervisions()}
        if a == "eco82_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco82_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco82_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco82_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco82_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco82_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco82_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco82_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco82_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco82_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service82 action {a}")

    def _pricing119(self, a, p, actor):
        r = self.survival_oversight_review119
        if a == "p119_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p119_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p119_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p119_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p119_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p119_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p119_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p119_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p119_review_oversight_pack":
            return r.oversight_review_pack119(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p119_daily_pack":
            return r.daily_pack119(p["today"], p["month"])
        if a == "p119_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p119_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p119_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing119 action {a}")

    def _security88(self, a, p, actor):
        s = self.security88
        if a == "sec88_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec88_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec88_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec88_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec88_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec88_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec88_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security88 action {a}")
