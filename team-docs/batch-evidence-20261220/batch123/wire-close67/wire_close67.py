"""接线收口六十七 (batch123 逐线补位线): eco42/pricing69 入总线。

承 batch122 收口六十六(security49/pricing68 入总线, eco42
README 未齐诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch104 eco-service42 四十二层挂 eco_service 器官
  (base=收口六十四同一 eco41, 全代同账): 扫描监督复核
  (不洗白 late)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包
  (收口六十六时 README 未齐, 本轮补接)。
- batch123 pricing69 六十九代挂 pricing 器官
  (oversight=收口六十六同一 pricing68, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
security50 施工时未落盘(无目录), 本轮无新层可接,
security50_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十六; security 豁免前置策略闸, eco/pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch122/wire-close66", "batch104/eco-service42",
          "batch123/pricing69", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close66 import WireClose66, GAPS66        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing69 import SurvivalOversightReview69     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco42 = _cls("eco_service42", "EcoServiceClosure")
ECO42_ACTIONS = (
    "eco42_review_scan_supervision",
    "eco42_unreviewed_scan_supervisions",
    "eco42_supervise_dispute_review",
    "eco42_supervise_escalation_review",
    "eco42_supervise_extension_review",
    "eco42_review_amount_supervision",
    "eco42_review_handover_supervision",
    "eco42_capacity_budget", "eco42_closure_pack",
    "eco42_checkpoint", "eco42_audit_drain", "eco42_verify")
PRICING69_ACTIONS = (
    "p69_review_completion_oversight",
    "p69_completion_review_status",
    "p69_review_dispute_oversight",
    "p69_oversee_escalation_review",
    "p69_escalation_oversight_status",
    "p69_review_sla_oversight",
    "p69_review_extension_oversight",
    "p69_review_annual_oversight",
    "p69_oversight_review_pack", "p69_daily_pack",
    "p69_checkpoint", "p69_audit_drain", "p69_verify")
USER_OK67 = {("security", "closeout67_inventory"),
             ("eco_service", "eco42_unreviewed_scan_supervisions"),
             ("eco_service", "eco42_capacity_budget"),
             ("eco_service", "eco42_closure_pack"),
             ("pricing", "p69_completion_review_status"),
             ("pricing", "p69_escalation_oversight_status"),
             ("pricing", "p69_oversight_review_pack"),
             ("pricing", "p69_daily_pack")}
GAPS67 = ("政策真值未登记齐 enforce 默认关(承收口二至六十六)",
          "security50 落盘后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose67(WireClose66):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco42 = Eco42(base=self.eco41)
        self.survival_oversight_review69 = \
            SurvivalOversightReview69(
                oversight=self.survival_review_oversight68)

    def health(self):
        h = super().health()
        h["gen_close67_layers"] = ["eco-service42", "pricing69"]
        h["eco42_wired"] = True
        h["pricing69_wired"] = True
        h["security50_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" \
                    and action == "closeout67_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO42_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING69_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout67_inventory")
                or (organ == "eco_service"
                    and action in ECO42_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING69_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK67
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory67()
            if organ == "eco_service":
                return self._eco42(action, p, who["actor"])
            return self._pricing69(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory67(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close67_layers": h["gen_close67_layers"],
                "eco42_wired": True,
                "pricing69_wired": True,
                "security50_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS67) + list(GAPS66),
                "verdict": "待补",
                "note": "收口六十七清 eco42/pricing69 入总线"
                        "缺口; security50 未落盘诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco42(self, a, p, actor):
        e = self.eco42
        if a == "eco42_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco42_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco42_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco42_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco42_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco42_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco42_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco42_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco42_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco42_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco42_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco42_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service42 action {a}")

    def _pricing69(self, a, p, actor):
        r = self.survival_oversight_review69
        if a == "p69_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p69_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p69_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p69_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p69_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p69_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p69_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p69_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p69_oversight_review_pack":
            return r.oversight_review_pack69(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p69_daily_pack":
            return r.daily_pack69(p["today"], p["month"])
        if a == "p69_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p69_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p69_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing69 action {a}")
