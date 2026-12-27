#!/usr/bin/env python3
"""数据源代理开关代码(本地准备,未部署)。
图纸行:数据源代理开关。定版:代理是开关默认关;资格只厂商/开发者且有用户体量,
普通付费用户开关只自用无转售权;分成平台>=60%可至70%代理留其余,数值灵活配置不写死;
军师API永不卖,只卖其它引擎数据;法律闸+首收裁定前 sellable=0。会员管开关,总线只验票。
"""
import sys

DEFAULTS = {"platform_share_min": 0.60, "platform_share_max": 0.70,
            "min_user_base": 1, "sellable": 0, "charging": False}

def agency_verdict(user, cfg=None):
    c = {**DEFAULTS, **(cfg or {})}
    if not user.get("agency_switch"):
        return {"allowed": False, "reason": "switch_off_default", "resale": False}
    if user.get("kind") not in ("vendor", "developer"):
        return {"allowed": False, "reason": "self_use_only_no_resale", "resale": False}
    if (user.get("user_base") or 0) < c["min_user_base"]:
        return {"allowed": False, "reason": "no_user_base", "resale": False}
    if not user.get("legal_gate_passed"):
        return {"allowed": False, "reason": "legal_gate", "resale": False}
    share = user.get("platform_share", c["platform_share_min"])
    if not (c["platform_share_min"] <= share <= c["platform_share_max"]):
        return {"allowed": False, "reason": "share_out_of_range", "resale": False}
    return {"allowed": True, "reason": "ok", "resale": True,
            "platform_share": share, "agent_share": round(1 - share, 4),
            "sellable": c["sellable"], "charging": c["charging"]}

def sellable_item(item):
    if item in ("strategist_api", "junshi_api"):
        return {"sellable": False, "reason": "strategist_api_never_sold"}
    return {"sellable": False, "reason": "sellable_locked_0_until_first_charge_ruling"}

def selftest():
    base = {"agency_switch": True, "kind": "developer", "user_base": 100,
            "legal_gate_passed": True}
    cases = [
        (agency_verdict({})["reason"] == "switch_off_default", "default off"),
        (agency_verdict({**base, "kind": "paid_user"})["reason"] == "self_use_only_no_resale", "paid no resale"),
        (agency_verdict({**base, "user_base": 0})["reason"] == "no_user_base", "no base"),
        (agency_verdict({**base, "legal_gate_passed": False})["reason"] == "legal_gate", "legal"),
        (agency_verdict({**base, "platform_share": 0.5})["reason"] == "share_out_of_range", "share low"),
        (agency_verdict({**base, "platform_share": 0.8})["reason"] == "share_out_of_range", "share high"),
        (agency_verdict(base)["allowed"] and agency_verdict(base)["agent_share"] == 0.4, "60/40"),
        (agency_verdict({**base, "platform_share": 0.7})["agent_share"] == 0.3, "70/30"),
        (agency_verdict(base)["sellable"] == 0 and not agency_verdict(base)["charging"], "sellable0"),
        (sellable_item("strategist_api")["reason"] == "strategist_api_never_sold", "junshi never"),
        (not sellable_item("data_api")["sellable"], "data locked"),
        (agency_verdict({**base, "platform_share": 0.6}, {"platform_share_min": 0.65})["reason"] == "share_out_of_range", "config flexible"),
    ]
    bad = [n for ok, n in cases if not ok]
    print(f"selftest {len(cases)-len(bad)}/{len(cases)} bad={bad} sellable=0")
    return 0 if not bad else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else 0)
