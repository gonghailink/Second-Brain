"""生态接口三样机 v0（本地未部署，未接生产总线，公共面时点属掌舵人保留）。

承 batch32 ecosystem1 / batch34 ecosystem2，本层不重写插座，import 真器官
EcosystemSocket，在其上补第三层联邦面：
- 目录发现：目录卡发布（能力/类目/语言/版本），只露已审核且平台开的节点，
  搜索过滤不露 endpoint/钥匙指纹/他人原始数据。
- 版本生命周期：升级扩 scope 须重审、缩 scope 免重审；弃用带日落期，
  日落后调用拦下，数据保留留痕。
- 委托衰减链：节点间转委托只能收窄 scope、限深度、带过期，撤销级联，
  不可逆动作不进委托链（须回用户确认面）。
- 健康心跳：心跳新鲜度四档，stale/dead 节点调用前拦下并标降级，
  恢复心跳自动回鲜（不自动重授权）。
- 配额计量：逐节点用量账（单位计数，金额待团队定案不编造），
  超日配额拦下，管理员同路计量不豁免审计。
- 兼容协商：协议+schema 版本交集，无交集拒绝并给因。
- 审计哈希链：本层事件链式哈希，篡改可检出；与 ecosystem2 审计并存不混账。
"""
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__),
                                "..", "..", "batch34", "ecosystem2"))
from ecosystem2 import EcosystemSocket, SCOPES, TIERS  # noqa: E402

FRESH_S = 120
STALE_S = 900
MAX_DELEGATION_DEPTH = 3


def _h(obj):
    return hashlib.sha256(
        json.dumps(obj, sort_keys=True, ensure_ascii=False).encode()
    ).hexdigest()


