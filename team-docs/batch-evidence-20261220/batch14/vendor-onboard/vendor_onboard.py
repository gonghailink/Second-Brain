"""厂商接入审核样机 v0（本地未部署，未接生产总线）。

口径（2026-12-18/19 定版）：
- 开发者平台「全同吃」：任何有能力的厂商/开发者可接，无规模门槛，能力+合规过审。
- 三圈：平台圈握开关与审核，厂商圈审核开，用户圈付费开。
- 接口是唯一门：厂商永不碰总线/大脑本体，只走 MCP+API 双协议插座。
- 权限梯队：read_only → confirm → approval，逐级升、影子审计一周再升下一级。
- 钥匙只存指纹引用，值拒绝入系统；用户钥匙存用户层不进总线。
- 违规梯队：警告→限流/关高级开关→冻结只读→封号，留痕可申诉。
- 退出：数据归还+删除证明。
"""
from __future__ import annotations

import hashlib
import re
import time
from dataclasses import dataclass, field

PROTOCOLS = {"mcp", "rest", "graphql", "websocket", "webhook", "rss", "csv"}
PERMISSION_TIERS = ["read_only", "confirm", "approval"]
SHADOW_AUDIT_DAYS = 7
SECRET_RE = re.compile(r"(sk-[A-Za-z0-9]{8,}|secret|password|token\s*=\s*\S+)", re.I)


def _now() -> float:
    return time.time()


@dataclass
class Vendor:
    vendor_id: str
    name: str
    protocols: list[str]
    contact: str
    status: str = "pending"          # pending/approved/rejected/suspended/frozen/banned/exited
    tier: str = "read_only"
    tier_since: float = field(default_factory=_now)
    key_fingerprint: str | None = None
    violations: int = 0
    audit: list[dict] = field(default_factory=list)

    def log(self, action: str, actor: str, detail: str = "") -> None:
        self.audit.append({"ts": _now(), "action": action, "actor": actor, "detail": detail})


class VendorOnboard:
    """厂商接入审核台：申请→能力/合规审核→权限梯队→违规梯队→退出。"""

    def __init__(self) -> None:
        self.vendors: dict[str, Vendor] = {}

    # ---- 申请 ----
    def apply(self, vendor_id: str, name: str, protocols: list[str],
              contact: str, key_ref: str = "") -> Vendor:
        if vendor_id in self.vendors:
            raise ValueError(f"vendor already exists: {vendor_id}")
        if not name.strip() or not contact.strip():
            raise ValueError("name/contact required")
        bad = [p for p in protocols if p not in PROTOCOLS]
        if bad or not protocols:
            raise ValueError(f"unsupported protocols: {bad or 'empty'}")
        if key_ref and SECRET_RE.search(key_ref):
            raise ValueError("key value rejected: store fingerprint reference only")
        v = Vendor(vendor_id, name, list(protocols), contact)
        if key_ref:
            v.key_fingerprint = hashlib.sha256(key_ref.encode()).hexdigest()[:16]
        v.log("applied", f"vendor:{vendor_id}", ",".join(protocols))
        self.vendors[vendor_id] = v
        return v

    # ---- 审核（平台圈）----
    def review(self, vendor_id: str, actor: str, capability_ok: bool,
               compliance_ok: bool, reason: str = "") -> Vendor:
        if not actor.startswith("platform:"):
            raise PermissionError("only platform circle reviews vendors")
        v = self._get(vendor_id)
        if v.status != "pending":
            raise ValueError(f"not pending: {v.status}")
        if capability_ok and compliance_ok:
            v.status = "approved"
            v.tier, v.tier_since = "read_only", _now()
            v.log("approved", actor, reason)
        else:
            v.status = "rejected"
            v.log("rejected", actor, reason or "capability/compliance not met")
        return v

    # ---- 权限梯队 ----
    def promote(self, vendor_id: str, actor: str, now: float | None = None) -> Vendor:
        if not actor.startswith("platform:"):
            raise PermissionError("only platform circle promotes tiers")
        v = self._get(vendor_id)
        if v.status != "approved":
            raise ValueError(f"not approved: {v.status}")
        idx = PERMISSION_TIERS.index(v.tier)
        if idx >= len(PERMISSION_TIERS) - 1:
            raise ValueError("already at top tier")
        elapsed_days = ((now or _now()) - v.tier_since) / 86400
        if elapsed_days < SHADOW_AUDIT_DAYS:
            raise ValueError(f"shadow audit not done: {elapsed_days:.1f}/{SHADOW_AUDIT_DAYS} days")
        v.tier = PERMISSION_TIERS[idx + 1]
        v.tier_since = now or _now()
        v.log("promoted", actor, v.tier)
        return v

    def can_call(self, vendor_id: str, need_tier: str) -> bool:
        v = self.vendors.get(vendor_id)
        if v is None or v.status != "approved":
            return False
        return PERMISSION_TIERS.index(v.tier) >= PERMISSION_TIERS.index(need_tier)

    # ---- 违规梯队 ----
    def violate(self, vendor_id: str, actor: str, severe: bool = False,
                detail: str = "") -> Vendor:
        if not actor.startswith("platform:"):
            raise PermissionError("only platform circle enforces")
        v = self._get(vendor_id)
        v.violations += 1
        if severe:
            v.status = "frozen"          # 严重违法直接冻结只读，数据保留
        elif v.violations == 1:
            pass                          # 警告，状态不变
        elif v.violations == 2:
            v.status = "suspended"        # 限流/关高级开关
        elif v.violations == 3:
            v.status = "frozen"           # 冻结只读
        else:
            v.status = "banned"           # 封号
        v.log("violation", actor, detail or f"count={v.violations} severe={severe}")
        return v

    def appeal(self, vendor_id: str, actor: str, upheld: bool) -> Vendor:
        """申诉：大脑初核+团队终裁的样机面；误封可恢复。"""
        if not actor.startswith("platform:"):
            raise PermissionError("only platform circle rules appeals")
        v = self._get(vendor_id)
        if upheld and v.status in {"suspended", "frozen", "banned"}:
            v.status = "approved"
            v.violations = max(0, v.violations - 1)
        v.log("appeal", actor, f"upheld={upheld} status={v.status}")
        return v

    # ---- 退出 ----
    def exit(self, vendor_id: str, actor: str, data_returned: bool,
             deletion_proof: str) -> Vendor:
        v = self._get(vendor_id)
        if not data_returned or not deletion_proof.strip():
            raise ValueError("exit requires data return + deletion proof")
        v.status = "exited"
        v.key_fingerprint = None
        v.log("exited", actor, "data returned, deletion proof recorded")
        return v

    def _get(self, vendor_id: str) -> Vendor:
        if vendor_id not in self.vendors:
            raise KeyError(vendor_id)
        return self.vendors[vendor_id]
