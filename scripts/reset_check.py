#!/usr/bin/env python3
"""CI 固定窗口额度重置回执校验（图纸行:CI，只本地）。

与 quota_window_check（窗口内额度用量）、window_check（时间窗
覆盖）、throttle_check（令牌桶连续回填）分工：本件专管固定
窗口的重置（reset）——自 period_started_at 起每
reset_interval_minutes 一个周期，边界时刻整点归入新周期，
周期用量清零不结转（跳过整周期同样清零、重置次数照计），
逐件递推 period_index=floor((at-started)/interval) 与本周期
累计用量，核每件声明周期/累计、已发生重置次数、跨越周期数、
末周期用量、最高周期用量占比与下一次重置时刻。单周期用量超
quota、最高占比超声明上限判 pending 并点名，不冒充未超额；
声明周期/累计与递推不对版（典型：边界后未清零仍结转）、
事件乱序/时刻未来/早于周期起点、声明总数与派生不对版判错。
重置对版 != CI 全绿 != 已授权 cancel != 已授权扩容 != 已处置，
永不联网、永不 cancel、永不扩缩容、永不真重置。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "period_started_at": ISO带时区, "reset_interval_minutes": float,
  "quota_per_period": float,
  "maximum_usage_pct": float,           // 可选
  "events": [{"at": ISO带时区, "units": float,
    "declared_period_index": int,
    "declared_period_usage_after": float}],
  "declared_event_count": int, "declared_reset_count": int,
  "declared_period_count": int,
  "declared_final_period_usage": float,
  "declared_max_period_usage_pct": float,
  "declared_next_reset_at": ISO带时区,
  "synthetic": false, "price": null}
退出 0 重置对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
EPS = 1e-9


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool)
            and math.isfinite(value))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "event_count": 0, "reset_count": 0, "period_count": 0,
           "final_period_usage": 0.0, "max_period_usage": 0.0,
           "max_period_usage_pct": 0.0, "next_reset_at": None,
           "events": [], "ci_green": False,
           "cancel_authorized": False, "scaling_authorized": False,
           "price": None}
    if not isinstance(receipt, dict):
        errors.append("receipt_not_object")
        return out
    if _has_credential(receipt):
        errors.append("credential_field_present")
        return out
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("cancel_authorized") is True:
        errors.append("cancel_claimed_authorized")
    if receipt.get("scaling_authorized") is True:
        errors.append("scaling_claimed_authorized")
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    started = _time(receipt.get("period_started_at"))
    if started is None:
        errors.append("period_started_at_invalid")
    if checked is not None and started is not None and started > checked:
        errors.append("period_started_in_future")
    interval = receipt.get("reset_interval_minutes")
    if not _num(interval) or interval <= 0:
        errors.append("reset_interval_minutes_invalid")
        interval = 0.0
    quota = receipt.get("quota_per_period")
    if not _num(quota) or quota <= 0:
        errors.append("quota_per_period_invalid")
        quota = 0.0
    max_pct_limit = receipt.get("maximum_usage_pct")
    if max_pct_limit is not None and (not _num(max_pct_limit)
                                      or max_pct_limit < 0):
        errors.append("maximum_usage_pct_invalid")
        max_pct_limit = None
    events = receipt.get("events")
    if not isinstance(events, list):
        errors.append("events_not_list")
        events = []
    if not events:
        pending.append("no_events")

    def period_index(at):
        elapsed = (at - started).total_seconds() / 60.0
        return int(math.floor(elapsed / float(interval) + EPS))

    usage_by_period = {}
    current_index = None
    current_usage = 0.0
    prev_event_at = None
    for i, ev in enumerate(events):
        tag = "event_%d" % i
        if not isinstance(ev, dict):
            errors.append(tag + "_not_object")
            continue
        at = _time(ev.get("at"))
        units = ev.get("units")
        declared_index = ev.get("declared_period_index")
        declared_after = ev.get("declared_period_usage_after")
        bad = False
        if at is None:
            errors.append(tag + "_at_invalid"); bad = True
        if not _num(units) or units <= 0:
            errors.append(tag + "_units_invalid"); bad = True
        if not _int(declared_index) or declared_index < 0:
            errors.append(tag + "_declared_period_index_invalid")
            bad = True
        if not _num(declared_after) or declared_after < 0:
            errors.append(tag + "_declared_period_usage_after_invalid")
            bad = True
        if bad:
            continue
        if checked is not None and at > checked:
            errors.append(tag + "_in_future")
        if started is not None and at < started:
            errors.append(tag + "_before_period_start")
        if prev_event_at is not None and at < prev_event_at:
            errors.append(tag + "_out_of_order")
        prev_event_at = at
        if started is None or interval <= 0 or at < started:
            continue
        idx = period_index(at)
        if idx != current_index:
            # 跨入新周期（含跳过整周期）：用量清零，绝不结转
            current_index = idx
            current_usage = 0.0
        current_usage = round(current_usage + float(units), 3)
        usage_by_period[idx] = current_usage
        if quota > 0 and current_usage > quota + EPS:
            pending.append(tag + "_period_usage_above_quota")
        if declared_index != idx:
            errors.append(tag + "_declared_period_index_mismatch")
        if abs(float(declared_after) - current_usage) > 0.001:
            errors.append(tag + "_declared_period_usage_mismatch")
        out["events"].append({"index": i, "period_index": idx,
                              "period_usage_after": current_usage})
    # 已发生重置 = checked_at 之前（含恰在 checked_at）的边界数
    reset_count = 0
    next_reset = None
    if started is not None and checked is not None and interval > 0 \
            and checked >= started:
        reset_count = period_index(checked)
        next_reset = started + timedelta(
            minutes=float(interval) * (reset_count + 1))
    final_usage = usage_by_period.get(reset_count, 0.0)
    max_usage = max(usage_by_period.values()) if usage_by_period else 0.0
    max_pct = round(max_usage / float(quota) * 100.0, 3) if quota > 0 else 0.0
    out["event_count"] = len(events)
    out["reset_count"] = reset_count
    out["period_count"] = reset_count + 1 if next_reset is not None else 0
    out["final_period_usage"] = round(final_usage, 3)
    out["max_period_usage"] = round(max_usage, 3)
    out["max_period_usage_pct"] = max_pct
    out["next_reset_at"] = next_reset.isoformat() if next_reset else None
    if max_pct_limit is not None and max_pct > max_pct_limit:
        pending.append("max_period_usage_pct_above_maximum")
    declared = [("declared_event_count", len(events)),
                ("declared_reset_count", reset_count),
                ("declared_period_count", out["period_count"]),
                ("declared_final_period_usage", out["final_period_usage"]),
                ("declared_max_period_usage_pct", max_pct)]
    for key, derived in declared:
        if key not in receipt:
            errors.append(key + "_missing")
            continue
        val = receipt[key]
        if not _num(val) or abs(float(val) - float(derived)) > 0.001:
            errors.append(key + "_mismatch")
    if "declared_next_reset_at" not in receipt:
        errors.append("declared_next_reset_at_missing")
    else:
        declared_next = _time(receipt.get("declared_next_reset_at"))
        if declared_next is None:
            errors.append("declared_next_reset_at_invalid")
        elif next_reset is not None and declared_next != next_reset:
            errors.append("declared_next_reset_at_mismatch")
    if errors:
        out["verdict"] = "fail"
    elif pending:
        out["verdict"] = "pending"
    else:
        out["verdict"] = "pass"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.path).read_text())
    except Exception:
        print(json.dumps({"verdict": "unreadable", "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    sys.exit(main())
