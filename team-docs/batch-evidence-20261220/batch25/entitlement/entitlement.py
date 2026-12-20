"""权益样机 (2026-12-20 batch25, 承 batch24/pricing-wire.md 波1).

口径: 双模式并行用户自选 (单项付费 + 套餐打包, 会员居中);
开关即会员对接方式, 母体基础免费; 管理员不设会员、全功能直通;
权益层只管买没买, 开关族只管开闭档位, 两层不互相写状态;
支付回调以 order_id 幂等发放, 重放不双发; 关开关不清零已购权益.
金额为建议占位 (团队拿数据定案报掌舵人知晓), 未接真钱/生产总线.
"""
from dataclasses import dataclass, field

# switch_id -> tier, 与 batch13 开关族全表同 id 同档位
FEATURES = {
    "mother_basic": "free",
    "charts_basic": "free",
    "charts_user_data": "free",
    "save_interface": "free",
    "industry_aggregate": "free",
    "own_key_model": "membership",
    "matrix_social": "membership",
    "kb_node": "membership",
    "endpoint_device": "membership",
    "platform_compute": "platform",
    "vendor_onboard": "platform",
    "public_mcp": "platform",
}

# SKU 目录: kind single|member|package; features 为覆盖开关; days 有效期
# price_cny 为建议占位非定案 (pricing-survival-2026-12-20)
SKUS = {
    "single:matrix_social": {"kind": "single", "features": ["matrix_social"],
                             "days": 30, "price_cny": 9.9},
    "single:kb_node": {"kind": "single", "features": ["kb_node"],
                       "days": 30, "price_cny": 19},
    "member": {"kind": "member",
               "features": ["own_key_model", "matrix_social", "kb_node",
                            "endpoint_device"],
               "days": 30, "price_cny": 29},
    "member_annual": {"kind": "member",
                      "features": ["own_key_model", "matrix_social", "kb_node",
                                   "endpoint_device"],
                      "days": 365, "price_cny": 238},
    "package:data": {"kind": "package",
                     "features": ["kb_node", "endpoint_device"],
                     "days": 30, "price_cny": 49},
    "package:vendor": {"kind": "package",
                       "features": ["vendor_onboard", "kb_node"],
                       "days": 30, "price_cny": 99},
}

DAY = 86400


@dataclass
class Grant:
    order_id: str
    user_id: str
    sku: str
    kind: str
    features: list
    starts_at: float
    expires_at: float
    revoked: bool = False


@dataclass
class Entitlement:
    grants: list = field(default_factory=list)
    audit: list = field(default_factory=list)
    admins: set = field(default_factory=set)

    def _seen_order(self, order_id):
        for g in self.grants:
            if g.order_id == order_id:
                return g
        return None

    def grant(self, order_id, user_id, sku, now):
        """支付回调发放: order_id 幂等, 重放返回原发放不双发.
        续费叠加: 同 user+sku 未过期则从旧到期日顺延."""
        if sku not in SKUS:
            raise KeyError(f"unknown sku {sku}")
        old = self._seen_order(order_id)
        if old is not None:
            self.audit.append({"event": "grant_replay_ignored",
                               "order_id": order_id})
            return old
        spec = SKUS[sku]
        start = now
        for g in self.grants:
            if (g.user_id == user_id and g.sku == sku and not g.revoked
                    and g.expires_at > now):
                start = max(start, g.expires_at)
        g = Grant(order_id=order_id, user_id=user_id, sku=sku,
                  kind=spec["kind"], features=list(spec["features"]),
                  starts_at=start, expires_at=start + spec["days"] * DAY)
        self.grants.append(g)
        self.audit.append({"event": "grant", "order_id": order_id,
                           "user_id": user_id, "sku": sku,
                           "expires_at": g.expires_at})
        return g

    def refund(self, order_id, approver="human"):
        """退款回收权益: AI 只备单, 人工批准 (approver 必须真人标记)."""
        if approver != "human":
            raise PermissionError("refund: human approval required")
        g = self._seen_order(order_id)
        if g is None:
            raise KeyError(f"unknown order {order_id}")
        g.revoked = True
        self.audit.append({"event": "refund_revoke", "order_id": order_id})
        return g

    def entitlement(self, user_id, switch_id, now):
        """单一判定入口 -> {allowed, via, expires_at}.
        via: free|single|member|package|admin|none."""
        if switch_id not in FEATURES:
            raise KeyError(f"unknown switch {switch_id}")
        if user_id in self.admins:
            return {"allowed": True, "via": "admin", "expires_at": None}
        if FEATURES[switch_id] == "free":
            return {"allowed": True, "via": "free", "expires_at": None}
        best = None
        for g in self.grants:
            if (g.user_id == user_id and not g.revoked
                    and switch_id in g.features
                    and g.starts_at <= now < g.expires_at):
                if best is None or g.expires_at > best.expires_at:
                    best = g
        if best is None:
            return {"allowed": False, "via": "none", "expires_at": None}
        return {"allowed": True, "via": best.kind,
                "expires_at": best.expires_at}

    def my_entitlements(self, user_id, now):
        """驾驶舱权益面: 当前有效权益清单 (管理员全直通标记)."""
        if user_id in self.admins:
            return [{"switch": s, "via": "admin", "expires_at": None}
                    for s in FEATURES]
        out = []
        for s in FEATURES:
            r = self.entitlement(user_id, s, now)
            if r["allowed"]:
                out.append({"switch": s, "via": r["via"],
                            "expires_at": r["expires_at"]})
        return out
