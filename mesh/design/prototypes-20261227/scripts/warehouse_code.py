#!/usr/bin/env python3
"""用户仓生命周期: 注册自动免费仓, 付费自动升级付费仓 (James 2026-12-23 定版).
图纸行: 用户仓注册免费/付费升级; 储存全 Cloudflare (Artifacts活仓一人一仓+R2加密冷仓+D1索引);
退费/到期先降级不删, 主动删号保留30天可恢复到期再删; 配额/保留天数走config不写死;
管理员不能看别人原始数据. 真建仓等James点头: warehouse_created=false facade_ready=false
price=null sellable=0 charging=false. 本地代码不建真仓不部署不自销账."""
import sys

TIERS = ("free", "entry", "medium", "advanced")
DEFAULT_CONFIG = {  # 仅默认注入值, 会员系统灵活设置, 改数值不改代码
    "quota_mb": {"free": 4, "entry": 300, "medium": 1024, "advanced": 10240},
    "retention_days": 30,
}

class Warehouse:
    """一人一仓状态机: register->active(free); upgrade->active(付费档);
    downgrade->active(free,数据保留,超配额只读不删);
    request_delete->pending_delete; recover(保留期内)->active; purge(满期)->purged."""
    def __init__(self, config=None):
        cfg = dict(DEFAULT_CONFIG)
        if config:
            cfg.update(config)
        self.config = cfg
        self.users = {}   # user_id -> record (本地样机内存态, 非真仓)
        self.audit = []   # 审计元数据, purge 后保留

    def _face(self, rec):
        quota = self.config["quota_mb"][rec["tier"]]
        return {"user_id": rec["user_id"], "state": rec["state"], "tier": rec["tier"],
                "quota_mb": quota, "used_mb": rec["used_mb"],
                "over_quota": rec["used_mb"] > quota,
                "read_only": rec["state"] != "active" or rec["used_mb"] > quota,
                "storage": "cloudflare:artifacts+r2+d1 (planned, not created)",
                "warehouse_created": False, "facade_ready": False,
                "real_creation_requires_james_nod": True,
                "price_cents": None, "purchasable": False,
                "sellable": 0, "charging": False}

    def register(self, user_id):
        if not user_id or not isinstance(user_id, str):
            return {"ok": False, "reason": "bad_user_id"}
        if user_id in self.users:  # 重复注册幂等, 不重建不清空
            return {"ok": True, "idempotent": True, **self._face(self.users[user_id])}
        rec = {"user_id": user_id, "state": "active", "tier": "free",
               "used_mb": 0, "delete_day": None}
        self.users[user_id] = rec
        self.audit.append({"event": "register_free", "user_id": user_id})
        return {"ok": True, "idempotent": False, **self._face(rec)}

    def upgrade(self, user_id, tier):
        rec = self.users.get(user_id)
        if rec is None:
            return {"ok": False, "reason": "unknown_user"}
        if tier not in TIERS or tier == "free":
            return {"ok": False, "reason": "bad_tier"}
        if rec["state"] != "active":
            return {"ok": False, "reason": "not_active", "state": rec["state"]}
        rec["tier"] = tier  # 付费成功由会员系统回调触发, 本地只改档不收费
        self.audit.append({"event": "upgrade", "user_id": user_id, "tier": tier})
        return {"ok": True, **self._face(rec)}

    def downgrade(self, user_id, cause="expiry"):
        rec = self.users.get(user_id)
        if rec is None:
            return {"ok": False, "reason": "unknown_user"}
        if cause not in ("expiry", "refund"):
            return {"ok": False, "reason": "bad_cause"}
        rec["tier"] = "free"  # 先降级不删数据; 超配额只读不删
        self.audit.append({"event": "downgrade", "user_id": user_id, "cause": cause})
        return {"ok": True, "data_retained": True, **self._face(rec)}

    def write(self, user_id, mb):
        rec = self.users.get(user_id)
        if rec is None:
            return {"ok": False, "reason": "unknown_user"}
        if rec["state"] != "active":
            return {"ok": False, "reason": "not_active", "state": rec["state"]}
        if mb <= 0:
            return {"ok": False, "reason": "bad_mb"}
        if rec["used_mb"] + mb > self.config["quota_mb"][rec["tier"]]:
            return {"ok": False, "reason": "over_quota_read_only"}
        rec["used_mb"] += mb
        return {"ok": True, **self._face(rec)}

    def request_delete(self, user_id, day):
        rec = self.users.get(user_id)
        if rec is None:
            return {"ok": False, "reason": "unknown_user"}
        if rec["state"] == "pending_delete":  # 幂等, 不重置保留期
            return {"ok": True, "idempotent": True, **self._face(rec)}
        rec["state"] = "pending_delete"
        rec["delete_day"] = day
        self.audit.append({"event": "request_delete", "user_id": user_id, "day": day})
        return {"ok": True, "idempotent": False,
                "retention_days": self.config["retention_days"], **self._face(rec)}

    def recover(self, user_id, day):
        rec = self.users.get(user_id)
        if rec is None or rec["state"] != "pending_delete":
            return {"ok": False, "reason": "not_pending_delete"}
        if day - rec["delete_day"] >= self.config["retention_days"]:
            return {"ok": False, "reason": "retention_expired"}
        rec["state"] = "active"; rec["delete_day"] = None
        self.audit.append({"event": "recover", "user_id": user_id, "day": day})
        return {"ok": True, **self._face(rec)}

    def purge(self, user_id, day):
        rec = self.users.get(user_id)
        if rec is None or rec["state"] != "pending_delete":
            return {"ok": False, "reason": "not_pending_delete"}
        if day - rec["delete_day"] < self.config["retention_days"]:
            return {"ok": False, "reason": "retention_not_expired"}  # 未满拒删
        del self.users[user_id]  # 到期删腾免费空间, 审计元数据保留
        self.audit.append({"event": "purge", "user_id": user_id, "day": day})
        return {"ok": True, "purged": True, "audit_retained": True,
                "warehouse_created": False, "sellable": 0, "charging": False}

    def sweep_due(self, day):
        return sorted(u for u, r in self.users.items()
                      if r["state"] == "pending_delete"
                      and day - r["delete_day"] >= self.config["retention_days"])

    def admin_view(self, user_id):
        rec = self.users.get(user_id)
        if rec is None:
            return {"ok": False, "reason": "unknown_user"}
        face = self._face(rec)  # 管理员只看元数据, 原始数据永不外露
        return {"ok": True, "raw_data": None, "raw_data_access": "denied", **face}

