"""接线收口三十九 (batch95 逐线补位线): security35/pricing41 入总线。

承 batch94 收口三十八(eco28/security34/pricing40 入总线), 清此后
已落盘未入总线真器官缺口, import 真器官不重写:
- batch95 security35 三十五层挂 security 器官
  (sealed34=收口三十八同一 security34, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  (无记录判待补)。
- batch95 pricing41 四十一代挂 pricing 器官
  (oversight=收口三十八同一 pricing40, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service29 仅主文件落盘、测试/README 未落盘, 本轮无 eco
新层可接, eco29_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(监督/复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至三十八; security 豁免前置
策略闸承收口二, pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch94/wire-close38", "batch95/pricing41",
          "batch95/security35", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close38 import WireClose38, GAPS38        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing41 import SurvivalOversightReview41     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security35 = _cls("security35", "SecuritySealed")

_R = "_review" * 22
_RR = "_review" * 23
SEC35_ACTIONS = (
    "sec35_review_reverify_sealed_re" + _R,
    "sec35_review_disposition_sealed_re" + _R,
    "sec35_review_escalation_sealed_re" + _R,
    "sec35_review_handover_sealed_re" + _R,
    "sec35_sealed_re" + _RR + "_report",
    "sec35_checkpoint", "sec35_audit_drain")
PRICING41_ACTIONS = (
    "p41_review_completion_oversight",
    "p41_completion_review_status",
    "p41_review_dispute_oversight",
    "p41_oversee_escalation_review",
    "p41_escalation_oversight_status",
    "p41_review_sla_oversight",
    "p41_review_extension_oversight",
    "p41_review_annual_oversight",
    "p41_oversight_review_pack", "p41_daily_pack",
    "p41_checkpoint", "p41_audit_drain", "p41_verify")
USER_OK39 = {("security", "closeout39_inventory"),
             ("security", "sec35_sealed_re" + _RR + "_report"),
             ("pricing", "p41_completion_review_status"),
             ("pricing", "p41_escalation_oversight_status"),
             ("pricing", "p41_oversight_review_pack"),
             ("pricing", "p41_daily_pack")}
GAPS39 = ("eco-service29 测试/README 未落盘未接线",
          "政策真值未登记齐 enforce 默认关(承收口二至三十八)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose39(WireClose38):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security35 = Security35(sealed34=self.security34)
        self.survival_oversight_review41 = \
            SurvivalOversightReview41(
                oversight=self.survival_review_oversight40)

    def health(self):
        h = super().health()
        h["gen_close39_layers"] = ["security35", "pricing41"]
        h["eco29_wired"] = False
        h["pricing41_wired"] = True
        h["security35_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout39_inventory"
                    or action in SEC35_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" and action in PRICING41_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                    and (action == "closeout39_inventory"
                         or action in SEC35_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING41_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK39
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout39_inventory":
                    return self._inventory39()
                return self._security35(action, p, who["actor"])
            return self._pricing41(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory39(self):
        h = self.health()
        report = getattr(
            self.security35,
            "sealed_re" + _RR + "_report")()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close39_layers": h["gen_close39_layers"],
                "eco29_wired": False,
                "pricing41_wired": True,
                "security35_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "sealed_report_verdict": report["verdict"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS39) + list(GAPS38),
                "verdict": "待补",
                "note": "收口三十九清 security35/pricing41 "
                        "入总线缺口; eco29 测试/README 未落盘"
                        "未接; cockpit 快照/治理/双账底稿非"
                        "器官未入总线, 已知待补不因接线消失, "
                        "未部署"}

    def _security35(self, a, p, actor):
        s = self.security35
        if a == "sec35_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec35_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec35_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec35_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec35_sealed_re" + _RR + "_report":
            return getattr(s, "sealed_re" + _RR + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec35_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec35_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security35 action {a}")

    def _pricing41(self, a, p, actor):
        r = self.survival_oversight_review41
        if a == "p41_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p41_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p41_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p41_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p41_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p41_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p41_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p41_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p41_oversight_review_pack":
            return r.oversight_review_pack41(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p41_daily_pack":
            return r.daily_pack41(p["today"], p["month"])
        if a == "p41_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p41_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p41_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing41 action {a}")
