#!/usr/bin/env python3
"""手脚器官 (Freefall-style) 本地代码。图纸行: 手脚器官模块化导入总线。
形态: 装用户自己电脑, 网关只发任务收状态, 屏幕帧留用户层;
高级开关默认关 fail-closed; 先只读/指导, 动手须用户授权;
用户权限=用户AI权限, 会员档决定模式。本地准备, 未部署未装机实测。
"""
MODES = ("off", "read", "guide", "drive")
TIER_MODE = {"free": "off", "entry": "read", "medium": "guide", "advanced": "drive"}


def verdict(tier, switch_on, requested, user_authorized=False, paired=False):
    if not switch_on:
        return {"allowed": False, "reason": "switch_off_fail_closed", "mode": "off"}
    if not paired:
        return {"allowed": False, "reason": "not_paired", "mode": "off"}
    cap = TIER_MODE.get(tier, "off")
    if requested not in MODES or MODES.index(requested) > MODES.index(cap):
        return {"allowed": False, "reason": "tier_cap", "mode": cap}
    if requested == "drive" and not user_authorized:
        return {"allowed": False, "reason": "drive_needs_user_authorization", "mode": "guide"}
    return {"allowed": True, "reason": "ok", "mode": requested,
            "screen_frames": "user_layer_only", "bus": "task_and_status_only"}


def task_envelope(task, mode):
    # 网关只发任务收状态, 不带屏幕帧/凭证
    return {"task": task, "mode": mode, "screen_frame": None, "credential": None}


def selftest():
    n = 0
    assert verdict("advanced", False, "read", paired=True)["allowed"] is False; n += 1
    assert verdict("advanced", True, "read", paired=False)["reason"] == "not_paired"; n += 1
    assert verdict("free", True, "read", paired=True)["allowed"] is False; n += 1
    assert verdict("entry", True, "read", paired=True)["allowed"] is True; n += 1
    assert verdict("entry", True, "guide", paired=True)["allowed"] is False; n += 1
    assert verdict("medium", True, "guide", paired=True)["allowed"] is True; n += 1
    assert verdict("advanced", True, "drive", paired=True)["allowed"] is False; n += 1
    r = verdict("advanced", True, "drive", user_authorized=True, paired=True)
    assert r["allowed"] and r["screen_frames"] == "user_layer_only"; n += 1
    e = task_envelope("open app", "guide")
    assert e["screen_frame"] is None and e["credential"] is None; n += 1
    assert verdict("unknown", True, "read", paired=True)["allowed"] is False; n += 1
    print(f"selftest {n}/{n} sellable=0 charging=false installed=false")
    return 0


if __name__ == "__main__":
    raise SystemExit(selftest())
