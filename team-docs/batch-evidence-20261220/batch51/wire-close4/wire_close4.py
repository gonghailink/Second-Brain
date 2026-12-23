"""接线收口四 (batch51 第1线): batch50 安全治理面入总线。

承 batch49 收口三(batch48 三代层入总线)与 batch50 security3:
- security3 治理面挂回 security 器官(SecurityGovernance
  ops=收口三同一 SecurityOps, core 亦同一 SecurityFoundation,
  政策/事件/阈值一本账): 覆盖补齐计划/阈值提案双人批与显式
  apply/冻结演练登记异人复核/安全评审会/交接包/容量预算/
  日报/检查点/审计排水。阈值 apply 直接改同一 ops 在跑
  sla_warn/sla_breach(测试实证), 登记不偷改承器官。
- batch50 cockpit-face4 是可见面快照 HTML, 非器官不入总线,
  收口盘点诚实登记未接真数据线。
身份只来自令牌(提案/批准/发起/复核/评审人一律令牌 actor,
payload 自报剥离; 评审会第二真人以 co_human 业务参数登记,
本人必在席); 秘钥扫描/幂等/熔断/审计链承收口一至三;
security 器官豁免前置策略闸防冻结锁死承收口二(enforce 开
治理面仍可达, 测试实证)。恢复不走总线。本地样机未部署,
未接生产总线。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch49/wire-close3", "batch50/security3",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close3 import WireClose3, GAPS3          # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security3 import SecurityGovernance           # noqa: E402

GOV_ACTIONS = (
    "gov_coverage_plan", "gov_propose_threshold",
    "gov_approve_threshold", "gov_apply_threshold",
    "gov_register_drill", "gov_review_drill", "gov_review_meeting",
    "gov_handover_pack", "gov_capacity_budget", "gov_daily_report",
    "gov_checkpoint", "gov_audit_drain", "closeout4_inventory")
# 任何已鉴权令牌可达(只读盘点面, 不露 payload/原始分承器官)
USER_OK4 = {("security", "gov_coverage_plan"),
            ("security", "gov_daily_report"),
            ("security", "closeout4_inventory")}
GAPS4 = ("政策真值未登记齐 enforce 默认关(承收口二三)",
         "阈值/SLA 真数据定版与真值班表/通知通道未接",
         "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose4(WireClose3):
    def __init__(self, **kw):
        super().__init__(**kw)
        # ops 同账: 治理面与收口三运营面共享同一 SecurityOps/core
        self.security_gov = SecurityGovernance(ops=self.security_ops)

    def health(self):
        h = super().health()
        h["gen_close4_layers"] = ["security3"]
        h["security_gov_wired"] = True
        return h

    def handle(self, envelope):
        if (isinstance(envelope, dict)
                and envelope.get("organ") == "security"
                and envelope.get("action") in GOV_ACTIONS):
            # security 豁免前置闸承收口二; 复用收口三信封面
            # (鉴权/自报剥离/秘钥扫描/幂等/熔断/审计)
            return self._handle_close3(envelope, "security",
                                       envelope["action"])
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        if organ == "security" and action in GOV_ACTIONS:
            if ((organ, action) not in USER_OK4
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"security.{action} 仅 admin/platform 真人面")
            return self._sec_gov(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_gov(self, a, p, actor):
        g = self.security_gov
        if a == "gov_coverage_plan":
            return g.coverage_plan(p.get("expected"))
        if a == "gov_propose_threshold":  # 提案人只来自令牌
            return g.propose_threshold(p["sla_warn"], p["sla_breach"],
                                       actor, p["reason_hash"])
        if a == "gov_approve_threshold":  # 批准人只来自令牌, 自批拒
            return g.approve_threshold(p["proposal_id"], actor)
        if a == "gov_apply_threshold":
            return g.apply_threshold(p["version"], actor)
        if a == "gov_register_drill":  # 发起人只来自令牌, 不真冻结
            return g.register_drill(p["scope"], actor, p["plan_hash"])
        if a == "gov_review_drill":  # 复核人只来自令牌, 须异于发起
            return g.review_drill(p["drill_id"], actor, p["result"],
                                  p["evidence_hash"])
        if a == "gov_review_meeting":
            # 本人必在席(令牌 actor), 第二真人 co_human 业务登记
            humans = [actor] + ([p["co_human"]]
                                if p.get("co_human") else [])
            return g.review_meeting(humans, p["decision_hash"],
                                    min_sample=p.get("min_sample", 30))
        if a == "gov_handover_pack":
            return g.handover_pack(p.get("expected"), now=p.get("now"))
        if a == "gov_capacity_budget":
            return g.capacity_budget(p.get("assumptions"))
        if a == "gov_daily_report":
            return g.daily_report(p.get("expected"))
        if a == "gov_checkpoint":
            return {"checkpoint": g.checkpoint()}
        if a == "gov_audit_drain":
            return g.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout4_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close4_layers": h["gen_close4_layers"],
                    "security_gov_wired": True,
                    "security_enforce": self.security_enforce,
                    "policies": len(self.security.policies),
                    "threshold_version": g.threshold_version,
                    "known_gaps": list(GAPS4) + list(GAPS3),
                    "verdict": "待补",
                    "note": "收口四只清 batch50 security3 入总线缺口; "
                            "cockpit 可见面非器官未入总线, "
                            "已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security gov action {a}")