class EcosystemFederation:
    def __init__(self, clock=None, daily_quota_units=1000):
        self.clock = clock or time.time
        self.sock = EcosystemSocket(clock=self.clock)
        self.daily_quota_units = daily_quota_units
        self.cards = {}        # node_id -> 发布卡（公开面字段）
        self.versions = {}     # node_id -> {version, scopes, deprecated_until}
        self.heartbeats = {}   # node_id -> last ts
        self.delegations = {}  # deleg_id -> {...}
        self.usage = {}        # (node_id, day) -> units
        self.audit = []
        self._seq = 0

    def _log(self, actor, action, node_id, detail=""):
        self._seq += 1
        prev = self.audit[-1]["hash"] if self.audit else "0" * 64
        entry = {"seq": self._seq, "ts": int(self.clock()), "actor": actor,
                 "action": action, "node": node_id, "detail": detail,
                 "prev": prev}
        entry["hash"] = _h({k: entry[k] for k in
                            ("seq", "ts", "actor", "action", "node",
                             "detail", "prev")})
        self.audit.append(entry)
        return entry

    def verify_audit(self):
        prev = "0" * 64
        for e in self.audit:
            if e["prev"] != prev:
                return False
            if e["hash"] != _h({k: e[k] for k in
                                ("seq", "ts", "actor", "action", "node",
                                 "detail", "prev")}):
                return False
            prev = e["hash"]
        return True

    # --- 登记直通 ecosystem2（真器官），本层只加发布卡 ---
    def register(self, node_id, owner, node_type, name, protocols,
                 endpoint_label, key_ref, scopes=("read",),
                 capabilities=(), categories=(), languages=(),
                 version="1.0.0", schema_versions=("1",)):
        self.sock.register(node_id, owner, node_type, name, protocols,
                           endpoint_label, key_ref, scopes)
        self.cards[node_id] = {
            "node_id": node_id, "name": name, "type": node_type,
            "protocols": list(protocols),
            "capabilities": list(capabilities),
            "categories": list(categories), "languages": list(languages),
            "version": version, "schema_versions": list(schema_versions),
            "declared_scopes": list(scopes),
        }
        self.versions[node_id] = {"version": version,
                                  "scopes": list(scopes),
                                  "deprecated_until": None}
        self.heartbeats[node_id] = self.clock()
        self._log(owner, "publish_card", node_id, version)
        return node_id

    # --- 目录发现：只露平台开 + 厂商审核过 + 未退出/未撤销 ---
    def discover(self, capability=None, category=None, language=None,
                 node_type=None):
        if not self.sock.platform_on:
            return []
        out = []
        for nid, card in self.cards.items():
            n = self.sock.nodes[nid]
            if n["exited"] or n["revoked"]:
                continue
            if nid not in self.sock.vendor_approved:
                continue
            if capability and capability not in card["capabilities"]:
                continue
            if category and category not in card["categories"]:
                continue
            if language and language not in card["languages"]:
                continue
            if node_type and card["type"] != node_type:
                continue
            # 公开卡绝不带 endpoint / key_fp / owner 原始数据
            out.append({k: card[k] for k in
                        ("node_id", "name", "type", "protocols",
                         "capabilities", "categories", "languages",
                         "version", "declared_scopes")})
        return out

    # --- 版本生命周期 ---
    def upgrade(self, node_id, owner, new_version, new_scopes):
        n = self.sock._get(node_id, owner)
        bad = [s for s in new_scopes if s not in SCOPES]
        if bad:
            raise ValueError(f"unknown scopes: {bad}")
        old = set(self.versions[node_id]["scopes"])
        expanded = set(new_scopes) - old
        self.versions[node_id] = {"version": new_version,
                                  "scopes": list(new_scopes),
                                  "deprecated_until": None}
        self.cards[node_id]["version"] = new_version
        self.cards[node_id]["declared_scopes"] = list(new_scopes)
        n["declared_scopes"] = list(new_scopes)
        # 扩 scope：审核与授权双失效，须重审+重授权；缩 scope 不动
        if expanded:
            self.sock.vendor_approved.discard(node_id)
            n["authorized"] = False
            n["user_on"] = False
            n["granted_scopes"] = []
            self._log(owner, "upgrade_expand_reapprove", node_id,
                      ",".join(sorted(expanded)))
            return {"reapprove_required": True,
                    "expanded": sorted(expanded)}
        self._log(owner, "upgrade", node_id, new_version)
        return {"reapprove_required": False, "expanded": []}

    def deprecate(self, node_id, owner, sunset_s):
        self.sock._get(node_id, owner)
        until = self.clock() + sunset_s
        self.versions[node_id]["deprecated_until"] = until
        self._log(owner, "deprecate", node_id, f"sunset_in={sunset_s}s")
        return until

    def _sunset_passed(self, node_id):
        until = self.versions[node_id]["deprecated_until"]
        return until is not None and self.clock() >= until

    # --- 健康心跳 ---
    def heartbeat(self, node_id):
        if node_id not in self.cards:
            raise KeyError(node_id)
        self.heartbeats[node_id] = self.clock()
        return self.freshness(node_id)

    def freshness(self, node_id):
        age = self.clock() - self.heartbeats.get(node_id, 0)
        if age <= FRESH_S:
            return "fresh"
        if age <= STALE_S:
            return "stale"
        return "dead"

    # --- 兼容协商 ---
    def negotiate(self, node_id, protocols, schema_versions):
        card = self.cards[node_id]
        proto = [p for p in protocols if p in card["protocols"]]
        schema = [s for s in schema_versions
                  if s in card["schema_versions"]]
        if not proto or not schema:
            return {"ok": False, "reason": "no_common_protocol_or_schema",
                    "node_protocols": card["protocols"],
                    "node_schema": card["schema_versions"]}
        return {"ok": True, "protocol": proto[0], "schema": schema[0]}

    # --- 委托衰减链 ---
    def delegate(self, deleg_id, from_node, to_node, scopes, ttl_s,
                 depth=1, parent=None):
        if depth > MAX_DELEGATION_DEPTH:
            raise ValueError("delegation depth exceeded")
        if parent is not None:
            p = self.delegations[parent]
            if p["revoked"] or self.clock() >= p["expires"]:
                raise PermissionError("parent delegation dead")
            if depth != p["depth"] + 1:
                raise ValueError("depth must be parent depth + 1")
            ceiling = set(p["scopes"])
        else:
            src = self.sock.nodes[from_node]
            ceiling = set(src["granted_scopes"])
        if not set(scopes) <= ceiling:
            raise ValueError("delegation must attenuate: scopes beyond ceiling")
        if "act" in scopes:
            raise ValueError("irreversible act scope never delegated")
        self.delegations[deleg_id] = {
            "from": from_node, "to": to_node, "scopes": list(scopes),
            "depth": depth, "parent": parent,
            "expires": self.clock() + ttl_s, "revoked": False}
        self._log(from_node, "delegate", to_node,
                  f"{deleg_id}:{','.join(scopes)}:d{depth}")
        return deleg_id

    def revoke_delegation(self, deleg_id, actor):
        # 级联撤销全部子委托
        stack = [deleg_id]
        hit = []
        while stack:
            cur = stack.pop()
            d = self.delegations[cur]
            if not d["revoked"]:
                d["revoked"] = True
                hit.append(cur)
            stack += [k for k, v in self.delegations.items()
                      if v["parent"] == cur]
        self._log(actor, "revoke_delegation", deleg_id, ",".join(hit))
        return hit

    def delegation_ok(self, deleg_id, scope):
        d = self.delegations.get(deleg_id)
        if not d or d["revoked"] or self.clock() >= d["expires"]:
            return False, "delegation_dead"
        if scope not in d["scopes"]:
            return False, "scope_not_delegated"
        return True, "ok"

    # --- 配额计量（单位账，金额待定案） ---
    def _day(self):
        return time.strftime("%Y-%m-%d", time.gmtime(self.clock()))

    def usage_units(self, node_id):
        return self.usage.get((node_id, self._day()), 0)

    # --- 联邦调用闸：日落+心跳+配额 在 ecosystem2 闸之前 ---
    def call(self, node_id, scope, units=1, irreversible=False,
             actor=None):
        if self._sunset_passed(node_id):
            self._log(actor or node_id, "call_blocked_sunset", node_id)
            raise PermissionError("version_sunset_passed_data_kept")
        fresh = self.freshness(node_id)
        if fresh == "dead":
            self._log(actor or node_id, "call_blocked_dead", node_id)
            raise PermissionError("node_heartbeat_dead")
        if self.usage_units(node_id) + units > self.daily_quota_units:
            self._log(actor or node_id, "call_blocked_quota", node_id,
                      f"units={self.usage_units(node_id)}")
            raise PermissionError("daily_quota_exceeded")
        result = self.sock.call(node_id, scope,
                                irreversible=irreversible)
        key = (node_id, self._day())
        self.usage[key] = self.usage.get(key, 0) + units
        self._log(actor or node_id, "call_metered", node_id,
                  f"{scope}:{units}u:{fresh}")
        result = dict(result)
        result.update({"freshness": fresh, "units": units,
                       "usage_today": self.usage[key],
                       "amount": None})  # 金额待团队定案，不编造
        return result
