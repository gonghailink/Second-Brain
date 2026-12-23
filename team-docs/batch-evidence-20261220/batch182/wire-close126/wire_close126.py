"""接线收口一二六 (batch182 逐线补位线): eco91/security97/pricing128 入总线。

承 batch181 收口一二五(eco90/security96/pricing127 入总线,
eco91/security97/pricing128 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch153 eco-service91 九十一层挂 eco_service 器官
  (base=收口一二五同一 eco90, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch157 security97 九十七层挂 security 器官
  (sealed96=收口一二五同一 security97, 全代同账, guard
  同一账本): 再验证/逾期处置/升级/交接封存再复核链、
  封存包无记录判待补, 封存链方法名代际计数 _R=84 实测。
- batch182 pricing128 一二八代挂 pricing 器官
  (review=收口一二五同一 pricing127, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
历代 eco 错位核查承收口一二三结论: 唯一错位收口一二一
Eco86<-eco_service84, 一二二已纠偏; 本代 eco89/90/91
模块名断言入测试, 防同病再发。
eco-service92/security98/pricing129 已落盘(其后各代
亦续落盘), eco92_wired=False 诚实登记不冒充, 待下轮
收口逐代补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一二五; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch181/wire-close125", "batch153/eco-service91",
          "batch157/security97", "batch182/pricing128",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close125 import WireClose125, GAPS125     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing128 import SurvivalReviewOversight128   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco91 = _cls("eco_service91", "EcoServiceClosure")
Security97 = _cls("security97", "SecuritySealed")
_R = "_review" * 84
ECO91_ACTIONS = (
    "eco91_supervise_scan_review",
    "eco91_unsupervised_scan_reviews",
    "eco91_review_dispute_supervision",
    "eco91_review_escalation_supervision",
    "eco91_review_extension_supervision",
    "eco91_supervise_amount_review",
    "eco91_supervise_handover_review",
    "eco91_capacity_budget", "eco91_closure_pack",
    "eco91_checkpoint", "eco91_audit_drain", "eco91_verify")
SEC97_ACTIONS = (
    "sec97_review_reverify_sealed_re" + _R,
    "sec97_review_disposition_sealed_re" + _R,
    "sec97_review_escalation_sealed_re" + _R,
    "sec97_review_handover_sealed_re" + _R,
    "sec97_sealed_re" + _R + "_report",
    "sec97_checkpoint", "sec97_audit_drain")
PRICING128_ACTIONS = (
    "p128_oversee_completion_review",
    "p128_completion_oversight_status",
    "p128_oversee_dispute_review",
    "p128_review_escalation_oversight",
    "p128_escalation_review_status",
    "p128_oversee_sla_review",
    "p128_oversee_extension_review",
    "p128_oversee_annual_review",
    "p128_review_oversight_pack", "p128_daily_pack",
    "p128_checkpoint", "p128_audit_drain", "p128_verify")
USER_OK126 = {("security", "closeout126_inventory"),
              ("security", "sec97_sealed_re" + _R + "_report"),
              ("eco_service", "eco91_unsupervised_scan_reviews"),
              ("eco_service", "eco91_capacity_budget"),
              ("eco_service", "eco91_closure_pack"),
              ("pricing", "p128_completion_oversight_status"),
              ("pricing", "p128_escalation_review_status"),
              ("pricing", "p128_review_oversight_pack"),
              ("pricing", "p128_daily_pack")}
ECO_MODULE_AUDIT = (
    "历代 eco 模块名核查: wire_close 全 122 件唯一错位"
    "收口一二一 Eco86<-eco_service84, 一二二已纠偏; "
    "eco 器官 90 件前代导入仅 eco17 双导入 15+16 非错位")
GAPS126 = ("eco-service92/security98/pricing129 已落盘"
           "(其后各代续落盘), 待下轮收口逐代补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一二五)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose126(WireClose125):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco91 = Eco91(base=self.eco90)
        self.security97 = Security97(sealed96=self.security96)
        self.survival_review_oversight128 = \
            SurvivalReviewOversight128(
                review=self.survival_oversight_review127)

    def health(self):
        h = super().health()
        h["gen_close126_layers"] = ["eco91", "security97",
                                    "pricing128"]
        h["eco91_wired"] = True
        h["eco92_wired"] = False
        h["security97_wired"] = True
        h["pricing128_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout126_inventory"
                     or action in SEC97_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO91_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING128_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout126_inventory"
                      or action in SEC97_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO91_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING128_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK126
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout126_inventory":
                    return self._inventory126()
                return self._security97(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco91(action, p, who["actor"])
            return self._pricing128(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory126(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close126_layers": h["gen_close126_layers"],
                "eco91_wired": True,
                "eco92_wired": False,
                "security97_wired": True,
                "pricing128_wired": True,
                "eco_module_audit": ECO_MODULE_AUDIT,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS126) + list(GAPS125),
                "verdict": "待补",
                "note": "收口一二六清 eco91/security97/pricing128 "
                        "入总线缺口; eco92 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco91(self, a, p, actor):
        e = self.eco91
        if a == "eco91_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco91_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco91_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco91_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco91_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco91_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco91_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco91_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco91_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco91_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco91_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco91_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service91 action {a}")

    def _pricing128(self, a, p, actor):
        r = self.survival_review_oversight128
        if a == "p128_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p128_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p128_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p128_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p128_escalation_review_status":
            return r.escalation_review_status()
        if a == "p128_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p128_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p128_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p128_review_oversight_pack":
            return r.review_oversight_pack128(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p128_daily_pack":
            return r.daily_pack128(p["today"], p["month"])
        if a == "p128_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p128_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p128_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing128 action {a}")

    def _security97(self, a, p, actor):
        s = self.security97
        if a == "sec97_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec97_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec97_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec97_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec97_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec97_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec97_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security97 action {a}")
