"""吸收第二波 开关生态权限 样机 (2026-12-20 batch21 wave2-switch).

源: batch19/absorption-build-order.md 第二波 13 件:
F-040 人工门/限额, F-048 互操作标准, F-057 矩阵常设指令,
F-061 连接器目录, F-069 MCP直连目录卡, F-070 最小权限分档,
F-088 矩阵技能库, F-090 厂商连接器, F-099 默认关分档,
F-107 OAuth断开/白名单, F-117 技能回滚/频道批准,
F-122 插件观测, F-123 权限审计留痕.

在 batch12 矩阵开关 + batch13 开关族之上补目录/观测/断开, 不重做开关族.
口径: 三圈 平台/厂商/用户; 矩阵社交默认关; 管理员超集直通不设会员门
(但审计照留、他人原始数据不可见不在本样机面); 用户钥匙只存指纹引用,
值拒绝入系统; 第三方AI只授推理/只读; 公共开通时点/厂商审核开属保留域.
未部署, 未接生产总线, 判定标题未逐条外核 (施工线第一步补核, 见 README).
"""
import hashlib
import json
from dataclasses import dataclass, field

# 最小权限分档: 数值越大权限越高, 授权不得越圈上限
PERM_TIERS = {"none": 0, "read": 1, "inference": 2, "write": 3, "admin": 4}
CIRCLE_CEILING = {          # F-070: 每圈权限天花板
    "platform": "admin",
    "admin": "admin",
    "vendor": "write",      # 厂商审核开, 仍不给 admin
    "user": "write",        # 用户对自有数据 write, 平台面 admin 不给
    "third_party_ai": "inference",  # 第三方AI只授推理
}
INTEROP_STANDARDS = ("mcp", "rest", "graphql", "websocket", "webhook", "rss", "csv")
SWITCH_TIERS = ("free", "membership", "platform")  # F-099 默认关分档


def _reject_secret(value):
    if isinstance(value, str) and value.startswith(("sk-", "secret", "Bearer ", "ghp_")):
        raise ValueError("key value rejected: fingerprint reference only")


@dataclass
class Connector:
    cid: str
    name: str
    circle: str              # platform / vendor / user
    standard: str            # F-048/F-069 互操作标准目录卡
    scopes: tuple            # 声明的最小权限集
    tier: str = "membership"  # F-099 分档
    approved: bool = False   # 厂商审核 (F-090), 平台自有免审
    on: bool = False         # F-099 默认关


