"""端侧节点登记/急停数据模型 v0（本地样机，未接总线/未部署）。
铁律：用户钥匙存用户层不进总线——模型只存钥匙指纹引用，不存钥匙值。
脑判定、手执行、不可逆停确认；急停为最高优先级状态。
"""
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone, timedelta
import re, uuid

NODE_KINDS = {"phone","pc","vendor_ai","device","robot","gateway","model"}
PERMISSION_TIERS = {"read_only","confirm","approval"}  # 只读→确认→审批
STATUSES = {"registered","online","offline","suspended","revoked","estopped"}
OFFLINE_EXPIRY = timedelta(hours=72)

@dataclass
class EndpointNode:
    owner_id: str                 # 用户=脑节点，账号即身份
    kind: str
    display_name: str
    capabilities: list = field(default_factory=list)   # 统一语言能力词表
    permission_tier: str = "read_only"
    key_ref: str = ""             # 用户层钥匙指纹引用，禁止钥匙值
    node_id: str = field(default_factory=lambda: "node-" + uuid.uuid4().hex[:12])
    status: str = "registered"
    protocol_version: str = "0.1"
    registered_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    last_seen_at: str = ""
    estop_reason: str = ""
    revoked_at: str = ""

    def validate(self):
        errs = []
        if not self.owner_id: errs.append("owner_id required")
        if self.kind not in NODE_KINDS: errs.append(f"kind invalid: {self.kind}")
        if self.permission_tier not in PERMISSION_TIERS: errs.append("permission_tier invalid")
        if self.status not in STATUSES: errs.append("status invalid")
        if not self.display_name.strip(): errs.append("display_name required")
        if self.key_ref and (len(self.key_ref) > 64 or re.search(r"(sk-|BEGIN|password|secret)", self.key_ref, re.I)):
            errs.append("key_ref must be fingerprint ref only, no key value")
        if not re.fullmatch(r"node-[0-9a-f]{12}", self.node_id): errs.append("node_id format")
        return errs

    def heartbeat(self, now=None):
        if self.status in ("revoked","estopped"): return False
        self.last_seen_at = (now or datetime.now(timezone.utc)).isoformat()
        self.status = "online"; return True

    def estop(self, reason):
        if self.status == "revoked": return False
        self.status = "estopped"; self.estop_reason = reason; return True

    def clear_estop(self, confirmed_by_owner: bool):
        if self.status != "estopped" or not confirmed_by_owner: return False
        self.status = "registered"; self.estop_reason = ""; return True

    def revoke(self):
        self.status = "revoked"
        self.revoked_at = datetime.now(timezone.utc).isoformat(); return True

    def is_expired(self, now=None):
        if self.status in ("revoked","estopped") or not self.last_seen_at: return False
        now = now or datetime.now(timezone.utc)
        return now - datetime.fromisoformat(self.last_seen_at) > OFFLINE_EXPIRY

    def can_execute(self, irreversible: bool):
        if self.status != "online": return False
        if irreversible: return self.permission_tier == "approval"
        return self.permission_tier in ("confirm","approval")

    def to_dict(self): return asdict(self)
