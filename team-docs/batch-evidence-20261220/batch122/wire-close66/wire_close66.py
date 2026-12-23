"""接线收口六十六 (batch122 逐线补位线): security49/pricing68 入总线。

承 batch121 收口六十五(pricing67 入总线, eco42 未落盘/
security49 未齐诚实登记), 清此后已落盘未入总线真器官
缺口, import 真器官不重写:
- batch109 security49 四十九层挂 security 器官
  (sealed48=收口六十四同一 security48, 全代同账):
  再验证/逾期处置/升级/交接封存再复核链、封存包
  无记录判待补(收口六十五时测试/README 未齐, 本轮补接;
  封存链方法名代际计数 _R=36 实测)。
- batch122 pricing68 六十八代挂 pricing 器官
  (review=收口六十五同一 pricing67, ops/gov 一本账):
  完成复核监督(late 不洗白)、争议复核监督(不转
  confirmed)、升级监督复核、SLA/延期/年度复核监督、
  复核监督包, 空登记面判待补、金额建议明标。
eco-service42 施工时主文件+测试落盘、README 未齐,
本轮不接半成品, eco42_wired=False 诚实登记不冒充,
待其交付下轮收口。
cockpit 快照/治理/双账底稿非器官不入总线。身份只来自
令牌(payload 自报剥离); 秘钥扫描/幂等/熔断/审计链承
收口一至六十五; security 豁免前置策略闸, pricing
先过前置闸。恢复不走总线。本地样机未部署, 未接生产
总线; 金额建议非定案, 钱/处罚永不 AI 终裁, 正文不入账。
"""
import importlib
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch121/wire-close65", "batch109/security49",
          "batch122/pricing68", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close65 import WireClose65, GAPS65        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing68 import SurvivalReviewOversight68     # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security49 = _cls("security49", "SecuritySealed")
_R = "_review" * 36
SEC49_ACTIONS = (
    "sec49_review_reverify_sealed_re" + _R,
    "sec49_review_disposition_sealed_re" + _R,
    "sec49_review_escalation_sealed_re" + _R,
    "sec49_review_handover_sealed_re" + _R,
    "sec49_sealed_re" + _R + "_report",
    "sec49_checkpoint", "sec49_audit_drain")
PRICING68_ACTIONS = (
    "p68_oversee_completion_review",
    "p68_completion_oversight_status",
    "p68_oversee_dispute_review",
    "p68_review_escalation_oversight",
    "p68_escalation_review_status",
    "p68_oversee_sla_review",
    "p68_oversee_extension_review",
    "p68_oversee_annual_review",
    "p68_review_oversight_pack", "p68_daily_pack",
    "p68_checkpoint", "p68_audit_drain", "p68_verify")
USER_OK66 = {("security", "closeout66_inventory"),
             ("security", "sec49_sealed_re" + _R + "_report"),
             ("pricing", "p68_completion_oversight_status"),
             ("pricing", "p68_escalation_review_status"),
             ("pricing", "p68_review_oversight_pack"),
             ("pricing", "p68_daily_pack")}
GAPS66 = ("政策真值未登记齐 enforce 默认关(承收口二至六十五)",
          "eco-service42 README 齐后接线",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose66(WireClose65):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security49 = Security49(sealed48=self.security48)
        self.survival_review_oversight68 = \
            SurvivalReviewOversight68(
                review=self.survival_oversight_review67)

    def health(self):
        h = super().health()
        h["gen_close66_layers"] = ["security49", "pricing68"]
        h["security49_wired"] = True
        h["pricing68_wired"] = True
        h["eco42_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout66_inventory"
                    or action in SEC49_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if organ == "pricing" \
                    and action in PRICING68_ACTIONS:
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout66_inventory"
                      or action in SEC49_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING68_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK66
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout66_inventory":
                    return self._inventory66()
                return self._security49(action, p, who["actor"])
            return self._pricing68(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory66(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close66_layers": h["gen_close66_layers"],
                "security49_wired": True,
                "pricing68_wired": True,
                "eco42_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS66) + list(GAPS65),
                "verdict": "待补",
                "note": "收口六十六清 security49/pricing68 "
                        "入总线缺口; eco42 README 未齐诚实登记; "
                        "cockpit 快照/治理/双账底稿非器官未入"
                        "总线, 已知待补不因接线消失, 未部署"}

    def _security49(self, a, p, actor):
        s = self.security49
        if a == "sec49_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec49_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec49_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec49_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec49_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec49_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec49_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security49 action {a}")

    def _pricing68(self, a, p, actor):
        r = self.survival_review_oversight68
        if a == "p68_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p68_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p68_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p68_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p68_escalation_review_status":
            return r.escalation_review_status()
        if a == "p68_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p68_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p68_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p68_review_oversight_pack":
            return r.review_oversight_pack68(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p68_daily_pack":
            return r.daily_pack68(p["today"], p["month"])
        if a == "p68_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p68_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p68_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing68 action {a}")
