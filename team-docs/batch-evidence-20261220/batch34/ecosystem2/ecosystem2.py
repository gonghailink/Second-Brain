"""生态接口二样机 v0（本地未部署，未接生产总线，公共面时点属掌舵人保留）。

承 batch14 vendor-onboard / kb-node / switch-family，第二代统一插座层：
- 万物节点一律目录卡登记：厂商应用 / 知识库 / 模型 / 端侧手脚四类同插座。
- MCP+API 双协议插座（轻接入 rss/csv/paste 仅数据类节点）；总线永不暴露，
  endpoint 出现总线域名/内部标记直接拒登记。
- 三圈开关：平台总开关默认关、厂商审核开、用户授权+自开；关即断连留痕、
  数据保留，恢复须重新授权。
- 细粒度可撤销授权：scope 逐项授、逐项撤；权限梯队 read_only->confirm->
  approval，不可逆动作在 confirm 档以下一律停确认。
- 限速+熔断+留痕：每节点配额窗、失败熔断、冷却半开；每次调用进审计轨。
- 钥匙只存指纹引用，值拒绝入系统；管理员超集同路亲用，但不看他人原始数据。
- 退出须数据归还证明+删除证明双哈希齐，才准注销。
"""
import hashlib
import re
import time

NODE_TYPES = ("vendor_app", "kb", "model", "device")
PROTOCOLS = ("mcp", "api")
LIGHT_PROTOCOLS = ("rss", "csv", "paste")  # 仅 kb/vendor_app 数据类
SCOPES = ("read", "search", "cite", "write", "act")
TIERS = ("read_only", "confirm", "approval")
_BUS_MARKERS = ("gw.333200.xyz", "internal://", "mesh/", "second-brain-db")
_SECRET_RE = re.compile(r"(sk-|secret|password|token\s*=|api[_-]?key\s*=)", re.I)


