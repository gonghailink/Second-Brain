"""接线收口一二四 (batch180 逐线补位线): eco89/security95/pricing126 入总线。

承 batch179 收口一二三(eco88/security94/pricing125 入总线,
eco89/security95/pricing126 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch151 eco-service89 八十九层挂 eco_service 器官
  (base=收口一二三同一 eco88, 全代同账): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch155 security95 九十五层挂 security 器官
  (sealed94=收口一二三同一 security94, 全代同账, guard
  同一账本): 再验证/逾期处置/升级/交接封存再复核链、
  封存包无记录判待补, 封存链方法名代际计数 _R=82 实测。
- batch180 pricing126 一二六代挂 pricing 器官
  (review=收口一二三同一 pricing125, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
历代 eco 错位核查承收口一二三结论: 唯一错位收口一二一
Eco86<-eco_service84, 一二二已纠偏; 本代 eco87/88/89
模块名断言入测试, 防同病再发。
eco-service90/security96/pricing127 已落盘(其后各代
亦续落盘), eco90_wired=False 诚实登记不冒充, 待下轮
收口逐代补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一二三; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch179/wire-close123", "batch151/eco-service89",
          "batch155/security95", "batch180/pricing126",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close123 import WireClose123, GAPS123     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing126 import SurvivalReviewOversight126   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco89 = _cls("eco_service89", "EcoServiceClosure")
Security95 = _cls("security95", "SecuritySealed")
_R = "_review" * 82
ECO89_ACTIONS = (
    "eco89_supervise_scan_review",
    "eco89_unsupervised_scan_reviews",
    "eco89_review_dispute_supervision",
    "eco89_review_escalation_supervision",
    "eco89_review_extension_supervision",
    "eco89_supervise_amount_review",
    "eco89_supervise_handover_review",
    "eco89_capacity_budget", "eco89_closure_pack",
    "eco89_checkpoint", "eco89_audit_drain", "eco89_verify")
SEC95_ACTIONS = (
    "sec95_review_reverify_sealed_re" + _R,
    "sec95_review_disposition_sealed_re" + _R,
    "sec95_review_escalation_sealed_re" + _R,
    "sec95_review_handover_sealed_re" + _R,
    "sec95_sealed_re" + _R + "_report",
    "sec95_checkpoint", "sec95_audit_drain")
PRICING126_ACTIONS = (
    "p126_oversee_completion_review",
    "p126_completion_oversight_status",
    "p126_oversee_dispute_review",
    "p126_review_escalation_oversight",
    "p126_escalation_review_status",
    "p126_oversee_sla_review",
    "p126_oversee_extension_review",
    "p126_oversee_annual_review",
    "p126_review_oversight_pack", "p126_daily_pack",
    "p126_checkpoint", "p126_audit_drain", "p126_verify")
USER_OK124 = {("security", "closeout124_inventory"),
              ("security", "sec95_sealed_re" + _R + "_report"),
              ("eco_service", "eco89_unsupervised_scan_reviews"),
              ("eco_service", "eco89_capacity_budget"),
              ("eco_service", "eco89_closure_pack"),
              ("pricing", "p126_completion_oversight_status"),
              ("pricing", "p126_escalation_review_status"),
              ("pricing", "p126_review_oversight_pack"),
              ("pricing", "p126_daily_pack")}
ECO_MODULE_AUDIT = (
    "历代 eco 模块名核查: wire_close 全 122 件唯一错位"
    "收口一二一 Eco86<-eco_service84, 一二二已纠偏; "
    "eco 器官 90 件前代导入仅 eco17 双导入 15+16 非错位")
GAPS124 = ("eco-service90/security96/pricing127 已落盘"
           "(其后各代续落盘), 待下轮收口逐代补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一二三)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose124(WireClose123):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco89 = Eco89(base=self.eco88)
        self.security95 = Security95(sealed94=self.security94)
        self.survival_review_oversight126 = \
            SurvivalReviewOversight126(
                review=self.survival_oversight_review125)

    def health(self):
        h = super().health()
        h["gen_close124_layers"] = ["eco89", "security95",
                                    "pricing126"]
        h["eco89_wired"] = True
        h["eco90_wired"] = False
        h["security95_wired"] = True
        h["pricing126_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout124_inventory"
                     or action in SEC95_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO89_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING126_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout124_inventory"
                      or action in SEC95_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO89_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING126_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK124
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout124_inventory":
                    return self._inventory124()
                return self._security95(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco89(action, p, who["actor"])
            return self._pricing126(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory124(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close124_layers": h["gen_close124_layers"],
                "eco89_wired": True,
                "eco90_wired": False,
                "security95_wired": True,
                "pricing126_wired": True,
                "eco_module_audit": ECO_MODULE_AUDIT,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS124) + list(GAPS123),
                "verdict": "待补",
                "note": "收口一二四清 eco89/security95/pricing126 "
                        "入总线缺口; eco90 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco89(self, a, p, actor):
        e = self.eco89
        if a == "eco89_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco89_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco89_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco89_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco89_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco89_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco89_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco89_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco89_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco89_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco89_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco89_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service89 action {a}")

    def _pricing126(self, a, p, actor):
        r = self.survival_review_oversight126
        if a == "p126_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p126_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p126_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p126_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p126_escalation_review_status":
            return r.escalation_review_status()
        if a == "p126_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p126_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p126_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p126_review_oversight_pack":
            return r.review_oversight_pack126(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p126_daily_pack":
            return r.daily_pack126(p["today"], p["month"])
        if a == "p126_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p126_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p126_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing126 action {a}")

    def _security95(self, a, p, actor):
        s = self.security95
        if a == "sec95_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec95_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec95_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec95_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec95_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec95_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec95_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security95 action {a}")
