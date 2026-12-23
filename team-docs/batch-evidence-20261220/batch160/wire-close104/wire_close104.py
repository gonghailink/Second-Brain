"""接线收口一零四 (batch160 逐线补位线): security75/pricing106 入总线。

承 batch159 收口一零三(eco69/security74/pricing105 入总线),
清此后已落盘未入总线真器官缺口, import 真器官不重写:
- batch135 security75 七十五层挂 security 器官
  (sealed74=收口一零三同一 security74, 全代同账, guard 同一
  账本; 自身测试 12/12 本席实跑): 再验证/逾期处置/升级/
  交接封存再复核链、封存包无记录判待补, 封存链方法名
  代际计数 _R=62 实测。
- batch160 pricing106 一零六代挂 pricing 器官
  (review=收口一零三同一 pricing105, ops 一本账; 自身测试
  12/12 本席实跑): 完成复核监督(late 不洗白)、争议复核
  监督(不转 confirmed)、升级监督复核、SLA/延期/年度复核
  监督、复核监督包, 空登记面判待补、金额建议明标。
eco-service70 施工时未落盘(终查无目录), eco70_wired=False
诚实登记不冒充, 待交付下轮收口补接。
cockpit 快照/治理/双账底稿非器官不入总线, 盘点诚实登记。
身份只来自令牌(payload 自报剥离); 秘钥扫描/幂等/
熔断/审计链承收口一至一零三; security 豁免前置策略
闸, eco/pricing 先过前置闸。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案,
钱/处罚永不 AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
for p in ("batch159/wire-close103", "batch135/security75",
          "batch160/pricing106", "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close103 import WireClose103, GAPS103     # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from pricing106 import SurvivalReviewOversight106   # noqa: E402
import importlib                                    # noqa: E402


def _cls(mod_name, prefix):
    mod = importlib.import_module(mod_name)
    names = [n for n in dir(mod) if n.startswith(prefix)]
    return getattr(mod, max(names, key=len))


Security75 = _cls("security75", "SecuritySealed")
_R = "_review" * 62
SEC75_ACTIONS = (
    "sec75_review_reverify_sealed_re" + _R,
    "sec75_review_disposition_sealed_re" + _R,
    "sec75_review_escalation_sealed_re" + _R,
    "sec75_review_handover_sealed_re" + _R,
    "sec75_sealed_re" + _R + "_report",
    "sec75_checkpoint", "sec75_audit_drain")
PRICING106_ACTIONS = (
    "p106_oversee_completion_review",
    "p106_completion_oversight_status",
    "p106_oversee_dispute_review",
    "p106_review_escalation_oversight",
    "p106_escalation_review_status",
    "p106_oversee_sla_review",
    "p106_oversee_extension_review",
    "p106_oversee_annual_review",
    "p106_review_oversight_pack", "p106_daily_pack",
    "p106_checkpoint", "p106_audit_drain", "p106_verify")
USER_OK104 = {("security", "closeout104_inventory"),
              ("security", "sec75_sealed_re" + _R + "_report"),
              ("pricing", "p106_completion_oversight_status"),
              ("pricing", "p106_escalation_review_status"),
              ("pricing", "p106_review_oversight_pack"),
              ("pricing", "p106_daily_pack")}
GAPS104 = ("eco-service70 未落盘未接, "
           "待交付下轮收口",
           "政策真值未登记齐 enforce 默认关(承收口二至一零三)",
           "扫描/交接/复核/监督/升级节律真挂载未接",
           "S/C/费率与三指标真值未登记, 金额建议非定案",
           "争议金额团队定案真值与支付施工属保留域",
           "真排班表/通知通道/发布真通道/切换真执行未接",
           "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
           "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
           "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
           "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose104(WireClose103):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security75 = Security75(sealed74=self.security74)
        self.survival_review_oversight106 = \
            SurvivalReviewOversight106(
                review=self.survival_oversight_review105)

    def health(self):
        h = super().health()
        h["gen_close104_layers"] = ["security75", "pricing106"]
        h["eco70_wired"] = False
        h["security75_wired"] = True
        h["pricing106_wired"] = True
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and \
                    (action == "closeout104_inventory"
                     or action in SEC75_ACTIONS):
                return self._handle_close3(envelope, organ, action)
            if (organ == "pricing"
                    and action in PRICING106_ACTIONS):
                denied = self._gate(envelope)
                if denied is not None:
                    return denied
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = ((organ == "security"
                 and (action == "closeout104_inventory"
                      or action in SEC75_ACTIONS))
                or (organ == "pricing"
                    and action in PRICING106_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK104
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if organ == "security":
                if action == "closeout104_inventory":
                    return self._inventory104()
                return self._security75(action, p, who["actor"])
            return self._pricing106(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory104(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close104_layers": h["gen_close104_layers"],
                "eco70_wired": False,
                "security75_wired": True,
                "pricing106_wired": True,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS104) + list(GAPS103),
                "verdict": "待补",
                "note": "收口一零四清 security75/pricing106 入总线缺口; "
                        "eco70 未落盘"
                        "诚实未接; cockpit 快照/治理/双账"
                        "底稿非器官未入总线, 已知待补不因接线"
                        "消失, 未部署"}

    def _pricing106(self, a, p, actor):
        r = self.survival_review_oversight106
        if a == "p106_oversee_completion_review":
            return r.oversee_completion_review(
                p["month"], p["task"], actor, p["evidence_hash"])
        if a == "p106_completion_oversight_status":
            return r.completion_oversight_status(p["month"])
        if a == "p106_oversee_dispute_review":
            return r.oversee_dispute_review(
                p["month"], actor, p["evidence_hash"])
        if a == "p106_review_escalation_oversight":
            return r.review_escalation_oversight(
                p["pid"], actor, p["evidence_hash"])
        if a == "p106_escalation_review_status":
            return r.escalation_review_status()
        if a == "p106_oversee_sla_review":
            return r.oversee_sla_review(actor, p["evidence_hash"])
        if a == "p106_oversee_extension_review":
            return r.oversee_extension_review(
                p["eid"], actor, p["evidence_hash"])
        if a == "p106_oversee_annual_review":
            return r.oversee_annual_review(
                actor, p["evidence_hash"])
        if a == "p106_review_oversight_pack":
            return r.review_oversight_pack106(
                p["today"], p["month"],
                runway_assumptions=p.get("runway_assumptions"))
        if a == "p106_daily_pack":
            return r.daily_pack106(p["today"], p["month"])
        if a == "p106_checkpoint":
            return {"checkpoint": r.checkpoint()}
        if a == "p106_audit_drain":
            return r.audit_drain(cursor=p.get("cursor", 0))
        if a == "p106_verify":
            return {"verify": r.verify_audit()}
        raise WireError(f"unknown pricing106 action {a}")

    def _security75(self, a, p, actor):
        s = self.security75
        if a == "sec75_review_reverify_sealed_re" + _R:
            return getattr(s, "review_reverify_sealed_re" + _R)(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec75_review_disposition_sealed_re" + _R:
            return getattr(s, "review_disposition_sealed_re" + _R)(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec75_review_escalation_sealed_re" + _R:
            return getattr(s, "review_escalation_sealed_re" + _R)(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec75_review_handover_sealed_re" + _R:
            return getattr(s, "review_handover_sealed_re" + _R)(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec75_sealed_re" + _R + "_report":
            return getattr(s, "sealed_re" + _R + "_report")(
                interval_days=p.get("interval_days"))
        if a == "sec75_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec75_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security75 action {a}")
