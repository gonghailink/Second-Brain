#!/usr/bin/env python3
"""ERP内部可视化代码(本地准备,未部署)。
图纸行:ERP内部可视化。定版:ERP仅内部使用集成驾驶舱,五账只读可视化,
管理员超集可见,普通用户/公开面零外露;会员管开关,总线只验票 fail-closed;
真收入以订阅实数为准(当前0),不冒充;sellable=0 charging=false。
"""
import sys

LEDGERS = ("income", "subscriptions", "catalog", "switches", "audit")

def erp_view(user, data=None):
    if not user.get("erp_switch"):
        return {"visible": False, "reason": "switch_off_default", "ledgers": {}}
    if user.get("role") != "admin" or not user.get("internal"):
        return {"visible": False, "reason": "internal_only", "ledgers": {}}
    d = data or {}
    ledgers = {k: {"rows": len(d.get(k, [])), "readonly": True} for k in LEDGERS}
    income = sum(r.get("amount_cents", 0) for r in d.get("income", []))
    return {"visible": True, "reason": "ok", "ledgers": ledgers,
            "income_cents": income, "public_visible": False,
            "sellable": 0, "charging": False}

def erp_write(user, ledger, row):
    return {"allowed": False, "reason": "readonly_ledger"}

def selftest():
    admin = {"role": "admin", "internal": True, "erp_switch": True}
    data = {"income": [], "subscriptions": [], "catalog": [{"tier": "free"}],
            "switches": [{"name": "call"}], "audit": [{"act": "view"}]}
    cases = [
        erp_view(admin, data)["visible"] is True,
        erp_view(admin, data)["income_cents"] == 0,
        erp_view(admin, data)["public_visible"] is False,
        all(v["readonly"] for v in erp_view(admin, data)["ledgers"].values()),
        set(erp_view(admin, data)["ledgers"]) == set(LEDGERS),
        erp_view({"role": "user", "internal": False, "erp_switch": True}, data)["visible"] is False,
        erp_view({"role": "admin", "internal": False, "erp_switch": True}, data)["reason"] == "internal_only",
        erp_view({"role": "admin", "internal": True, "erp_switch": False}, data)["reason"] == "switch_off_default",
        erp_write(admin, "income", {"amount_cents": 100})["allowed"] is False,
        erp_view(admin, {"income": [{"amount_cents": 1500}]})["income_cents"] == 1500,
        erp_view(admin, data)["sellable"] == 0 and erp_view(admin, data)["charging"] is False,
        erp_view(admin)["ledgers"]["income"]["rows"] == 0,
    ]
    ok = sum(cases)
    print(f"selftest {ok}/{len(cases)}")
    return 0 if ok == len(cases) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