def selftest():
    c = []
    w = Warehouse()
    r = w.register("u1")
    c.append(r["ok"] and r["tier"] == "free" and r["state"] == "active")
    c.append(r["warehouse_created"] is False and r["facade_ready"] is False
             and r["real_creation_requires_james_nod"] is True)
    c.append(r["price_cents"] is None and r["sellable"] == 0 and r["charging"] is False)
    c.append(w.register("u1")["idempotent"] is True)          # 重复注册幂等
    c.append(w.register("")["ok"] is False)                    # 坏用户拒
    c.append(w.write("u1", 3)["ok"] is True)
    c.append(w.write("u1", 2)["ok"] is False)                  # 免费配额满拒写
    u = w.upgrade("u1", "entry")
    c.append(u["ok"] and u["tier"] == "entry" and u["quota_mb"] > r["quota_mb"])
    c.append(w.write("u1", 2)["ok"] is True)                   # 升级后可写
    c.append(w.upgrade("u1", "gold")["ok"] is False)           # 坏档拒
    c.append(w.upgrade("nobody", "entry")["ok"] is False)      # 未知用户拒
    d = w.downgrade("u1", "refund")
    c.append(d["ok"] and d["tier"] == "free" and d["data_retained"] is True
             and d["used_mb"] == 5)                            # 退费降级数据保留
    c.append(d["over_quota"] is True and d["read_only"] is True)  # 超配额只读不删
    c.append(w.downgrade("u1", "hack")["ok"] is False)
    c.append(w.request_delete("u1", day=100)["ok"] is True)
    c.append(w.request_delete("u1", day=110)["idempotent"] is True)
    c.append(w.write("u1", 1)["ok"] is False)                  # pending 期间拒写
    c.append(w.purge("u1", day=129)["ok"] is False)            # 未满30天拒删
    c.append(w.recover("u1", day=129)["ok"] is True)           # 29天可恢复
    w.request_delete("u1", day=200)
    c.append(w.recover("u1", day=230)["ok"] is False)          # 满30天恢复拒
    c.append(w.sweep_due(day=230) == ["u1"])                   # 扫到期清单
    p = w.purge("u1", day=230)
    c.append(p["ok"] and p["purged"] and p["audit_retained"] is True)
    c.append(any(a["event"] == "purge" for a in w.audit))      # 审计保留
    a = Warehouse().admin_view("x")
    w2 = Warehouse({"quota_mb": {"free": 123, "entry": 456, "medium": 1, "advanced": 1},
                    "retention_days": 7})
    c.append(w2.register("u2")["quota_mb"] == 123)             # config 改配额逻辑不变
    w2.request_delete("u2", day=0)
    c.append(w2.purge("u2", day=6)["ok"] is False and w2.purge("u2", day=7)["ok"] is True)
    w3 = Warehouse(); w3.register("u3")
    av = w3.admin_view("u3")
    c.append(av["raw_data"] is None and av["raw_data_access"] == "denied")
    c.append(a["ok"] is False)
    print(f"selftest {sum(c)}/{len(c)} warehouse_created=false facade_ready=false sellable=0 charging=false")
    return 0 if all(c) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
