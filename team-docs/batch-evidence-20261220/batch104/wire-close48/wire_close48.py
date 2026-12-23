"""接线收口四十八 (batch104 逐线补位线): eco33/pricing50 入总线。

承 batch103 收口四十七(eco32/pricing49/security39 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch95 eco-service33 三十三层挂 eco_service 器官
  (base=收口四十七同一 eco32, 全代同一账本): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督
  (不开通不接支付不自动排班/认领)、收口包。
- batch104 pricing50 五十代挂 pricing 器官
  (review=收口四十七同一 pricing49, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
security40 仅主文件落盘、测试/README 未落盘, 本轮无 security
新层可接, security40_wired=False 诚实登记不冒充。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至四十七; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch103/wire-close47", "batch95/eco-service33",
          "batch104/pricing50", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close47 import WireClose47, GAPS47        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing50 import SurvivalReviewOversight50     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Eco33 = _cls("eco_service33", "EcoServiceClosure")
ECO33_ACTIONS = (
    "eco33_supervise_scan_review",
    "eco33_unsupervised_scan_reviews",
    "eco33_review_dispute_supervision",
    "eco33_review_escalation_supervision",
    "eco33_review_extension_supervision",
    "eco33_supervise_amount_review",
    "eco33_supervise_handover_review",
    "eco33_capacity_budget", "eco33_closure_pack",
    "eco33_checkpoint", "eco33_audit_drain", "eco33_verify")
PRICING50_ACTIONS = (
    "p50_oversee_completion_review",
    "p50_completion_oversight_status",
    "p50_oversee_dispute_review",
    "p50_review_escalation_oversight",
    "p50_escalation_review_status",
    "p50_oversee_sla_review",
    "p50_oversee_extension_review",
    "p50_oversee_annual_review",
    "p50_review_oversight_pack", "p50_daily_pack",
    "p50_checkpoint", "p50_audit_drain", "p50_verify")
USER_OK48 = {("security", "closeout48_inventory"),
             ("eco_service", "eco33_unsupervised_scan_reviews"),
             ("eco_service", "eco33_capacity_budget"),
             ("eco_service", "eco33_closure_pack"),
             ("pricing", "p50_completion_oversight_status"),
             ("pricing", "p50_escalation_review_status"),
             ("pricing", "p50_review_oversight_pack"),
             ("pricing", "p50_daily_pack")}
GAPS48 = ("security40 测试/README 未落盘未接线, 待其交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至四十七)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose48(WireClose47):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.eco33 = Eco33(base=self.eco32)
        self.survival_review_oversight50 = \
            SurvivalReviewOversight50(
                review=self.survival_oversight_review49)

    def health(self):
        h = super().health()
        h["gen_close48_layers"] = ["eco-service33", "pricing50"]
        h["eco33_wired"] = True
        h["pricing50_wired"] = True
        h["security40_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    action == "closeout48_inventory":
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO33_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING50_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and action == "closeout48_inventory")
                or (organ == "eco_service"
                    and action in ECO33_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING50_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK48
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                return self._inventory48()
            if organ == "eco_service":
                return self._eco33(action, p, who["actor"])
            return self._pricing50(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory48(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close48_layers": h["gen_close48_layers"],
                "eco33_wired": True,
                "pricing50_wired": True,
                "security40_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS48) + list(GAPS47),
                "verdict": "待补",
                "note": "收口四十八清 eco33/pricing50 入总线"
                        "缺口; security40 未齐未接诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _eco33(self, a, p, actor):
        e = self.eco33
        if a == "eco33_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco33_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco33_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco33_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco33_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco33_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco33_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco33_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco33_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco33_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco33_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco33_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service33 action {a}")

    def _pricing50(self, a, p, actor):
        r = self.survival_review_oversight50
        if a == "p50_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p50_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p50_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p50_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p50_escalation_review_status":
            return r.escalation_review_status()
        if a == "p50_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p50_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p50_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p50_review_oversight_pack":
            return r.review_oversight_pack50(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p50_daily_pack":
            return r.daily_pack50(p["today"], p["month"])
        if a == "p50_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p50_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p50_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing50 action {a}")
