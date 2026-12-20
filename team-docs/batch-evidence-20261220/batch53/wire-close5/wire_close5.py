"""接线收口五 (batch53 第1线): batch52 安全收口面入总线。

承 batch51 收口四(security3 治理面入总线)与 batch52 security4:
- security4 运营收口面挂回 security 器官(SecurityClose
  gov=收口四同一 SecurityGovernance, ops/core 亦同一
  SecurityOps/SecurityFoundation, 政策/事件/阈值/演练一本账):
  enforce 开闸就绪闸/双人申请批准/关闸、政策到期复核登记与
  复核、事件复盘与缺口、通知渠道健康、值班交接双签、透明
  月报、检查点、审计排水。
- 真接缝诚实登记: security4 approve_enforce 只登记本层开闸
  状态, 不等于收口二总线前置闸 security_enforce 已开; 两者
  分开盘点(close_enforce_state vs security_enforce), 总线
  开闸仍走 set_enforce 异人确认令牌, 不因本层登记冒充。
- batch52 其余件非器官不入总线: cockpit-face5 可见面快照
  HTML、semantic-ingest2 施工单、govern-exec7 治理登记,
  收口盘点诚实登记。
身份只来自令牌(申请/批准/登记/复核/交出人一律令牌 actor,
payload 自报剥离; 交接接手人以 incoming 业务参数登记且须
异于交出人, 器官拒同人); 秘钥扫描/幂等/熔断/审计链承
收口一至四; security 器官豁免前置策略闸防冻结锁死承收口二
(enforce 开收口面仍可达, 测试实证)。恢复不走总线。
本地样机未部署, 未接生产总线。
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in ("batch51/wire-close4", "batch52/security4",
          "batch31/mother-wire2"):
    sys.path.insert(0, str(ROOT / p))
from wire_close4 import WireClose4, GAPS4          # noqa: E402
from mother_wire2 import WireError                 # noqa: E402
from security4 import SecurityClose                 # noqa: E402

CLOSE_ACTIONS = (
    "close_enforce_readiness", "close_request_enforce",
    "close_approve_enforce", "close_close_enforce",
    "close_register_policy_review", "close_policy_review_due",
    "close_review_policy", "close_postmortem",
    "close_postmortem_gaps", "close_channel_health",
    "close_sign_handover", "close_monthly_report",
    "close_checkpoint", "close_audit_drain",
    "closeout5_inventory")
# 任何已鉴权令牌可达(只读盘点面, 不露 payload 承器官)
USER_OK5 = {("security", "close_enforce_readiness"),
            ("security", "close_policy_review_due"),
            ("security", "close_postmortem_gaps"),
            ("security", "close_channel_health"),
            ("security", "close_monthly_report"),
            ("security", "closeout5_inventory")}
GAPS5 = ("政策真值未登记齐 enforce 默认关(承收口二至四)",
         "security4 开闸登记与总线 set_enforce 分开, 真接线验收未做",
         "政策复核周期/渠道失败线真数据定版未接",
         "真值班表/通知通道未接",
         "cockpit 可见面仍快照+样例, 真数据线/截图验收未做",
         "语义原文采集入层未落地(真卡仍 0)",
         "真 gw 传输与真鉴权源", "审计落统一账本/D1 化预算",
         "检查点恢复人工流程", "生产时点属掌舵人保留")


class WireClose5(WireClose4):
    def __init__(self, **kw):
        super().__init__(**kw)
        # gov 同账: 收口面与收口四治理面共享同一 gov/ops/core
        self.security_close = SecurityClose(gov=self.security_gov)

    def health(self):
        h = super().health()
        h["gen_close5_layers"] = ["security4"]
        h["security_close_wired"] = True
        return h

    def handle(self, envelope):
        if (isinstance(envelope, dict)
                and envelope.get("organ") == "security"
                and envelope.get("action") in CLOSE_ACTIONS):
            # security 豁免前置闸承收口二; 复用收口三信封面
            # (鉴权/自报剥离/秘钥扫描/幂等/熔断/审计)
            return self._handle_close3(envelope, "security",
                                       envelope["action"])
        return super().handle(envelope)

    def _dispatch3(self, organ, action, p, who):
        if organ == "security" and action in CLOSE_ACTIONS:
            if ((organ, action) not in USER_OK5
                    and who["role"] not in ("admin", "platform")):
                raise WireError(
                    f"security.{action} 仅 admin/platform 真人面")
            return self._sec_close(action, p, who["actor"])
        return super()._dispatch3(organ, action, p, who)

    def _sec_close(self, a, p, actor):
        c = self.security_close
        if a == "close_enforce_readiness":
            return c.enforce_readiness(p.get("expected"))
        if a == "close_request_enforce":  # 申请人只来自令牌
            return c.request_enforce(actor, p["evidence_hash"],
                                     p.get("expected"))
        if a == "close_approve_enforce":  # 批准人只来自令牌, 自批拒
            return c.approve_enforce(actor)
        if a == "close_close_enforce":
            return c.close_enforce(actor)
        if a == "close_register_policy_review":  # 登记人只来自令牌
            return c.register_policy_review(
                p["target_organ"], p["target_action"],
                p["interval_days"], p["last_reviewed_at"], actor)
        if a == "close_policy_review_due":
            return c.policy_review_due(now=p.get("now"))
        if a == "close_review_policy":  # 复核人只来自令牌, 异于批准人
            return c.review_policy(p["target_organ"],
                                   p["target_action"], actor,
                                   p["evidence_hash"],
                                   now=p.get("now"))
        if a == "close_postmortem":  # 复盘人只来自令牌, 异于关闭人
            return c.postmortem(p["incident_id"], actor,
                                p["evidence_hash"])
        if a == "close_postmortem_gaps":
            return c.postmortem_gaps()
        if a == "close_channel_health":
            return c.channel_health(
                min_sample=p.get("min_sample", 5),
                fail_line=p.get("fail_line", 0.5))
        if a == "close_sign_handover":
            # 交出人只来自令牌, 接手人 incoming 业务登记须异人
            return c.sign_handover(p["pack"], actor, p["incoming"])
        if a == "close_monthly_report":
            return c.monthly_report(p.get("expected"))
        if a == "close_checkpoint":
            return {"checkpoint": c.checkpoint()}
        if a == "close_audit_drain":
            return c.audit_drain(cursor=p.get("cursor", 0))
        if a == "closeout5_inventory":
            h = self.health()
            return {"wired_organs": h.get("wired", []),
                    "missing_organs": h.get("missing", []),
                    "gen_close5_layers": h["gen_close5_layers"],
                    "security_close_wired": True,
                    "security_enforce": self.security_enforce,
                    "close_enforce_state": c.enforce["state"],
                    "policies": len(self.security.policies),
                    "known_gaps": list(GAPS5) + list(GAPS4),
                    "verdict": "待补",
                    "note": "收口五只清 batch52 security4 入总线缺口; "
                            "本层开闸登记不等于总线 enforce 已开, "
                            "cockpit/语义施工单/治理登记非器官未入"
                            "总线, 已知待补不因接线消失, 未部署"}
        raise WireError(f"unknown security close action {a}")
