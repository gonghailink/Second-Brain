"""接线收口三十六 (batch92 逐线补位线): security32/pricing38 入总线。

承 batch91 收口三十五(eco27/security31/pricing37 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch92 security32 三十二层挂 security 器官
  (sealed31=收口三十五同一 security31, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
- batch92 pricing38 三十八代挂 pricing 器官
  (oversight=收口三十五同一 pricing37, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
- eco-service28 尚未落盘, 本轮无 eco 新层可接,
  eco28_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十五; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch91/wire-close35", "batch92/pricing38",
          "batch92/security32", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close35 import WireClose35, GAPS35        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing38 import SurvivalReviewOversight38     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security32 = _cls("security32", "SecuritySealed")

_R = "_review" * 19
_RR = "_review" * 20
SEC32_ACTIONS = (
    "sec32_review_reverify_sealed_re" + _R,
    "sec32_review_disposition_sealed_re" + _R,
    "sec32_review_escalation_sealed_re" + _R,
    "sec32_review_handover_sealed_re" + _R,
    "sec32_sealed_re" + _RR + "_report",
    "sec32_checkpoint", "sec32_audit_drain")
PRICING38_ACTIONS = (
    "p38_oversee_completion_review",
    "p38_completion_oversight_status",
    "p38_oversee_dispute_review",
    "p38_review_escalation_oversight",
    "p38_escalation_review_status",
    "p38_oversee_sla_review",
    "p38_oversee_extension_review",
    "p38_oversee_annual_review",
    "p38_review_oversight_pack", "p38_daily_pack",
    "p38_checkpoint", "p38_audit_drain", "p38_verify")
USER_OK36 = {("security", "closeout36_inventory"),
             ("security", "sec32_sealed_re" + _RR + "_report"),
             ("pricing", "p38_completion_oversight_status"),
             ("pricing", "p38_escalation_review_status"),
             ("pricing", "p38_review_oversight_pack"),
             ("pricing", "p38_daily_pack")}
GAPS36 = ("eco-service28 未落盘未接线, 待交付下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至三十五)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose36(WireClose35):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security32 = Security32(sealed31=self.security31)
        self.survival_review_oversight38 = \
            SurvivalReviewOversight38(
                oversight=self.survival_oversight_review37)

    def health(self):
        h = super().health()
        h["gen_close36_layers"] = ["security32", "pricing38"]
        h["eco28_wired"] = False
        h["pricing38_wired"] = True
        h["security32_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout36_inventory"
                    or action in SEC32_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "pricing"
                    and action in PRICING38_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout36_inventory"
                         or action in SEC32_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING38_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK36
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout36_inventory":
                    return self._inventory36()
                return self._security32(action, p, who["actor"])
            return self._pricing38(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory36(self):
        h = self.health()
        report = getattr(
            self.security32,
            "sealed_re" + _RR + "_report")()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close36_layers": h["gen_close36_layers"],
                "eco28_wired": False,
                "pricing38_wired": True,
                "security32_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict": report["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS36) + list(GAPS35),
                "verdict": "待补",
                "note": "收口三十六清 security32/"
                        "pricing38 入总线缺口; eco28 未落盘"
                        "未接不冒充; cockpit 快照/"
                        "治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security32(self, a, p, actor):
        s = self.security32
        if a == "sec32_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec32_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec32_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec32_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec32_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec32_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec32_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security32 action {a}")

    def _pricing38(self, a, p, actor):
        r = self.survival_review_oversight38
        if a == "p38_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p38_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p38_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p38_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p38_escalation_review_status":
            return r.escalation_review_status()
        if a == "p38_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p38_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p38_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p38_review_oversight_pack":
            return r.review_oversight_pack38(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p38_daily_pack":
            return r.daily_pack38(p["today"], p["month"])
        if a == "p38_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p38_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p38_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing38 action {a}")
