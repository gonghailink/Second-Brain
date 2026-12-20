"""接线收口八十八 (batch144 逐线补位线): eco53/pricing90 入总线。

承 batch143 收口八十七(security60/pricing89 入总线;
eco53 README 未齐诚实未接), 清此后已落盘未入总线
真器官缺口, import 真器官不重写:
- batch115 eco-service53 五十三层挂 eco_service 器官
  (base=收口八十六同一 eco52, 全代同账; 落盘齐、
  自身测试 12/12 后本轮补接): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch144 pricing90 九十代挂 pricing 器官
  (review=收口八十七同一 pricing89, ops 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security61 施工时未落盘(无目录), eco-service54
亦未落盘, security61_wired/eco54_wired=False 诚实
登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至八十七; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch143/wire-close87", "batch115/eco-service53",
          "batch144/pricing90", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close87 import WireClose87, GAPS87        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing90 import SurvivalReviewOversight90     # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco53 = _cls("eco_service53", "EcoServiceClosure")
ECO53_ACTIONS = (
    "eco53_supervise_scan_review",
    "eco53_unsupervised_scan_reviews",
    "eco53_review_dispute_supervision",
    "eco53_review_escalation_supervision",
    "eco53_review_extension_supervision",
    "eco53_supervise_amount_review",
    "eco53_supervise_handover_review",
    "eco53_capacity_budget", "eco53_closure_pack",
    "eco53_checkpoint", "eco53_audit_drain", "eco53_verify")
PRICING90_ACTIONS = (
    "p90_oversee_completion_review",
    "p90_completion_oversight_status",
    "p90_oversee_dispute_review",
    "p90_review_escalation_oversight",
    "p90_escalation_review_status",
    "p90_oversee_sla_review",
    "p90_oversee_extension_review",
    "p90_oversee_annual_review",
    "p90_review_oversight_pack", "p90_daily_pack",
    "p90_checkpoint", "p90_audit_drain", "p90_verify")
USER_OK88 = {("security", "closeout88_inventory"),
             ("eco_service", "eco53_unsupervised_scan_reviews"),
             ("eco_service", "eco53_capacity_budget"),
             ("eco_service", "eco53_closure_pack"),
             ("pricing", "p90_completion_oversight_status"),
             ("pricing", "p90_escalation_review_status"),
             ("pricing", "p90_review_oversight_pack"),
             ("pricing", "p90_daily_pack")}
GAPS88 = ("security61/eco-service54 未落盘未接, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至八十七)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose88(WireClose87):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco53 = Eco53(base=self.eco52)
        self.survival_review_oversight90 = \
            SurvivalReviewOversight90(
                review=self.survival_oversight_review89)

    def health(self):
        h = super().health()
        h["gen_close88_layers"] = ["eco-service53", "pricing90"]
        h["eco53_wired"] = True
        h["pricing90_wired"] = True
        h["security61_wired"] = False
        h["eco54_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout88_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO53_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING90_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and action == "closeout88_inventory")
                or (organ == "eco_service"
                    and action in ECO53_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING90_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK88
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory88()
            if organ == "eco_service":
                return self._eco53(action, p, who["actor"])
            return self._pricing90(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory88(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close88_layers": h["gen_close88_layers"],
                "eco53_wired": True,
                "pricing90_wired": True,
                "security61_wired": False,
                "eco54_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS88) + list(GAPS87),
                "verdict": "待补",
                "note": "收口八十八清 eco53/pricing90 "
                        "入总线缺口; security61/eco54 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _eco53(self, a, p, actor):
        e = self.eco53
        if a == "eco53_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco53_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco53_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco53_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco53_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco53_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco53_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco53_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco53_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco53_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco53_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco53_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service53 action {a}")

    def _pricing90(self, a, p, actor):
        r = self.survival_review_oversight90
        if a == "p90_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p90_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p90_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p90_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p90_escalation_review_status":
            return r.escalation_review_status()
        if a == "p90_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p90_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p90_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p90_review_oversight_pack":
            return r.review_oversight_pack90(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p90_daily_pack":
            return r.daily_pack90(p["today"], p["month"])
        if a == "p90_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p90_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p90_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing90 action {a}")
