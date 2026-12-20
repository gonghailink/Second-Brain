"""接线收口一二三 (batch179 逐线补位线): eco88/security94/pricing125 入总线。

承 batch178 收口一二二(eco87/security93/pricing124 入总线,
eco88/security94/pricing125 当时已落盘诚实未接), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch150 eco-service88 八十八层挂 eco_service 器官
  (base=收口一二二同一 eco87, 全代同账): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch154 security94 九十四层挂 security 器官
  (sealed93=收口一二二同一 security93, 全代同账, guard
  同一账本): 再验证/逾期处置/升级/交接封存再复核链、
  封存包无记录判待补, 封存链方法名代际计数 _R=81 实测。
- batch179 pricing125 一二五代挂 pricing 器官
  (oversight=收口一二二同一 pricing124, ops 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
历代 eco 错位核模块名(本线实查): 全 122 件 wire_close
文件逐件核 EcoN=_cls("eco_serviceM") 与 self.ecoN=EcoM
映射, 唯一错位为收口一二一 Eco86<-eco_service84
(batch177), 收口一二二已以真 eco_service86 重建纠偏;
其余各代映射逐数对平。eco 器官自身 90 件模块前代
导入亦逐件核: 仅 eco_service17 同时导入 15 与 16
(双导入, 非错位), 其余均为前一代。本代 eco86/87/88
模块名断言入测试, 防同病再发。
eco-service89/security95/pricing126 已落盘(其后各代
亦续落盘), eco89_wired=False 诚实登记不冒充, 待下轮
收口逐代补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一二二; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch178/wire-close122", "batch150/eco-service88",
          "batch154/security94", "batch179/pricing125",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close122 import WireClose122, GAPS122     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing125 import SurvivalOversightReview125   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco88 = _cls("eco_service88", "EcoServiceClosure")
Security94 = _cls("security94", "SecuritySealed")
_R = "_review" * 81
ECO88_ACTIONS = (
    "eco88_review_scan_supervision",
    "eco88_unreviewed_scan_supervisions",
    "eco88_supervise_dispute_review",
    "eco88_supervise_escalation_review",
    "eco88_supervise_extension_review",
    "eco88_review_amount_supervision",
    "eco88_review_handover_supervision",
    "eco88_capacity_budget", "eco88_closure_pack",
    "eco88_checkpoint", "eco88_audit_drain", "eco88_verify")
SEC94_ACTIONS = (
    "sec94_review_reverify_sealed_re" + _R,
    "sec94_review_disposition_sealed_re" + _R,
    "sec94_review_escalation_sealed_re" + _R,
    "sec94_review_handover_sealed_re" + _R,
    "sec94_sealed_re" + _R + "_report",
    "sec94_checkpoint", "sec94_audit_drain")
PRICING125_ACTIONS = (
    "p125_review_completion_oversight",
    "p125_completion_review_status",
    "p125_review_dispute_oversight",
    "p125_oversee_escalation_review",
    "p125_escalation_oversight_status",
    "p125_review_sla_oversight",
    "p125_review_extension_oversight",
    "p125_review_annual_oversight",
    "p125_oversight_review_pack", "p125_daily_pack",
    "p125_checkpoint", "p125_audit_drain", "p125_verify")
USER_OK123 = {("security", "closeout123_inventory"),
              ("security", "sec94_sealed_re" + _R + "_report"),
              ("eco_service", "eco88_unreviewed_scan_supervisions"),
              ("eco_service", "eco88_capacity_budget"),
              ("eco_service", "eco88_closure_pack"),
              ("pricing", "p125_completion_review_status"),
              ("pricing", "p125_escalation_oversight_status"),
              ("pricing", "p125_oversight_review_pack"),
              ("pricing", "p125_daily_pack")}
ECO_MODULE_AUDIT = (
    "历代 eco 模块名核查: wire_close 全 122 件唯一错位"
    "收口一二一 Eco86<-eco_service84, 一二二已纠偏; "
    "eco 器官 90 件前代导入仅 eco17 双导入 15+16 非错位")
GAPS123 = ("eco-service89/security95/pricing126 已落盘"
           "(其后各代续落盘), 待下轮收口逐代补接",
           "政策真值未登记齐 enforce 默认关(承收口二至一二二)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose123(WireClose122):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco88 = Eco88(base=self.eco87)
        self.security94 = Security94(sealed93=self.security93)
        self.survival_oversight_review125 = \
            SurvivalOversightReview125(
                oversight=self.survival_review_oversight124)

    def health(self):
        h = super().health()
        h["gen_close123_layers"] = ["eco88", "security94",
                                    "pricing125"]
        h["eco88_wired"] = True
        h["eco89_wired"] = False
        h["security94_wired"] = True
        h["pricing125_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout123_inventory"
                     or action in SEC94_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if ((organ == "eco_service"
                    and action in ECO88_ACTIONS)
                    or (organ == "pricing"
                        and action in PRICING125_ACTIONS)):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout123_inventory"
                      or action in SEC94_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO88_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING125_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK123
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout123_inventory":
                    return self._inventory123()
                return self._security94(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco88(action, p, who["actor"])
            return self._pricing125(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory123(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close123_layers": h["gen_close123_layers"],
                "eco88_wired": True,
                "eco89_wired": False,
                "security94_wired": True,
                "pricing125_wired": True,
                "eco_module_audit": ECO_MODULE_AUDIT,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS123) + list(GAPS122),
                "verdict": "待补",
                "note": "收口一二三清 eco88/security94/pricing125 "
                        "入总线缺口; eco89 已落盘待下轮"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco88(self, a, p, actor):
        e = self.eco88
        if a == "eco88_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco88_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco88_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco88_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco88_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco88_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco88_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco88_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco88_closure_pack":
            pack = max((getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack")),
                       key=lambda f: len(f.__name__))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco88_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco88_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco88_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service88 action {a}")

    def _pricing125(self, a, p, actor):
        r = self.survival_oversight_review125
        if a == "p125_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p125_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p125_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p125_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p125_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p125_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p125_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p125_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p125_oversight_review_pack":
            return r.oversight_review_pack125(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p125_daily_pack":
            return r.daily_pack125(p["today"], p["month"])
        if a == "p125_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p125_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p125_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing125 action {a}")

    def _security94(self, a, p, actor):
        s = self.security94
        if a == "sec94_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec94_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec94_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec94_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec94_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec94_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec94_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security94 action {a}")
