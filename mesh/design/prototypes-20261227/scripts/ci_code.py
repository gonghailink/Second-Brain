#!/usr/bin/env python3
"""CI 闹钟代码（图纸行：CI整跑绿）本地准备明标。

口径：
- test job 绿 ≠ 整跑绿；整跑绿须 whole conclusion=success 且 macos job success。
- macos queued steps=0 cancelled = runner 容量，非代码红，不冒充代码失败。
- 闹钟窗内重跑五条件全过才许重跑，每窗至多一次；窗外不重跑。
- mesh-only push 被 paths-ignore 挡，不触发 CI，不算 CI 证据。
- 不自销账：判定只报状态，销账归指挥官验收。
"""
import sys

WINDOWS = ["16:23", "19:41"]  # 北京时间闹钟窗（配置注入可改）

def whole_green(run):
    return run.get("conclusion") == "success" and run.get("macos") == "success" and run.get("test") == "success"

def failure_kind(run):
    if whole_green(run):
        return "green"
    if run.get("macos") == "cancelled" and run.get("macos_steps", 0) == 0 and run.get("test") == "success":
        return "runner_capacity_not_code_red"
    if run.get("test") != "success":
        return "code_red"
    return "unknown_pending"

def rerun_allowed(run, now_hhmm, reruns_this_window, windows=WINDOWS):
    """五条件：①在闹钟窗 ②本窗未重跑 ③整跑未绿 ④失败类=runner容量 ⑤非mesh-only触发缺失。"""
    checks = {
        "in_window": now_hhmm in windows,
        "not_rerun_this_window": reruns_this_window == 0,
        "not_whole_green": not whole_green(run),
        "runner_capacity": failure_kind(run) == "runner_capacity_not_code_red",
        "not_mesh_only": not run.get("mesh_only", False),
    }
    return {"allowed": all(checks.values()), "checks": checks}

def verdict(run):
    return {"whole_green": whole_green(run), "kind": failure_kind(run),
            "claim_ci_green": whole_green(run), "sellable": 0, "charging": False}

def selftest():
    cur = {"conclusion": "failure", "test": "success", "macos": "cancelled", "macos_steps": 0}
    green = {"conclusion": "success", "test": "success", "macos": "success", "macos_steps": 12}
    red = {"conclusion": "failure", "test": "failure", "macos": "success", "macos_steps": 12}
    cases = [
        (not whole_green(cur), "test绿整跑未绿"),
        (whole_green(green), "整跑绿"),
        (failure_kind(cur) == "runner_capacity_not_code_red", "macos零步取消=容量"),
        (failure_kind(red) == "code_red", "test红=代码红"),
        (rerun_allowed(cur, "16:23", 0)["allowed"], "窗内五条件过许重跑"),
        (not rerun_allowed(cur, "15:00", 0)["allowed"], "窗外不重跑"),
        (not rerun_allowed(cur, "16:23", 1)["allowed"], "每窗至多一次"),
        (not rerun_allowed(red, "16:23", 0)["allowed"], "代码红不靠重跑遮"),
        (not rerun_allowed({**cur, "mesh_only": True}, "16:23", 0)["allowed"], "mesh-only不算CI"),
        (not verdict(cur)["claim_ci_green"], "未绿不冒充绿"),
        (verdict(green)["claim_ci_green"], "真绿才称绿"),
        (verdict(cur)["sellable"] == 0, "sellable锁0"),
    ]
    ok = sum(1 for c, _ in cases if c)
    for c, name in cases:
        print(("PASS " if c else "FAIL ") + name)
    print(f"selftest {ok}/{len(cases)}")
    return 0 if ok == len(cases) else 1

if __name__ == "__main__":
    sys.exit(selftest() if "--selftest" in sys.argv else selftest())
