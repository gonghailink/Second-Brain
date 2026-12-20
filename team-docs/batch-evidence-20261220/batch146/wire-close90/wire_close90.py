"""接线收口九十 (batch146 逐线补位线): eco54/pricing92 入总线。

承 batch145 收口八十九(security61/pricing91 入总线;
eco54 README 未齐诚实未接), 清此后已落盘未入总线
真器官缺口, import 真器官不重写:
- batch116 eco-service54 五十四层挂 eco_service 器官
  (base=收口八十八同一 eco53, 全代同账; 落盘齐、
  自身测试 12/12 后本轮补接): 扫描监督复核
  (late 不洗白)、争议/升级/延期复核监督(不转已核验
  amount=None was_overdue 留痕)、金额/交接监督复核
  (不开通不接支付不自动排班/认领)、收口包。
- batch146 pricing92 九十二代挂 pricing 器官
  (review=收口八十九同一 pricing91, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security62/eco-service55 施工时未落盘(无目录),
security62_wired/eco55_wired=False 诚实登记不冒充,
待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十九; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch145/wire-close89", "batch116/eco-service54",
          "batch146/pricing92", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close89 import WireClose89, GAPS89        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing92 import SurvivalReviewOversight92     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco54 = _cls("eco_service54", "EcoServiceClosure")
ECO54_ACTIONS = (
    "eco54_review_scan_supervision",
    "eco54_unreviewed_scan_supervisions",
    "eco54_supervise_dispute_review",
    "eco54_supervise_escalation_review",
    "eco54_supervise_extension_review",
    "eco54_review_amount_supervision",
    "eco54_review_handover_supervision",
    "eco54_capacity_budget", "eco54_closure_pack",
    "eco54_checkpoint", "eco54_audit_drain", "eco54_verify")
PRICING92_ACTIONS = (
    "p92_oversee_completion_review",
    "p92_completion_oversight_status",
    "p92_oversee_dispute_review",
    "p92_review_escalation_oversight",
    "p92_escalation_review_status",
    "p92_oversee_sla_review",
    "p92_oversee_extension_review",
    "p92_oversee_annual_review",
    "p92_review_oversight_pack", "p92_daily_pack",
    "p92_checkpoint", "p92_audit_drain", "p92_verify")
USER_OK90 = {("security", "closeout90_inventory"),
             ("eco_service", "eco54_unreviewed_scan_supervisions"),
             ("eco_service", "eco54_capacity_budget"),
             ("eco_service", "eco54_closure_pack"),
             ("pricing", "p92_completion_oversight_status"),
             ("pricing", "p92_escalation_review_status"),
             ("pricing", "p92_review_oversight_pack"),
             ("pricing", "p92_daily_pack")}
GAPS90 = ("security62/eco-service55 未落盘未接, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十九)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose90(WireClose89):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco54 = Eco54(base=self.eco53)
        self.survival_review_oversight92 = \
            SurvivalReviewOversight92(
                review=self.survival_oversight_review91)

    def health(self):
        h = super().health()
        h["gen_close90_layers"] = ["eco-service54", "pricing92"]
        h["eco54_wired"] = True
        h["pricing92_wired"] = True
        h["security62_wired"] = False
        h["eco55_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout90_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO54_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING92_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout90_inventory")
                or (organ == "eco_service"
                    and action in ECO54_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING92_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK90
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory90()
            if organ == "eco_service":
                return self._eco54(action, p, who["actor"])
            return self._pricing92(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory90(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close90_layers": h["gen_close90_layers"],
                "eco54_wired": True,
                "pricing92_wired": True,
                "security62_wired": False,
                "eco55_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS90) + list(GAPS89),
                "verdict": "待补",
                "note": "收口九十清 eco54/pricing92 "
                        "入总线缺口; security62/eco55 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco54(self, a, p, actor):
        e = self.eco54
        if a == "eco54_review_scan_supervision":
            return e.review_scan_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco54_unreviewed_scan_supervisions":
            return {"unreviewed":
                    e.unreviewed_scan_supervisions()}
        if a == "eco54_supervise_dispute_review":
            return e.supervise_dispute_review(
                p["month"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco54_supervise_escalation_review":
            return e.supervise_escalation_review(
                p["proposal_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco54_supervise_extension_review":
            return e.supervise_extension_review(
                p["extension_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco54_review_amount_supervision":
            return e.review_amount_supervision(
                p["decision_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco54_review_handover_supervision":
            return e.review_handover_supervision(
                p["index"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco54_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco54_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco54_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco54_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco54_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service54 action {a}")

    def _pricing92(self, a, p, actor):
        r = self.survival_review_oversight92
        if a == "p92_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p92_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p92_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p92_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p92_escalation_review_status":
            return r.escalation_review_status()
        if a == "p92_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p92_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p92_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p92_review_oversight_pack":
            return r.review_oversight_pack92(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p92_daily_pack":
            return r.daily_pack92(p["today"], p["month"])
        if a == "p92_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p92_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p92_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing92 action {a}")
