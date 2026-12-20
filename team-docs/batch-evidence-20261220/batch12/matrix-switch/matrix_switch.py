"""矩阵社交开关样机 v0（本地未部署）。

定版口径（2026-12-19 掌舵人）：
- 多 AI 开会开关默认关闭，高级功能按情况给合适用户；
- 三圈：平台圈握开关审核、厂商圈（商家/开发者）审核开、用户圈付费开通；
- 用户自带 Key 大模型 AI 对接其知识库大脑可拉入群聊分析，
  Key 存用户层不进总线，知识库可见范围用户划定；
- 第三方 AI 标明身份、受限、可审计、可移除；
- 管理员账号功能超集：公共用户全部功能直通，不设会员门。
"""
from dataclasses import dataclass, field

CIRCLES = ("platform", "vendor", "user")


@dataclass
class Member:
    user_id: str
    circle: str = "user"          # platform/vendor/user
    paid: bool = False            # 用户圈付费开通
    vendor_approved: bool = False # 厂商圈审核开
    is_admin: bool = False        # 管理员超集直通


@dataclass
class ThirdPartyAI:
    ai_id: str
    owner_id: str
    label: str                    # 身份标明，如 "第三方AI·某模型"
    kb_scope: tuple = ()          # 用户划定的知识库可见范围
    key_ref: str = ""             # 只存用户层钥匙指纹引用，永不存值
    removed: bool = False


@dataclass
class MatrixSocial:
    platform_enabled: bool = False  # 平台总开关，默认关
    members: dict = field(default_factory=dict)
    ais: dict = field(default_factory=dict)
    audit: list = field(default_factory=list)

    def _log(self, action, actor, detail=""):
        self.audit.append({"seq": len(self.audit) + 1, "action": action,
                           "actor": actor, "detail": detail})

    def set_platform(self, on, actor):
        m = self.members.get(actor)
        if not m or m.circle != "platform":
            raise PermissionError("平台圈才握总开关")
        self.platform_enabled = bool(on)
        self._log("platform_switch", actor, str(on))

    def can_use(self, user_id):
        m = self.members.get(user_id)
        if not m:
            return False
        if m.is_admin:
            return True  # 超集直通，不设会员门
        if not self.platform_enabled:
            return False
        if m.circle == "platform":
            return True
        if m.circle == "vendor":
            return m.vendor_approved
        return m.paid

    def invite_ai(self, owner_id, ai):
        if not self.can_use(owner_id):
            raise PermissionError("开关未开通，不能拉入第三方AI")
        if not ai.label:
            raise ValueError("第三方AI必须标明身份")
        if ai.key_ref.startswith(("sk-", "secret")):
            raise ValueError("钥匙值不入系统，只存用户层指纹引用")
        self.ais[ai.ai_id] = ai
        self._log("invite_ai", owner_id, ai.ai_id)
        return ai

    def ai_can_read(self, ai_id, kb_id):
        ai = self.ais.get(ai_id)
        return bool(ai and not ai.removed and kb_id in ai.kb_scope)

    def remove_ai(self, ai_id, actor):
        ai = self.ais.get(ai_id)
        if not ai:
            raise KeyError(ai_id)
        m = self.members.get(actor)
        if actor != ai.owner_id and not (m and m.circle == "platform"):
            raise PermissionError("只有主人或平台圈可移除")
        ai.removed = True
        self._log("remove_ai", actor, ai_id)
