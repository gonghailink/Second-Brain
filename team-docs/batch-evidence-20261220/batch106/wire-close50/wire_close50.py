"""接线收口五十 (batch106 逐线补位线): eco34/pricing52 入总线。

承 batch105 收口四十九(security40/pricing51 入总线, eco34 当时
未落盘诚实登记), 清此后已落盘未入总线真器官缺口, import 真器官
不重写:
- batch96 eco-service34 三十四层挂 eco_service 器官
  (base=收口四十八同一 eco33, 全代同一账本): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核(不开通
  不接支付不自动排班/认领)、收口包。
- batch106 pricing52 五十二代挂 pricing 器官
  (review=收口四十九同一 pricing51, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security41 尚未落盘, 本轮无 security 新层可接,
security41_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十九; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch105/wire-close49", "batch96/eco-service34",
          "batch106/pricing52", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close49 import WireClose49, GAPS49        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing52 import SurvivalReviewOversight52     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco34 = _cls("eco_service34", "EcoServiceClosure")
ECO34_ACTIONS = (
    "eco34_review_scan_supervision",
    "eco34_unreviewed_scan_supervisions",
    "eco34_supervise_dispute_review",
    "eco34_supervise_escalation_review",
    "eco34_supervise_extension_review",
    "eco34_review_amount_supervision",
    "eco34_review_handover_supervision",
    "eco34_capacity_budget", "eco34_closure_pack",
    "eco34_checkpoint", "eco34_audit_drain", "eco34_verify")
PRICING52_ACTIONS = (
    "p52_oversee_completion_review",
    "p52_completion_oversight_status",
    "p52_oversee_dispute_review",
    "p52_review_escalation_oversight",
    "p52_escalation_review_status",
    "p52_oversee_sla_review",
    "p52_oversee_extension_review",
    "p52_oversee_annual_review",
    "p52_review_oversight_pack", "p52_daily_pack",
    "p52_checkpoint", "p52_audit_drain", "p52_verify")
USER_OK50 = {("security", "closeout50_inventory"),
             ("eco_service", "eco34_unreviewed_scan_supervisions"),
             ("eco_service", "eco34_capacity_budget"),
             ("eco_service", "eco34_closure_pack"),
             ("pricing", "p52_completion_oversight_status"),
             ("pricing", "p52_escalation_review_status"),
             ("pricing", "p52_review_oversight_pack"),
             ("pricing", "p52_daily_pack")}
GAPS50 = ("security41 未落盘未接线, 待其交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至四十九)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose50(WireClose49):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco34 = Eco34(base=self.eco33)
        self.survival_review_oversight52 = \
            SurvivalReviewOversight52(
                review=self.survival_oversight_review51)

    def health(self):
        h = super().health()
        h["gen_close50_layers"] = ["eco-service34", "pricing52"]
        h["eco34_wired"] = True
        h["pricing52_wired"] = True
        h["security41_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout50_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO34_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING52_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout50_inventory")
                or (organ == "eco_service"
                    and action in ECO34_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING52_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK50
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory50()
            if organ == "eco_service":
                return self._eco34(action, p, who["actor"])
            return self._pricing52(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory50(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close50_layers": h["gen_close50_layers"],
                "eco34_wired": True,
                "pricing52_wired": True,
                "security41_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS50) + list(GAPS49),
                "verdict": "待补",
                "note": "收口五十清 eco34/pricing52 入总线"
                        "缺口; security41 未落盘未接诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco34(self, a, p, actor):
        e = self.eco34
        if a == "eco34_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco34_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco34_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco34_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco34_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco34_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco34_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco34_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco34_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco34_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco34_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco34_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service34 action {a}")

    def _pricing52(self, a, p, actor):
        r = self.survival_review_oversight52
        if a == "p52_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p52_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p52_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p52_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p52_escalation_review_status":
            return r.escalation_review_status()
        if a == "p52_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p52_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p52_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p52_review_oversight_pack":
            return r.review_oversight_pack52(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p52_daily_pack":
            return r.daily_pack52(p["today"], p["month"])
        if a == "p52_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p52_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p52_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing52 action {a}")
