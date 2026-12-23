"""矩阵社交骨架核心（SOCK-13）：接口/功能/权限/开关，UI 后贴。
定版口径（2026-12-19）：开关默认关、高级功能按情况给合适用户；
用户自带 Key 对接其知识库大脑拉入群聊，Key 存用户层不进总线；
知识库可见范围用户划定；第三方 AI 标明身份、受限、可审计、可移除。
三圈：平台圈握开关审核、厂商圈审核开、用户圈付费开通（金额档位未定，不在本骨架）。
确定性代码，0 模型跳。骨架跑通 != 整枝：未部署、未接 UI、未接总线。
"""
from dataclasses import dataclass, field

# 全局开关：默认关。拨开须平台审核（见 enable()），管理员同路亲用、无后门。
SWITCH_DEFAULT = "off"
CIRCLES = ("platform", "vendor", "user")
ROLES = ("owner", "member", "ai_byo", "ai_third_party")


class GateError(Exception):
    pass


@dataclass
class Member:
    user_id: str
    role: str  # owner/member/ai_byo/ai_third_party
    circle: str  # platform/vendor/user
    key_ref: str = ""  # 用户层钥匙指针，绝不存钥匙值、不进总线
    knowledge_scope: tuple = ()  # 用户划定的知识库可见范围（条目 id 集）
    labelled: bool = False  # 第三方 AI 必须标明身份


@dataclass
class Group:
    group_id: str
    owner_id: str
    members: dict = field(default_factory=dict)
    audit: list = field(default_factory=list)


class MatrixSocial:
    """骨架接口面：UI 只调这些接口，不改核心。"""

    def __init__(self):
        self.switch = SWITCH_DEFAULT
        self.groups = {}
        self.approved_circles = set()  # 平台审核通过的圈

    # --- 开关与审核（平台圈） ---
    def enable(self, actor_circle, circles):
        if actor_circle != "platform":
            raise GateError("开关审核归平台圈")
        bad = [c for c in circles if c not in CIRCLES]
        if bad:
            raise GateError(f"未知圈 {bad}")
        self.approved_circles = set(circles)
        self.switch = "on"
        return self.switch

    def disable(self, actor_circle):
        if actor_circle != "platform":
            raise GateError("开关审核归平台圈")
        self.switch = "off"
        return self.switch

    def _gate(self, circle):
        if self.switch != "on":
            raise GateError("矩阵社交开关关闭（默认关）")
        if circle not in self.approved_circles:
            raise GateError(f"{circle} 圈未审核开通")

    def _group(self, gid):
        g = self.groups.get(gid)
        if g is None:
            raise GateError(f"群不存在 {gid}")
        return g

    # --- 功能 ---
    def create_group(self, owner_id, owner_circle):
        if not owner_id:
            raise GateError("群主 id 不可为空")
        self._gate(owner_circle)
        gid = f"grp-{len(self.groups) + 1}"
        g = Group(gid, owner_id)
        g.members[owner_id] = Member(owner_id, "owner", owner_circle)
        g.audit.append(("create", owner_id))
        self.groups[gid] = g
        return gid

    def add_member(self, gid, actor_id, member):
        g = self._group(gid)
        if actor_id != g.owner_id:
            raise GateError("只有群主可拉人")
        if member.user_id in g.members:
            raise GateError(f"成员已在群内 {member.user_id}")
        self._gate(member.circle)
        if member.role not in ROLES:
            raise GateError(f"未知角色 {member.role}")
        if member.role == "ai_byo" and not member.key_ref:
            raise GateError("自带 Key AI 须登记用户层 key_ref（不存值）")
        if member.role == "ai_third_party" and not member.labelled:
            raise GateError("第三方 AI 须标明身份")
        g.members[member.user_id] = member
        g.audit.append(("add", member.user_id, member.role))
        return member.user_id

    def remove_member(self, gid, actor_id, user_id):
        g = self._group(gid)
        if user_id not in g.members:
            raise GateError(f"非群成员不可移除 {user_id}")
        if actor_id != g.owner_id and actor_id != user_id:
            raise GateError("只有群主或本人可移除")
        if user_id == g.owner_id:
            raise GateError("群主不可移除")
        del g.members[user_id]
        g.audit.append(("remove", user_id))
        return user_id

    def set_knowledge_scope(self, gid, user_id, scope):
        g = self._group(gid)
        m = g.members.get(user_id)
        if m is None:
            raise GateError("非群成员不可划知识库范围")
        if m.role not in ("ai_byo", "owner"):
            raise GateError("知识库范围由用户本人划定")
        m.knowledge_scope = tuple(scope)
        g.audit.append(("scope", user_id, len(scope)))
        return m.knowledge_scope

    def post(self, gid, user_id, text):
        if not text or not text.strip():
            raise GateError("发言不可为空")
        g = self._group(gid)
        m = g.members.get(user_id)
        if m is None:
            raise GateError("非群成员不可发言")
        self._gate(m.circle)
        tag = "[第三方AI] " if m.role == "ai_third_party" else ""
        g.audit.append(("post", user_id))
        return tag + text

    def audit_log(self, gid):
        return list(self._group(gid).audit)
