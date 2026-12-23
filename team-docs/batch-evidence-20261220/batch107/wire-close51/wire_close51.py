"""接线收口五十一 (batch107 逐线补位线): security41/eco35/pricing53 入总线。

承 batch106 收口五十(eco34/pricing52 入总线, security41 当时
未落盘诚实登记), 清此后已落盘未入总线真器官缺口, import 真器官
不重写:
- batch101 security41 四十一层挂 security 器官
  (sealed40=收口四十九同一 security40, guard 同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包无记录判待补。
- batch97 eco-service35 三十五层挂 eco_service 器官
  (base=收口五十同一 eco34, 全代同一账本): 扫描复核监督
  (late 不洗白)、争议/升级/延期监督复核(不转已核验
  amount=None was_overdue 留痕)、金额/交接复核监督(不开通
  不接支付不自动排班/认领)、收口包。
- batch107 pricing53 五十三代挂 pricing 器官
  (oversight=收口五十同一 pricing52, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至五十; security 豁免前置
策略闸承收口二, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch106/wire-close50", "batch101/security41",
          "batch97/eco-service35", "batch107/pricing53",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close50 import WireClose50, GAPS50        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing53 import SurvivalOversightReview53     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security41 = _cls("security41", "SecuritySealed")
Eco35 = _cls("eco_service35", "EcoServiceClosure")
_R = "_review" * 28
_RR = "_review" * 29
SEC41_ACTIONS = (
    "sec41_review_reverify_sealed_re" + _R,
    "sec41_review_disposition_sealed_re" + _R,
    "sec41_review_escalation_sealed_re" + _R,
    "sec41_review_handover_sealed_re" + _R,
    "sec41_sealed_re" + _RR + "_report",
    "sec41_checkpoint", "sec41_audit_drain")
ECO35_ACTIONS = (
    "eco35_supervise_scan_review",
    "eco35_unsupervised_scan_reviews",
    "eco35_review_dispute_supervision",
    "eco35_review_escalation_supervision",
    "eco35_review_extension_supervision",
    "eco35_supervise_amount_review",
    "eco35_supervise_handover_review",
    "eco35_capacity_budget", "eco35_closure_pack",
    "eco35_checkpoint", "eco35_audit_drain", "eco35_verify")
PRICING53_ACTIONS = (
    "p53_review_completion_oversight",
    "p53_completion_review_status",
    "p53_review_dispute_oversight",
    "p53_oversee_escalation_review",
    "p53_escalation_oversight_status",
    "p53_review_sla_oversight",
    "p53_review_extension_oversight",
    "p53_review_annual_oversight",
    "p53_oversight_review_pack", "p53_daily_pack",
    "p53_checkpoint", "p53_audit_drain", "p53_verify")
USER_OK51 = {("security", "closeout51_inventory"),
             ("security", "sec41_sealed_re" + _RR + "_report"),
             ("eco_service", "eco35_unsupervised_scan_reviews"),
             ("eco_service", "eco35_capacity_budget"),
             ("eco_service", "eco35_closure_pack"),
             ("pricing", "p53_completion_review_status"),
             ("pricing", "p53_escalation_oversight_status"),
             ("pricing", "p53_oversight_review_pack"),
             ("pricing", "p53_daily_pack")}
GAPS51 = ("政策真值未登记齐 enforce 默认关(承收口二至五十)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose51(WireClose50):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security41 = Security41(sealed40=self.security40)
        self.eco35 = Eco35(base=self.eco34)
        self.survival_oversight_review53 = \
            SurvivalOversightReview53(
                oversight=self.survival_review_oversight52)

    def health(self):
        h = super().health()
        h["gen_close51_layers"] = ["security41", "eco-service35",
                                   "pricing53"]
        h["security41_wired"] = True
        h["eco35_wired"] = True
        h["pricing53_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout51_inventory"
                     or action in SEC41_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "eco_service"
                    and action in ECO35_ACTIONS) or \
                    (organ == "pricing"
                     and action in PRICING53_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout51_inventory"
                         or action in SEC41_ACTIONS))
                or (organ == "eco_service"
                    and action in ECO35_ACTIONS)
                or (organ == "pricing"
                    and action in PRICING53_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK51
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout51_inventory":
                    return self._inventory51()
                return self._security41(action, p, who["actor"])
            if organ == "eco_service":
                return self._eco35(action, p, who["actor"])
            return self._pricing53(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory51(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close51_layers": h["gen_close51_layers"],
                "security41_wired": True,
                "eco35_wired": True,
                "pricing53_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS51) + list(GAPS50),
                "verdict": "待补",
                "note": "收口五十一清 security41/eco35/pricing53 "
                        "入总线缺口; cockpit 快照/治理/双账底稿"
                        "非器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _security41(self, a, p, actor):
        s = self.security41
        if a == "sec41_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec41_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec41_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec41_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec41_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec41_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec41_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security41 action {a}")

    def _eco35(self, a, p, actor):
        e = self.eco35
        if a == "eco35_supervise_scan_review":
            return e.supervise_scan_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco35_unsupervised_scan_reviews":
            return {"unsupervised":
                    e.unsupervised_scan_reviews()}
        if a == "eco35_review_dispute_supervision":
            return e.review_dispute_supervision(
                p["month"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco35_review_escalation_supervision":
            return e.review_escalation_supervision(
                p["proposal_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco35_review_extension_supervision":
            return e.review_extension_supervision(
                p["extension_id"], reviewer=actor,
                evidence_hash=p["evidence_hash"], now=p.get("now"))
        if a == "eco35_supervise_amount_review":
            return e.supervise_amount_review(
                p["decision_id"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco35_supervise_handover_review":
            return e.supervise_handover_review(
                p["index"], supervisor=actor,
                evidence_hash=p["evidence_hash"])
        if a == "eco35_capacity_budget":
            return e.capacity_budget(**(p.get("assumptions") or {}))
        if a == "eco35_closure_pack":
            pack = next(getattr(e, n) for n in dir(e)
                        if n.startswith("closure_")
                        and n.endswith("_pack"))
            return pack(
                now=p.get("now"),
                scan_interval_seconds=p.get("scan_interval_seconds"),
                handover_interval_seconds=p.get(
                    "handover_interval_seconds"))
        if a == "eco35_checkpoint":
            return {"checkpoint": e.checkpoint()}
        if a == "eco35_audit_drain":
            rows, cursor = e.drain_audit(cursor=p.get("cursor", 0))
            return {"rows": rows, "cursor": cursor}
        if a == "eco35_verify":
            return {"verify": e.verify_audit()}
        raise WireError(f"unknown eco-service35 action {a}")

    def _pricing53(self, a, p, actor):
        r = self.survival_oversight_review53
        if a == "p53_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p53_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p53_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p53_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p53_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p53_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p53_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p53_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p53_oversight_review_pack":
            return r.oversight_review_pack53(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p53_daily_pack":
            return r.daily_pack53(p["today"], p["month"])
        if a == "p53_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p53_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p53_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing53 action {a}")
