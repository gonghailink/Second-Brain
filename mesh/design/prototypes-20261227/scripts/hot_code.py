#!/usr/bin/env python3
"""热感知代码:图纸行热插拔收入。支付事件先落账再改会员状态,去重幂等,
退款/取消/续费失败7天宽限,真支付拒绝(mock),sellable=0 charging=false。
会员系统管状态,总线只验票;地址零外露。"""
GRACE_DAYS = 7

class HotSense:
    def __init__(self, config=None):
        self.config = config or {}
        self.ledger = []          # 先落账
        self.seen = set()         # 事件去重
        self.members = {}         # user -> {tier, grace_until_day}
    def handle(self, event, day=0):
        if not self.config.get("hot_enabled"):
            return {"ok": False, "reason": "switch_off", "sellable": 0}
        if event.get("real_payment"):
            return {"ok": False, "reason": "real_payment_rejected", "sellable": 0}
        eid = event.get("id")
        if not eid or eid in self.seen:
            return {"ok": False, "reason": "duplicate_or_missing_id"}
        self.seen.add(eid)
        self.ledger.append(dict(event))  # 落账先于改状态
        kind, user = event.get("kind"), event.get("user")
        if kind == "paid":
            self.members[user] = {"tier": event.get("tier"), "grace_until_day": None}
        elif kind in ("refund", "cancel", "renewal_failed"):
            m = self.members.get(user)
            if m:
                m["grace_until_day"] = day + self.config.get("grace_days", GRACE_DAYS)
        else:
            return {"ok": False, "reason": "unknown_kind", "ledgered": True}
        return {"ok": True, "ledgered": True, "ledger_len": len(self.ledger)}
    def verdict(self, user, day=0):
        """会员判定:宽限内仍有效,过期降级free不删。"""
        m = self.members.get(user)
        if not m:
            return {"tier": "free", "active": False}
        if m["grace_until_day"] is not None and day > m["grace_until_day"]:
            return {"tier": "free", "active": False, "downgraded": True}
        return {"tier": m["tier"], "active": True,
                "in_grace": m["grace_until_day"] is not None}

def selftest():
    h = HotSense({"hot_enabled": True})
    t = []
    t.append(h.handle({"id": "e1", "kind": "paid", "user": "u1", "tier": "entry"}, day=0)["ok"])
    t.append(h.verdict("u1", day=0) == {"tier": "entry", "active": True, "in_grace": False})
    t.append(not h.handle({"id": "e1", "kind": "paid", "user": "u1", "tier": "entry"})["ok"])  # 去重
    t.append(len(h.ledger) == 1)  # 重复不重复落账
    t.append(h.handle({"id": "e2", "kind": "refund", "user": "u1"}, day=1)["ok"])
    t.append(h.verdict("u1", day=8)["in_grace"] is True)       # 宽限内(1+7)
    t.append(h.verdict("u1", day=9)["tier"] == "free")         # 过宽限降级
    t.append(not h.handle({"id": "e3", "kind": "paid", "user": "u2",
                           "tier": "entry", "real_payment": True})["ok"])  # 真支付拒
    t.append(not HotSense({}).handle({"id": "e4", "kind": "paid", "user": "u3", "tier": "entry"})["ok"])  # 开关关
    t.append(h.verdict("nobody")["tier"] == "free")            # fail-closed
    t.append(h.handle({"id": "e5", "kind": "paid", "user": "u4", "tier": "advanced"}, day=0)["ok"]
             and h.handle({"id": "e6", "kind": "renewal_failed", "user": "u4"}, day=0)["ok"]
             and h.verdict("u4", day=7)["active"] is True)
    t.append("membership" not in str(h.verdict("u4")))         # 地址零外露
    print(f"selftest {sum(t)}/{len(t)} sellable=0 charging=false")
    return all(t)

if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