class EcosystemSocket:
    def __init__(self, clock=None, quota=100, window_s=60,
                 fail_threshold=3, cooldown_s=30):
        self.clock = clock or time.time
        self.quota = quota
        self.window_s = window_s
        self.fail_threshold = fail_threshold
        self.cooldown_s = cooldown_s
        self.platform_on = False          # 平台总开关默认关
        self.vendor_approved = set()      # 厂商圈审核通过 node_id
        self.nodes = {}                   # node_id -> 目录卡
        self.audit = []

    def _log(self, actor, action, node_id, detail=""):
        self.audit.append({"ts": int(self.clock()), "actor": actor,
                           "action": action, "node": node_id, "detail": detail})

    # --- 平台圈 ---
    def platform_switch(self, on, actor="platform"):
        self.platform_on = bool(on)
        self._log(actor, "platform_on" if on else "platform_off", "-")
        return self.platform_on

    def vendor_approve(self, node_id, actor="platform"):
        if node_id not in self.nodes:
            raise KeyError(node_id)
        self.vendor_approved.add(node_id)
        self._log(actor, "vendor_approve", node_id)

    # --- 目录卡登记（统一插座） ---
    def register(self, node_id, owner, node_type, name, protocols,
                 endpoint_label, key_ref, scopes=("read",)):
        if node_type not in NODE_TYPES:
            raise ValueError(f"unknown node_type: {node_type}")
        if _SECRET_RE.search(key_ref or ""):
            raise ValueError("key value rejected: fingerprint reference only")
        if any(m in (endpoint_label or "") for m in _BUS_MARKERS):
            raise ValueError("bus endpoint must never be exposed to ecosystem")
        protos = list(protocols)
        if not protos:
            raise ValueError("at least one protocol required (mcp/api)")
        for p in protos:
            if p in LIGHT_PROTOCOLS:
                if node_type not in ("kb", "vendor_app"):
                    raise ValueError(f"light protocol {p} is data-nodes only")
            elif p not in PROTOCOLS:
                raise ValueError(f"unknown protocol: {p}")
        bad = [s for s in scopes if s not in SCOPES]
        if bad:
            raise ValueError(f"unknown scopes: {bad}")
        if node_id in self.nodes:
            raise ValueError("node exists")
        self.nodes[node_id] = {
            "owner": owner, "type": node_type, "name": name,
            "protocols": protos, "endpoint": endpoint_label,
            "key_fp": hashlib.sha256(key_ref.encode()).hexdigest()[:16],
            "declared_scopes": list(scopes),
            "granted_scopes": [], "tier": "read_only",
            "authorized": False, "user_on": False, "revoked": False,
            "data_kept": True, "calls": [], "fails": 0,
            "circuit_open_until": 0, "exited": False,
        }
        self._log(owner, "register", node_id, f"{node_type}:{','.join(protos)}")
        return node_id

    def _get(self, node_id, owner):
        n = self.nodes[node_id]
        if n["owner"] != owner:
            raise PermissionError("not the node owner")
        return n

    # --- 用户圈：细粒度授权 + 开关 + 梯队 ---
    def authorize(self, node_id, owner, scopes):
        n = self._get(node_id, owner)
        bad = [s for s in scopes if s not in n["declared_scopes"]]
        if bad:
            raise ValueError(f"scopes beyond catalogue card: {bad}")
        n["granted_scopes"] = list(scopes)
        n["authorized"] = True
        n["revoked"] = False
        self._log(owner, "authorize", node_id, ",".join(scopes))

    def revoke_scope(self, node_id, owner, scope):
        n = self._get(node_id, owner)
        if scope in n["granted_scopes"]:
            n["granted_scopes"].remove(scope)
        self._log(owner, "revoke_scope", node_id, scope)

    def set_tier(self, node_id, owner, tier):
        n = self._get(node_id, owner)
        if tier not in TIERS:
            raise ValueError(f"unknown tier: {tier}")
        # 升档须已授权；降档随时（收紧不设门）
        if TIERS.index(tier) > TIERS.index(n["tier"]) and not n["authorized"]:
            raise PermissionError("authorize before raising tier")
        n["tier"] = tier
        self._log(owner, "set_tier", node_id, tier)

    def user_switch(self, node_id, owner, on):
        n = self._get(node_id, owner)
        if on and not n["authorized"]:
            raise PermissionError("re-authorization required before switching on")
        n["user_on"] = bool(on)
        if not on:  # 关即断连：授权失效、数据保留、留痕
            n["authorized"] = False
            n["granted_scopes"] = []
            n["data_kept"] = True
        self._log(owner, "user_on" if on else "user_off_cut", node_id)
        return n["user_on"]

    def revoke(self, node_id, actor):
        n = self.nodes[node_id]
        n["revoked"] = True
        n["user_on"] = False
        n["authorized"] = False
        n["granted_scopes"] = []
        self._log(actor, "revoke", node_id)

    # --- 调用闸：三圈 + scope + 梯队 + 限速 + 熔断 ---
    def can_call(self, node_id, scope, irreversible=False):
        n = self.nodes.get(node_id)
        if not n or n["exited"] or n["revoked"]:
            return False, "node_unavailable"
        if not self.platform_on:
            return False, "platform_off"
        if node_id not in self.vendor_approved:
            return False, "vendor_not_approved"
        if not (n["authorized"] and n["user_on"]):
            return False, "user_not_on"
        if scope not in n["granted_scopes"]:
            return False, "scope_not_granted"
        if scope in ("write", "act") and n["tier"] == "read_only":
            return False, "tier_read_only"
        if irreversible and n["tier"] == "read_only":
            return False, "irreversible_needs_confirm"
        now = self.clock()
        if now < n["circuit_open_until"]:
            return False, "circuit_open"
        recent = [t for t in n["calls"] if now - t < self.window_s]
        if len(recent) >= self.quota:
            return False, "rate_limited"
        return True, "ok"

    def call(self, node_id, scope, irreversible=False, fail=False):
        ok, why = self.can_call(node_id, scope, irreversible)
        n = self.nodes[node_id]
        if not ok:
            self._log(n["owner"], "call_blocked", node_id, why)
            raise PermissionError(why)
        n["calls"].append(self.clock())
        if fail:
            n["fails"] += 1
            if n["fails"] >= self.fail_threshold:
                n["circuit_open_until"] = self.clock() + self.cooldown_s
                n["fails"] = 0
                self._log(n["owner"], "circuit_trip", node_id)
            self._log(n["owner"], "call_fail", node_id, scope)
            raise RuntimeError("node call failed")
        n["fails"] = 0
        self._log(n["owner"], "call_ok", node_id, scope)
        return {"node": node_id, "scope": scope, "verdict": "ok"}

    # --- 数据面：管理员超集同路，但不看他人原始数据 ---
    def read_payload(self, node_id, actor, is_admin=False):
        n = self.nodes[node_id]
        if actor != n["owner"]:
            # 管理员也拒：超集是功能超集，不是数据超集
            self._log(actor, "payload_denied", node_id,
                      "admin" if is_admin else "other")
            raise PermissionError("raw payload is owner-only, admin included")
        return {"node": node_id, "owner": actor, "data_kept": n["data_kept"]}

    # --- 退出：归还+删除双证明 ---
    def exit_node(self, node_id, owner, return_proof_hash, delete_proof_hash):
        n = self._get(node_id, owner)
        if not return_proof_hash or not delete_proof_hash:
            raise ValueError("exit requires data-return and deletion proofs")
        n["exited"] = True
        n["user_on"] = False
        n["authorized"] = False
        n["data_kept"] = False
        self.vendor_approved.discard(node_id)
        self._log(owner, "exit", node_id,
                  f"return={return_proof_hash[:8]} delete={delete_proof_hash[:8]}")
        return True