@dataclass
class Wave2Switch:
    catalog: dict = field(default_factory=dict)
    grants: dict = field(default_factory=dict)       # (user, cid) -> set(scopes)
    whitelist: set = field(default_factory=set)      # F-107 (cid, scope)
    disconnected: set = field(default_factory=set)   # F-107 已断开 (user, cid)
    audit: list = field(default_factory=list)        # F-123 哈希链审计
    calls: dict = field(default_factory=dict)        # F-122 插件观测
    quota: dict = field(default_factory=dict)        # F-040 (user,cid)->(used,limit)
    approvals: list = field(default_factory=list)    # F-040 人工门批准
    standing: dict = field(default_factory=dict)     # F-057 常设指令 name->[(ver,text)]
    skills: dict = field(default_factory=dict)       # F-088/F-117 name->dict
    paid_users: set = field(default_factory=set)

    # ---- F-123 权限审计留痕: 哈希链, 篡改可检 ----
    def _audit(self, event, **kw):
        prev = self.audit[-1]["hash"] if self.audit else "genesis"
        row = {"seq": len(self.audit) + 1, "event": event, "prev": prev, **kw}
        row["hash"] = hashlib.sha256(
            json.dumps(row, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        self.audit.append(row)
        return row

    def verify_audit(self):
        prev = "genesis"
        for row in self.audit:
            if row["prev"] != prev:
                return False
            body = {k: v for k, v in row.items() if k != "hash"}
            h = hashlib.sha256(json.dumps(
                body, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
            if h != row["hash"]:
                return False
            prev = row["hash"]
        return True

    # ---- F-061/F-069/F-090 连接器目录 + 目录卡 ----
    def register_connector(self, cid, name, circle, standard, scopes,
                           tier="membership", key_fingerprint=None):
        if standard not in INTEROP_STANDARDS:
            raise ValueError(f"unknown interop standard {standard}")
        if tier not in SWITCH_TIERS:
            raise ValueError(f"unknown switch tier {tier}")
        for s in scopes:
            if s not in PERM_TIERS:
                raise ValueError(f"unknown scope {s}")
        _reject_secret(key_fingerprint)
        conn = Connector(cid, name, circle, standard, tuple(scopes), tier,
                         approved=(circle == "platform"))
        self.catalog[cid] = conn
        self._audit("register", cid=cid, circle=circle, standard=standard)
        return conn

    def catalog_card(self, cid):
        c = self.catalog[cid]
        return {"id": c.cid, "name": c.name, "circle": c.circle,
                "standard": c.standard, "scopes": list(c.scopes),
                "tier": c.tier, "approved": c.approved, "on": c.on,
                "default": "off"}  # F-099

    def approve_vendor(self, cid, actor_circle="platform"):
        if actor_circle != "platform":
            raise PermissionError("vendor approval: platform circle only")
        self.catalog[cid].approved = True
        self._audit("vendor_approve", cid=cid)

    # ---- F-099 默认关分档 + 开关 ----
    def set_on(self, cid, on, actor_circle="user", user_id="u1"):
        c = self.catalog[cid]
        if not c.approved:
            raise PermissionError("connector not approved: audit first")
        if c.tier == "platform" and actor_circle not in ("platform", "admin"):
            raise PermissionError("platform tier: platform circle only")
        if c.tier == "membership" and actor_circle == "user" \
                and user_id not in self.paid_users:
            raise PermissionError("membership tier: paid user only")
        c.on = bool(on)
        self._audit("set_on", cid=cid, on=c.on, actor=f"{actor_circle}:{user_id}")
        return c.on

    # ---- F-070 最小权限分档 + F-107 白名单授权 ----
    def grant(self, user_id, cid, scopes, grantee_circle="user"):
        c = self.catalog[cid]
        ceiling = PERM_TIERS[CIRCLE_CEILING[grantee_circle]]
        for s in scopes:
            if s not in c.scopes:
                raise PermissionError(f"scope {s} not declared by connector")
            if PERM_TIERS[s] > ceiling:
                raise PermissionError(
                    f"scope {s} exceeds {grantee_circle} ceiling "
                    f"{CIRCLE_CEILING[grantee_circle]}")
            if (cid, s) not in self.whitelist:
                raise PermissionError(f"scope {s} not whitelisted for {cid}")
        self.grants.setdefault((user_id, cid), set()).update(scopes)
        self.disconnected.discard((user_id, cid))
        self._audit("grant", user=user_id, cid=cid, scopes=sorted(scopes))
        return sorted(self.grants[(user_id, cid)])

    def whitelist_scope(self, cid, scope, actor_circle="platform"):
        if actor_circle not in ("platform", "admin"):
            raise PermissionError("whitelist: platform circle only")
        self.whitelist.add((cid, scope))
        self._audit("whitelist", cid=cid, scope=scope)

    def disconnect(self, user_id, cid):
        """F-107 OAuth 断开: 立即撤销全部授权, 后续调用拒绝."""
        self.grants.pop((user_id, cid), None)
        self.disconnected.add((user_id, cid))
        self._audit("disconnect", user=user_id, cid=cid)
        return True

    # ---- F-040 人工门/限额 + F-122 插件观测: 调用面 ----
    def set_quota(self, user_id, cid, limit):
        used, _old = self.quota.get((user_id, cid), (0, limit))
        self.quota[(user_id, cid)] = (used, limit)

    def human_approve(self, user_id, cid, action, actor_kind="human"):
        if actor_kind != "human":
            raise PermissionError("human gate: AI cannot approve itself")
        self.approvals.append({"user": user_id, "cid": cid, "action": action})
        self._audit("human_approve", user=user_id, cid=cid, action=action)
        return True

    def call(self, user_id, cid, scope, sensitive=False, circle="user"):
        c = self.catalog[cid]
        obs = self.calls.setdefault(cid, {"calls": 0, "errors": 0, "denied": 0})
        def deny(reason):
            obs["denied"] += 1
            self._audit("call_denied", user=user_id, cid=cid, reason=reason)
            raise PermissionError(reason)
        if circle != "admin":  # 管理员超集直通, 审计照留
            if not c.on:
                deny("connector off (default-off tier)")
            if (user_id, cid) in self.disconnected:
                deny("oauth disconnected")
            if scope not in self.grants.get((user_id, cid), set()):
                deny(f"scope {scope} not granted")
            used, limit = self.quota.get((user_id, cid), (0, None))
            if limit is not None and used >= limit:
                deny("quota exceeded: human gate / top-up required")
            if sensitive and not any(
                    a["user"] == user_id and a["cid"] == cid
                    for a in self.approvals):
                deny("sensitive action: human approval required")
            if limit is not None:
                self.quota[(user_id, cid)] = (used + 1, limit)
        obs["calls"] += 1
        self._audit("call", user=user_id, cid=cid, scope=scope)
        return {"ok": True, "cid": cid, "scope": scope}

    def observability(self, cid):
        obs = self.calls.get(cid, {"calls": 0, "errors": 0, "denied": 0})
        total = obs["calls"] + obs["denied"]
        return {**obs, "deny_rate": (obs["denied"] / total) if total else 0.0,
                "alert": total >= 10 and obs["denied"] / total > 0.5}

    # ---- F-057 矩阵常设指令: 版本化, 旧版可查 ----
    def set_standing(self, name, text, actor_circle="platform"):
        if actor_circle not in ("platform", "admin"):
            raise PermissionError("standing instruction: platform circle only")
        versions = self.standing.setdefault(name, [])
        versions.append((len(versions) + 1, text))
        self._audit("standing", name=name, version=len(versions))
        return len(versions)

    def standing_current(self, name):
        v = self.standing[name][-1]
        return {"name": name, "version": v[0], "text": v[1]}

    # ---- F-088 矩阵技能库 + F-117 频道批准/回滚 ----
    def publish_skill(self, name, version, channel_approved=False):
        if not channel_approved:
            raise PermissionError("skill publish: channel approval required")
        entry = self.skills.setdefault(name, {"current": None, "history": []})
        if entry["current"] is not None:
            entry["history"].append(entry["current"])
        entry["current"] = version
        self._audit("skill_publish", name=name, version=version)
        return version

    def rollback_skill(self, name):
        entry = self.skills[name]
        if not entry["history"]:
            raise ValueError("no previous version to roll back to")
        entry["current"] = entry["history"].pop()
        self._audit("skill_rollback", name=name, version=entry["current"])
        return entry["current"]
