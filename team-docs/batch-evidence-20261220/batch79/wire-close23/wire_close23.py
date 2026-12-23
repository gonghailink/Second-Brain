"""接线收口二十三 (batch79 逐线补位线): security19 入总线。

承 batch78 收口二十二(eco17/security18b/pricing25 入总线), 清此后
已落盘未入总线真器官缺口:
- batch78 security19 十九层挂 security 器官
  (SecuritySealedReReviewReviewReviewReviewReviewReviewReview
  sealed18b=收口二十二同一 security18b, 全代同一账本):
  再验证/逾期处置/升级/交接封存再复核复核复核复核复核复核、
  封存包(无记录判待补)。
诚实登记: batch78 eco-service18 本线开工时目录为空、在制未落盘,
eco18_wired=False, 不冒充已接, 待下轮收口; pricing25 test 已于
batch78 落盘(收口二十二时仅主文件), 其自身测试归其线回报。
cockpit 快照/治理/双账/夜交接底稿非器官不入总线。
身份只来自令牌(复核人一律令牌 actor, payload 自报剥离);
秘钥扫描/幂等/熔断/审计链承收口一至二十二; security 豁免前置
策略闸承收口二。恢复不走总线。
本地样机未部署, 未接生产总线; 金额建议非定案, 钱/处罚永不
AI 终裁, 正文不入账。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch78/wire-close22", "batch78/security19",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close22 import WireClose22, GAPS22        # noqa: E402
from mother_wire2 import WireError                  # noqa: E402
from security19 import (                            # noqa: E402
    SecuritySealedReReviewReviewReviewReviewReviewReviewReview)

SEC19_ACTIONS = (
    "sec19_review_reverify_sealed_re_review_review_review_review_review_review",
    "sec19_review_disposition_sealed_re_review_review_review_review_review_review",
    "sec19_review_escalation_sealed_re_review_review_review_review_review_review",
    "sec19_review_handover_sealed_re_review_review_review_review_review_review",
    "sec19_sealed_re_review_review_review_review_review_review_review_report",
    "sec19_checkpoint", "sec19_audit_drain")
USER_OK23 = {("security", "closeout23_inventory"),
             ("security",
              "sec19_sealed_re_review_review_review_review_review_review_review_report")}
GAPS23 = ("eco-service18 在制未落盘, eco18 未入总线待下轮收口",
          "政策真值未登记齐 enforce 默认关(承收口二至二十二)",
          "扫描/交接/复核/监督/升级节律真挂载未接",
          "S/C/费率与三指标真值未登记, 金额建议非定案",
          "争议金额团队定案真值与支付施工属保留域",
          "真排班表/通知通道/发布真通道/切换真执行未接",
          "语义原文采集入层真卡仍 0, long-en 与货架落点待裁",
          "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
          "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
          "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose23(WireClose22):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.security19 = \
            SecuritySealedReReviewReviewReviewReviewReviewReviewReview(
                sealed18b=self.security18b)

    def health(self):
        h = super().health()
        h["gen_close23_layers"] = ["security19"]
        h["security19_wired"] = True
        h["eco18_wired"] = False
        return h

    def handle(self, envelope):
        if isinstance(envelope, dict):
            organ, action = (envelope.get("organ"),
                             envelope.get("action"))
            if organ == "security" and (
                    action == "closeout23_inventory"
                    or action in SEC19_ACTIONS):
                return self._handle_close3(envelope, organ, action)
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        mine = (organ == "security"
                and (action == "closeout23_inventory"
                     or action in SEC19_ACTIONS))
        if mine:
            if ((organ, action) not in USER_OK23
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"{organ}.{action} 仅 admin/platform 真人面")
            if action == "closeout23_inventory":
                return self._inventory23()
            return self._security19(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _inventory23(self):
        h = self.health()
        return {"wired_organs": h.get("wired", []),
                "missing_organs": h.get("missing", []),
                "gen_close23_layers": h["gen_close23_layers"],
                "security19_wired": True,
                "eco18_wired": False,
                "security_enforce": self.security_enforce,
                "close_enforce_state":
                    self.security_close.enforce["state"],
                "open_deviations":
                    self.security_guard
                    .open_deviations()["unresolved"],
                "sealed_report_verdict":
                    self.security19
                    .sealed_re_review_review_review_review_review_review_review_report()
                    ["verdict"],
                "policies": len(self.security.policies),
                "known_gaps": list(GAPS23) + list(GAPS22),
                "verdict": "待补",
                "note": "收口二十三清 security19 入总线缺口; "
                        "eco-service18 在制未落盘未接, cockpit 快照/"
                        "治理/双账底稿非器官未入总线, 已知待补不因"
                        "接线消失, 未部署"}

    def _security19(self, a, p, actor):
        s = self.security19
        if a == "sec19_review_reverify_sealed_re_review_review_review_review_review_review":
            return s.review_reverify_sealed_re_review_review_review_review_review_review(
                p["key"], actor, p["evidence_hash"],
                expected=p.get("expected"))
        if a == "sec19_review_disposition_sealed_re_review_review_review_review_review_review":
            return s.review_disposition_sealed_re_review_review_review_review_review_review(
                p["disposition_id"], actor, p["evidence_hash"])
        if a == "sec19_review_escalation_sealed_re_review_review_review_review_review_review":
            return s.review_escalation_sealed_re_review_review_review_review_review_review(
                p["followup_id"], actor, p["evidence_hash"])
        if a == "sec19_review_handover_sealed_re_review_review_review_review_review_review":
            return s.review_handover_sealed_re_review_review_review_review_review_review(
                p["pack_hash"], actor, p["evidence_hash"])
        if a == "sec19_sealed_re_review_review_review_review_review_review_review_report":
            return s.sealed_re_review_review_review_review_review_review_review_report(
                interval_days=p.get("interval_days"))
        if a == "sec19_checkpoint":
            return {"checkpoint": s.checkpoint()}
        if a == "sec19_audit_drain":
            return s.audit_drain(cursor=p.get("cursor", 0))
        raise WireError(f"unknown security19 action {a}")
