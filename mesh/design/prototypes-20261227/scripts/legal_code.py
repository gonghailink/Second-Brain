#!/usr/bin/env python3
"""法律审核闸代码:上线前法律审核硬门,未过 sellable 锁0,首收归掌舵人裁.
图纸行:法律审核闸. 本地准备,未提交审核不冒充已过.
"""
GATES = ["terms","privacy","refund","data_use","user_data","payment",
         "agency","shop_ads","content","call","cross_border","minor"]
def check(evidence, config=None):
    config = config or {}
    missing = [g for g in GATES if not (evidence or {}).get(g)]
    legal_pass = not missing
    first_charge_approved = bool(config.get("first_charge_approved_by_james"))
    sellable = 1 if (legal_pass and first_charge_approved) else 0
    return {"legal_pass": legal_pass, "missing": missing,
            "sellable": sellable, "charging": bool(sellable),
            "reason": "ok" if sellable else ("legal_missing" if missing else "first_charge_pending")}
def selftest():
    full = {g: True for g in GATES}
    t = [len(GATES) == 12,
         check({})["sellable"] == 0,
         check({})["missing"] == GATES,
         not check(full)["charging"],
         check(full)["reason"] == "first_charge_pending",
         check(full, {"first_charge_approved_by_james": True})["sellable"] == 1,
         check({**full, "privacy": False},
               {"first_charge_approved_by_james": True})["sellable"] == 0,
         check(None)["legal_pass"] is False,
         check(full)["legal_pass"] is True,
         check({**full, "call": None})["missing"] == ["call"]]
    print(f"selftest {sum(t)}/{len(t)} sellable=0")
    return all(t)
if __name__ == "__main__":
    import sys; sys.exit(0 if selftest() else 1)
