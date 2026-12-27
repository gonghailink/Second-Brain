#!/usr/bin/env python3
"""用量计量 (图纸行: 用量计量) 本地原型.

会员系统管开关/档位, 总线只验票. 本模块只计量与配额判定:
- 事件先落账 (ledger-first), event_id 幂等去重, 重复不重复计量
- 配额/阈值走 config 注入不写死; 未知用户/功能 fail-closed 拒绝
- 80% 预警 / 90% 降级 / 95% 停非必要 (阈值可配)
- 管理员只看元数据汇总, 不看用户原始内容
- sellable=0, charging=false: 计量不等于收费, 首收须掌舵人裁定+法律闸
"""
import sys

DEFAULT_CONFIG = {
    "quotas": {"free": 100, "entry": 1000, "medium": 5000, "advanced": 20000},
    "warn_pct": 80, "degrade_pct": 90, "stop_pct": 95,
    "features": ["data", "engine", "storage"],
}

class UsageMeter:
    def __init__(self, config=None):
        cfg = dict(DEFAULT_CONFIG); cfg.update(config or {})
        self.quotas = dict(cfg["quotas"]); self.features = set(cfg["features"])
        self.warn, self.degrade, self.stop = cfg["warn_pct"], cfg["degrade_pct"], cfg["stop_pct"]
        self.users = {}      # user -> tier
        self.used = {}       # (user, feature) -> units
        self.ledger = []     # 落账事件
        self.seen = set()    # event_id 去重
        self.sellable = 0; self.charging = False

    def register(self, user, tier):
        if tier not in self.quotas: return {"ok": False, "reason": "unknown_tier"}
        self.users[user] = tier; return {"ok": True, "tier": tier}

    def _pct(self, user):
        quota = self.quotas[self.users[user]]
        total = sum(v for (u, _), v in self.used.items() if u == user)
        return (100.0 * total / quota if quota else 100.0), total, quota

    def level(self, user):
        if user not in self.users: return "unknown"
        pct, _, _ = self._pct(user)
        if pct >= self.stop: return "stopped"
        if pct >= self.degrade: return "degraded"
        if pct >= self.warn: return "warn"
        return "normal"

    def record(self, event_id, user, feature, units, essential=False):
        if user not in self.users: return {"ok": False, "reason": "unknown_user_fail_closed"}
        if feature not in self.features: return {"ok": False, "reason": "unknown_feature_fail_closed"}
        if units <= 0: return {"ok": False, "reason": "bad_units"}
        if event_id in self.seen: return {"ok": True, "dedup": True, "charged_units": 0}
        lvl = self.level(user)
        if lvl == "stopped" and not essential:
            return {"ok": False, "reason": "quota_stop_non_essential", "level": lvl}
        if lvl == "degraded" and not essential and units > 10:
            return {"ok": False, "reason": "quota_degraded_bulk", "level": lvl}
        # 先落账再计量
        self.seen.add(event_id)
        self.ledger.append({"event_id": event_id, "user": user, "feature": feature, "units": units})
        self.used[(user, feature)] = self.used.get((user, feature), 0) + units
        pct, total, quota = self._pct(user)
        return {"ok": True, "dedup": False, "total": total, "quota": quota,
                "pct": round(pct, 1), "level": self.level(user),
                "sellable": self.sellable, "charging": self.charging}

    def admin_summary(self):
        # 只元数据: 人数/总量/分级计数, 无用户原始内容
        levels = {}
        for u in self.users: levels[self.level(u)] = levels.get(self.level(u), 0) + 1
        return {"users": len(self.users), "events": len(self.ledger),
                "total_units": sum(self.used.values()), "levels": levels,
                "raw_data": None, "sellable": 0, "charging": False}

def selftest():
    checks = []
    def ck(name, cond): checks.append((name, bool(cond)))
    m = UsageMeter()
    ck("register", m.register("u1", "free")["ok"])
    ck("bad_tier_reject", not m.register("u2", "vip")["ok"])
    ck("unknown_user_fail_closed", not m.record("e0", "ghost", "data", 1)["ok"])
    ck("unknown_feature_fail_closed", not m.record("e0b", "u1", "hack", 1)["ok"])
    r = m.record("e1", "u1", "data", 50)
    ck("record_ledger_first", r["ok"] and r["total"] == 50 and len(m.ledger) == 1)
    r2 = m.record("e1", "u1", "data", 50)
    ck("dedup_idempotent", r2["dedup"] and r2["charged_units"] == 0)
    m.record("e2", "u1", "engine", 35)  # 85/100
    ck("warn_80", m.level("u1") == "warn")
    m.record("e3", "u1", "data", 7)     # 92/100
    ck("degrade_90", m.level("u1") == "degraded")
    ck("degraded_bulk_reject", not m.record("e4", "u1", "data", 50)["ok"])
    m.record("e5", "u1", "data", 5, essential=True)  # 97/100
    ck("stop_95", m.level("u1") == "stopped")
    ck("stopped_non_essential_reject", not m.record("e6", "u1", "data", 1)["ok"])
    ck("stopped_essential_allowed", m.record("e7", "u1", "data", 1, essential=True)["ok"])
    # 配额不写死: 改 config 逻辑不变
    m2 = UsageMeter({"quotas": {"free": 10}, "features": ["data"]})
    m2.register("a", "free"); m2.record("x1", "a", "data", 9)
    ck("config_quota_flexible", m2.level("a") == "degraded")
    s = m.admin_summary()
    ck("admin_metadata_only", s["raw_data"] is None and s["sellable"] == 0 and not s["charging"])
    passed = sum(1 for _, ok in checks if ok)
    for name, ok in checks: print(("PASS " if ok else "FAIL ") + name)
    print(f"selftest {passed}/{len(checks)} sellable=0 charging=false")
    return 0 if passed == len(checks) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
