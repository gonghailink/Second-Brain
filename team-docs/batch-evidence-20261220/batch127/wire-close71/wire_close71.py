"""接线收口七十一 (batch127 逐线补位线): security51/pricing73 入总线。

承 batch126 收口七十(eco43/pricing72 入总线, security51
未落盘诚实登记), 清此后已落盘未入总线真器官缺口,
import 真器官不重写:
- batch111 security51 五十一层挂 security 器官
  (sealed50=收口六十九同一 security50, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补(收口七十时未落盘, 本轮补接;
  封存链方法名代际计数 _R=38 实测)。
- batch127 pricing73 七十三代挂 pricing 器官
  (oversight=收口七十同一 pricing72, ops/gov 一本账):
  完成监督复核(late 不洗白)、争议监督复核(不转
  confirmed)、升级复核监督、SLA/延期/年度监督复核、
  监督复核包, 空登记面判待补、金额建议明标。
eco-service44 施工时未落盘(无目录), 本轮无新层可接,
eco44_wired=False 诚实登记不冒充, 待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至七十; security 豁免前置策略闸, pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch126/wire-close70", "batch111/security51",
          "batch127/pricing73", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close70 import WireClose70, GAPS70        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing73 import SurvivalOversightReview73     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security51 = _cls("security51", "SecuritySealed")
_R = "_review" * 38
SEC51_ACTIONS = (
    "sec51_review_reverify_sealed_re" + _R,
    "sec51_review_disposition_sealed_re" + _R,
    "sec51_review_escalation_sealed_re" + _R,
    "sec51_review_handover_sealed_re" + _R,
    "sec51_sealed_re" + _R + "_report",
    "sec51_checkpoint", "sec51_audit_drain")
PRICING73_ACTIONS = (
    "p73_review_completion_oversight",
    "p73_completion_review_status",
    "p73_review_dispute_oversight",
    "p73_oversee_escalation_review",
    "p73_escalation_oversight_status",
    "p73_review_sla_oversight",
    "p73_review_extension_oversight",
    "p73_review_annual_oversight",
    "p73_oversight_review_pack", "p73_daily_pack",
    "p73_checkpoint", "p73_audit_drain", "p73_verify")
USER_OK71 = {("security", "closeout71_inventory"),
             ("security", "sec51_sealed_re" + _R + "_report"),
             ("pricing", "p73_completion_review_status"),
             ("pricing", "p73_escalation_oversight_status"),
             ("pricing", "p73_oversight_review_pack"),
             ("pricing", "p73_daily_pack")}
GAPS71 = ("政策真值未登记齐 enforce 默认关(承收口二至七十)",
          "eco-service44 落盘后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose71(WireClose70):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security51 = Security51(sealed50=self.security50)
        self.survival_oversight_review73 = \
            SurvivalOversightReview73(
                oversight=self.survival_review_oversight72)

    def health(self):
        h = super().health()
        h["gen_close71_layers"] = ["security51", "pricing73"]
        h["security51_wired"] = True
        h["pricing73_wired"] = True
        h["eco44_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout71_inventory"
                    or action in SEC51_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING73_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout71_inventory"
                      or action in SEC51_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING73_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK71
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout71_inventory":
                    return self._inventory71()
                return self._security51(action, p, who["actor"])
            return self._pricing73(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory71(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close71_layers": h["gen_close71_layers"],
                "security51_wired": True,
                "pricing73_wired": True,
                "eco44_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS71) + list(GAPS70),
                "verdict": "待补",
                "note": "收口七十一清 security51/pricing73 "
                        "入总线缺口; eco44 未落盘诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security51(self, a, p, actor):
        s = self.security51
        if a == "sec51_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec51_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec51_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec51_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec51_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec51_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec51_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security51 action {a}")

    def _pricing73(self, a, p, actor):
        r = self.survival_oversight_review73
        if a == "p73_review_completion_oversight":
            return r.review_completion_oversight(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p73_completion_review_status":
            return r.completion_review_status(p["month"])
        if a == "p73_review_dispute_oversight":
            return r.review_dispute_oversight(
                p["month"], actor, p["evidence_hash"])
        if a == "p73_oversee_escalation_review":
            return r.oversee_escalation_review(
                p["pid"], actor, p["evidence_hash"])
        if a == "p73_escalation_oversight_status":
            return r.escalation_oversight_status()
        if a == "p73_review_sla_oversight":
            return r.review_sla_oversight(actor, p["evidence_hash"])
        if a == "p73_review_extension_oversight":
            return r.review_extension_oversight(
                p["eid"], actor, p["evidence_hash"])
        if a == "p73_review_annual_oversight":
            return r.review_annual_oversight(
                actor, p["evidence_hash"])
        if a == "p73_oversight_review_pack":
            return r.oversight_review_pack73(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p73_daily_pack":
            return r.daily_pack73(p["today"], p["month"])
        if a == "p73_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p73_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p73_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing73 action {a}")
