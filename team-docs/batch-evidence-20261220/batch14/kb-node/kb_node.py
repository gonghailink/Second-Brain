"""知识库节点开关样机 v0（本地未部署，未接生产总线）。

口径（2026-12-18/19 定版）：
- 第三方知识库作为节点接入：目录卡登记、授权范围用户划定、三圈开关。
- 三圈：平台圈握总开关/审核，厂商圈审核开，用户圈付费/自开。
- 关闭即断连留痕、数据保留；恢复须重新授权，不自动复活旧授权。
- 钥匙只存指纹引用，值拒绝入系统；管理员亲用同路，不看他人原始数据。
"""
import hashlib, json, re, time

CIRCLES = ("platform", "vendor", "user")
SCOPES = ("read", "search", "cite")  # 只读面起步，写面不在本样机
_SECRET_RE = re.compile(r"(sk-|secret|password|token\s*=|api[_-]?key\s*=)", re.I)

class KBNodeSwitch:
    def __init__(self):
        self.platform_on = False          # 平台总开关默认关
        self.vendor_approved = set()      # 厂商圈审核通过的 node_id
        self.nodes = {}                   # node_id -> dict
        self.audit = []

    def _log(self, actor, action, node_id, detail=""):
        self.audit.append({"ts": int(time.time()), "actor": actor,
                           "action": action, "node": node_id, "detail": detail})

    # --- 平台圈 ---
    def platform_switch(self, on, actor="platform"):
        self.platform_on = bool(on)
        self._log(actor, "platform_on" if on else "platform_off", "-")
        return self.platform_on

    def vendor_approve(self, node_id, actor="platform"):
        self.vendor_approved.add(node_id)
        self._log(actor, "vendor_approve", node_id)

    # --- 节点登记（目录卡） ---
    def register(self, node_id, owner, name, key_ref, scopes=("read",)):
        if _SECRET_RE.search(key_ref or ""):
            raise ValueError("key value rejected: fingerprint reference only")
        bad = [s for s in scopes if s not in SCOPES]
        if bad:
            raise ValueError(f"unknown scopes: {bad}")
        if node_id in self.nodes:
            raise ValueError("node exists")
        self.nodes[node_id] = {
            "owner": owner, "name": name,
            "key_fp": hashlib.sha256(key_ref.encode()).hexdigest()[:16],
            "scopes": list(scopes), "user_on": False,
            "authorized": False, "data_kept": True, "revoked": False,
        }
        self._log(owner, "register", node_id, name)
        return node_id

    # --- 用户圈：授权 + 开关 ---
    def authorize(self, node_id, owner, scopes=None):
        n = self._get(node_id, owner)
        if scopes is not None:
            bad = [s for s in scopes if s not in SCOPES]
            if bad:
                raise ValueError(f"unknown scopes: {bad}")
            n["scopes"] = list(scopes)
        n["authorized"] = True
        n["revoked"] = False
        self._log(owner, "authorize", node_id, ",".join(n["scopes"]))

    def user_switch(self, node_id, owner, on):
        n = self._get(node_id, owner)
        if on and not n["authorized"]:
            raise PermissionError("re-authorization required before switching on")
        n["user_on"] = bool(on)
        if not on:
            # 关闭即断连：授权失效、数据保留、留痕；恢复须重授权
            n["authorized"] = False
            n["data_kept"] = True
        self._log(owner, "user_on" if on else "user_off_cut", node_id)
        return n["user_on"]

    def revoke(self, node_id, actor):
        n = self.nodes[node_id]
        n["revoked"] = True
        n["user_on"] = False
        n["authorized"] = False
        self._log(actor, "revoke", node_id)

    # --- 使用门 ---
    def can_use(self, node_id, scope="read"):
        n = self.nodes.get(node_id)
        if not n or n["revoked"]:
            return False
        return (self.platform_on and node_id in self.vendor_approved
                and n["user_on"] and n["authorized"] and scope in n["scopes"])

    def _get(self, node_id, owner):
        n = self.nodes[node_id]
        if n["owner"] != owner:
            raise PermissionError("not owner: admin same-path, no viewing others' nodes")
        return n
