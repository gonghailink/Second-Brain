"""开关族全表样机 (2026-12-20 batch13).

口径: 开关三档 免费/会员/平台; 三圈 平台/厂商/用户;
矩阵社交默认关; 管理员不设会员、全功能直通; 母体基础免费自开;
用户钥匙存用户层不进总线 (本模型只存指纹引用, 拒绝钥匙值)。
未部署, 未接生产总线.
"""
from dataclasses import dataclass, field

TIERS = ("free", "membership", "platform")
CIRCLES = ("platform", "vendor", "user", "admin")

# 全表 12 开关: 现有6 + 可加5 + 无总开关1 (2026-12-19 盘点口径)
SWITCHES = [
    # id, name, tier, default_on
    ("mother_basic", "母体基础功能", "free", True),
    ("charts_basic", "母体基础线图", "free", True),
    ("charts_user_data", "用户自添加线图", "free", True),
    ("own_key_model", "自带Key大模型", "membership", False),
    ("platform_compute", "平台算力供给", "platform", False),
    ("matrix_social", "矩阵社交多AI会议", "membership", False),
    ("vendor_onboard", "厂商接入", "platform", False),
    ("kb_node", "第三方知识库节点", "membership", False),
    ("industry_aggregate", "行业聚合数据", "free", False),  # 默认关, 逐类同意
    ("save_interface", "用户数据保存接口", "free", True),
    ("endpoint_device", "端侧设备接口", "membership", False),
    ("public_mcp", "母体MCP公共面", "platform", False),
]


@dataclass
class SwitchFamily:
    state: dict = field(default_factory=dict)
    audit: list = field(default_factory=list)
    paid_users: set = field(default_factory=set)
    vendor_approved: set = field(default_factory=set)
    platform_kill: set = field(default_factory=set)

    def __post_init__(self):
        for sid, _name, _tier, default in SWITCHES:
            self.state.setdefault(sid, default)

    def _meta(self, sid):
        for row in SWITCHES:
            if row[0] == sid:
                return row
        raise KeyError(f"unknown switch {sid}")

    def table(self):
        return [{"id": s, "name": n, "tier": t, "on": self.state[s]}
                for s, n, t, _d in SWITCHES]

    def set_switch(self, sid, on, actor_circle, actor_id="u1"):
        _s, _n, tier, _d = self._meta(sid)
        if tier == "platform" and actor_circle != "platform":
            raise PermissionError("platform switch: platform circle only")
        if tier == "membership" and actor_circle == "user" \
                and actor_id not in self.paid_users:
            raise PermissionError("membership switch: paid user only")
        if sid == "vendor_onboard" and actor_circle == "vendor" \
                and actor_id not in self.vendor_approved:
            raise PermissionError("vendor switch: audit approval first")
        self.state[sid] = bool(on)
        self.audit.append({"switch": sid, "on": bool(on),
                           "actor": f"{actor_circle}:{actor_id}"})
        return self.state[sid]

    def kill(self, sid, actor_circle="platform"):
        if actor_circle != "platform":
            raise PermissionError("kill switch: platform circle only")
        self._meta(sid)
        self.platform_kill.add(sid)
        self.audit.append({"switch": sid, "kill": True, "actor": actor_circle})

    def can_use(self, sid, circle="user", user_id="u1"):
        _s, _n, tier, _d = self._meta(sid)
        if circle == "admin":
            return True  # 管理员超集直通, 不设会员门
        if sid in self.platform_kill:
            return False
        if not self.state[sid]:
            return False
        if tier == "membership":
            return user_id in self.paid_users
        if tier == "platform":
            return circle in ("platform", "vendor") or sid == "platform_compute" \
                and user_id in self.paid_users
        return True  # free

    def register_key_ref(self, user_id, fingerprint):
        if fingerprint.startswith(("sk-", "secret", "Bearer ")):
            raise ValueError("key value rejected: fingerprint reference only")
        self.audit.append({"key_ref": user_id, "fp": fingerprint})
        return True
