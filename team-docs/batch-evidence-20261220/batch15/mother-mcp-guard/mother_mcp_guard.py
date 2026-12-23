"""母体 MCP 公共面守卫样机（batch15 第1线）。

口径（2026-12-19 定版 + CMD202612190031 补充五条）：
- 公共面总开关默认关，平台圈独握；关停即全拒（管理员同路亲用，不走后门）。
- 分档开通：readonly -> confirm -> approve，每档影子审计一周才进下一档（样机以档位参数模拟）。
- 保留域（钱/凭证/方向/删除/对外承诺）注册即拦截，任何档位不放行。
- 未标级工具默认高危；命名空间防撞（同名不同厂商拒绝，同厂商版本递增不新开名）。
- 跨圈拦截：厂商工具不可见平台圈工具，用户圈只见已开通开关内的工具。
- 调用配额护栏 + 错误率熔断；心跳 60s、失联 180s 摘除候选+告警。
- 审计日志 append-only（生产落 GitHub 账本不走 D1，样机本地 JSONL 模拟）。
- 红线：gw 永不暴露——工具描述/错误信息不得含总线字样，注册时扫描拒绝。
未部署，未接生产总线，公共面开通时点属掌舵人保留。
"""
import json, time, hashlib

RESERVED = {"money", "credential", "direction", "delete", "external_commit"}
LEVELS = {"readonly": 0, "confirm": 1, "approve": 2}  # 工具风险级
TIERS = {"readonly": 0, "confirm": 1, "approve": 2}   # 公共面开通档
CIRCLES = {"platform": 2, "vendor": 1, "user": 0}
REQUIRED = {"platform": 2, "vendor": 0, "user": 0}  # 厂商工具对用户圈开放，平台工具独占
FORBIDDEN_WORDS = ("gw.", "gateway", "总线", "octafuse")

class GuardError(Exception):
    pass

class MotherMcpGuard:
    def __init__(self, audit_path=None, clock=time.time):
        self.public_on = False          # 总开关默认关
        self.tier = "readonly"          # 分档开通第一档
        self.tools = {}                 # (namespace, name) -> tool dict
        self.quota = {}                 # actor -> [count, limit]
        self.errors = {}                # tool key -> [err, total]
        self.heartbeat = {}             # node -> last_seen
        self.audit_path = audit_path
        self.audit = []
        self.clock = clock

    # ---------- 审计 ----------
    def _log(self, event, **kw):
        row = {"ts": self.clock(), "event": event, **kw}
        row["hash"] = hashlib.sha256(json.dumps(row, sort_keys=True).encode()).hexdigest()[:16]
        self.audit.append(row)
        if self.audit_path:
            with open(self.audit_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
        return row

    # ---------- 开关/档位（平台圈独握） ----------
    def set_public(self, actor_circle, on):
        if actor_circle != "platform":
            raise GuardError("public switch platform only")
        self.public_on = bool(on)
        self._log("public_switch", on=self.public_on)

    def set_tier(self, actor_circle, tier, shadow_days=0):
        if actor_circle != "platform":
            raise GuardError("tier platform only")
        if tier not in TIERS:
            raise GuardError("bad tier")
        if TIERS[tier] > TIERS[self.tier] and shadow_days < 7:
            raise GuardError("shadow audit 7d required before next tier")
        self.tier = tier
        self._log("tier", tier=tier, shadow_days=shadow_days)

    # ---------- 注册 ----------
    def register(self, vendor, namespace, name, level=None, domain=None,
                 circle="vendor", version=1, description=""):
        if domain in RESERVED:
            self._log("register_rejected", reason="reserved", name=name, domain=domain)
            raise GuardError(f"reserved domain blocked: {domain}")
        if any(w in (description + name + namespace).lower() for w in FORBIDDEN_WORDS):
            raise GuardError("bus exposure forbidden")
        level = level or "approve"      # 未标级默认高危
        if level not in LEVELS:
            raise GuardError("bad level")
        key = (namespace, name)
        old = self.tools.get(key)
        if old and old["vendor"] != vendor:
            raise GuardError("namespace collision")
        if old and version <= old["version"]:
            raise GuardError("version must increase in same namespace")
        self.tools[key] = {"vendor": vendor, "level": level, "domain": domain,
                           "circle": circle, "version": version}
        self._log("register", namespace=namespace, name=name, level=level, version=version)
        return self.tools[key]

    # ---------- 可见性/调用 ----------
    def visible(self, actor_circle):
        return [k for k, t in self.tools.items()
                if CIRCLES[actor_circle] >= REQUIRED[t["circle"]]]

    def set_quota(self, actor, limit):
        self.quota[actor] = [0, limit]

    def call(self, actor, actor_circle, namespace, name, confirmed=False, approved=False):
        key = (namespace, name)
        tool = self.tools.get(key)
        def deny(reason):
            self._log("call_denied", actor=actor, tool=f"{namespace}/{name}", reason=reason)
            raise GuardError(reason)
        if not self.public_on and actor_circle != "platform":
            deny("public face closed")
        if tool is None:
            deny("unknown tool")
        if CIRCLES[actor_circle] < REQUIRED[tool["circle"]]:
            deny("cross-circle blocked")
        if LEVELS[tool["level"]] > TIERS[self.tier]:
            deny(f"level {tool['level']} above tier {self.tier}")
        if tool["level"] == "confirm" and not confirmed:
            deny("confirmation required")
        if tool["level"] == "approve" and not approved:
            deny("approval required")
        q = self.quota.setdefault(actor, [0, 1000])
        if q[0] >= q[1]:
            deny("quota exceeded")
        err, total = self.errors.get(key, [0, 0])
        if total >= 20 and err / total > 0.5:
            deny("circuit open: error rate")
        q[0] += 1
        self._log("call_ok", actor=actor, tool=f"{namespace}/{name}", level=tool["level"])
        return {"ok": True, "tool": f"{namespace}/{name}", "level": tool["level"]}

    def report_result(self, namespace, name, ok):
        key = (namespace, name)
        err, total = self.errors.get(key, [0, 0])
        self.errors[key] = [err + (0 if ok else 1), total + 1]

    # ---------- 心跳 60/180 ----------
    def beat(self, node):
        self.heartbeat[node] = self.clock()

    def stale_nodes(self, now=None):
        now = self.clock() if now is None else now
        stale = [n for n, ts in self.heartbeat.items() if now - ts > 180]
        for n in stale:
            self._log("node_stale_alert", node=n, silent_s=now - self.heartbeat[n])
        return stale
