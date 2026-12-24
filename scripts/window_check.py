#!/usr/bin/env python3
"""CI 窗执行回执校验（图纸行:CI，只本地）。

承 SECOND-WINDOW-1941-EXEC 窗内序七步：步0 预检 / 步1 六取数 /
步2 账一巡检回读 / 步3 809 只读复取 / 步4 分类呈核 / 步5 三账
分判 / 步6 签收回报。联网步（1/2/3）须主席双闸，执行人主席；
未到窗时刻先跑不算窗内执行；跳步须写因，缺步判待补不凑过；
cancel/rerun/dispatch 痕迹无主席令判不过。窗已执行 != 三账已过
!= CI 全绿，本件永不判全绿。合成回执永不计执行。

输入 JSON：{"window_id": "2026-12-24T19:41+08:00",
  "scheduled_at": ISO, "executed_at": ISO, "executor": "chair",
  "chair_gate": true, "synthetic": false,
  "steps": [{"step": 0, "status": "done", "at": ISO}, ...],
  "disposition_trace": false, "cancel_authorized": false}
退出 0 窗已执行 / 1 不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

STEPS = tuple(range(7))
NETWORK_STEPS = {1, 2, 3}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
DONE = {"done", "完成", "过"}
SKIPPED = {"skipped", "跳过"}
PENDING = {"pending", "待补", "未跑"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def check(receipt):
    base = {"ci_green": False, "price": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if CREDENTIAL_FIELDS & set(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_execution"])
    errors, pending = [], []
    scheduled = _time(receipt.get("scheduled_at"))
    executed = _time(receipt.get("executed_at"))
    if scheduled is None or executed is None:
        pending.append("window_time_missing_or_naive")
    elif executed < scheduled:
        errors.append("executed_before_window")
    if receipt.get("executor") != "chair":
        errors.append("executor_must_be_chair")
    steps = receipt.get("steps")
    seen = {}
    if not isinstance(steps, list):
        pending.append("steps_missing")
        steps = []
    order = []
    for item in steps:
        if not isinstance(item, dict) or item.get("step") not in STEPS:
            errors.append("unknown_step")
            continue
        n = item["step"]
        if n in seen:
            errors.append("duplicate_step_%d" % n)
        seen[n] = item
        order.append(n)
    if order != sorted(order):
        errors.append("steps_out_of_order")
    for n in STEPS:
        item = seen.get(n)
        if item is None:
            pending.append("step_%d_missing" % n)
            continue
        status = str(item.get("status", "")).strip()
        if status in DONE:
            if n in NETWORK_STEPS and receipt.get("chair_gate") is not True:
                errors.append("network_step_%d_without_chair_gate" % n)
            at = _time(item.get("at"))
            if at is None:
                pending.append("step_%d_time_missing" % n)
            elif scheduled is not None and at < scheduled:
                errors.append("step_%d_before_window" % n)
        elif status in SKIPPED:
            if not item.get("reason"):
                errors.append("step_%d_skipped_without_reason" % n)
            else:
                pending.append("step_%d_skipped" % n)
        elif status in PENDING:
            pending.append("step_%d_pending" % n)
        else:
            errors.append("step_%d_unknown_status" % n)
    if receipt.get("disposition_trace") and not receipt.get(
            "cancel_authorized"):
        errors.append("disposition_without_chair_order")
    if errors:
        verdict = "不过"
    elif pending:
        verdict = "待补"
    else:
        verdict = "窗已执行"
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                window_id=receipt.get("window_id"),
                steps_done=sum(1 for i in seen.values()
                               if str(i.get("status", "")).strip() in DONE))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--fixture", help="窗执行回执 JSON（缺省干跑零联网）")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "steps": list(STEPS), "ci_green": False},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
    except Exception as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    out = check(receipt)
    print(json.dumps(out, ensure_ascii=False, sort_keys=True))
    return 0 if out["verdict"] == "窗已执行" else 1


if __name__ == "__main__":
    sys.exit(main())
