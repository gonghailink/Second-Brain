#!/usr/bin/env python3
"""CI 固定配额窗回执校验（图纸行:CI，只本地）。

与 throttle_check（令牌桶连续补充）、window_check（19:41 窗
执行七步）、capacity_check（时点供需）、burst/absorb（积压
排空/吸收）分工：本件专管固定配额窗（quota window，如
Actions 分钟/API 配额按窗重置）——逐窗核 quota_units、
used_units、声明剩余/利用率/状态（ok/near_limit/exhausted），
窗须按时序不重叠、相接无缺口（缺口判 pending 点名），
checked_at 须落恰一窗为当前窗并派生距重置秒数；未来窗
已用须为 0、已用超配额判错、当前窗耗尽/近限判 pending
不冒充还有额度，声明总数（窗数/总配额/总已用/总剩余/
耗尽窗数/当前窗/距重置）与派生逐字对版。配额窗对版 !=
CI 全绿 != 已授权 cancel != 已授权扩容/买额度 != 已处置，
永不联网、永不 cancel、永不扩缩容、永不真扣额度。合成
永不计，凭证字段（含嵌套）整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "near_limit_pct": float,               // 可选，缺省 80
  "windows": [{"window_id": str, "starts_at": ISO带时区,
    "ends_at": ISO带时区, "quota_units": float,
    "used_units": float, "declared_remaining": float,
    "declared_utilization_pct": float,
    "declared_status": "ok"|"near_limit"|"exhausted"}],
  "declared_window_count": int, "declared_total_quota": float,
  "declared_total_used": float, "declared_total_remaining": float,
  "declared_exhausted_count": int,
  "declared_current_window_id": str|null,
  "declared_seconds_to_reset": int|null,
  "synthetic": false, "price": null}
退出 0 配额窗对版且当前窗有余 / 1 不过·待补 / 2 读不了。
price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime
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
           "window_count": 0, "total_quota": 0.0, "total_used": 0.0,
           "total_remaining": 0.0, "exhausted_count": 0,
           "current_window_id": None, "seconds_to_reset": None,
           "windows": [], "ci_green": False,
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
    near_pct = receipt.get("near_limit_pct", 80.0)
    if not _num(near_pct) or not 0 < near_pct <= 100:
        errors.append("near_limit_pct_invalid")
        near_pct = 80.0
    windows = receipt.get("windows")
    if not isinstance(windows, list):
        errors.append("windows_not_list")
        windows = []
    if not windows:
        pending.append("no_windows")
    seen_ids = set()
    prev_end = None
    total_quota = total_used = 0.0
    exhausted = 0
    current_id = None
    seconds_to_reset = None
    for i, win in enumerate(windows):
        tag = "window_%d" % i
        if not isinstance(win, dict):
            errors.append(tag + "_not_object")
            continue
        wid = win.get("window_id")
        starts = _time(win.get("starts_at"))
        ends = _time(win.get("ends_at"))
        quota = win.get("quota_units")
        used = win.get("used_units")
        bad = False
        if not isinstance(wid, str) or not wid.strip():
            errors.append(tag + "_id_invalid"); bad = True
        elif wid in seen_ids:
            errors.append(tag + "_id_duplicate"); bad = True
        else:
            seen_ids.add(wid)
        if starts is None or ends is None:
            errors.append(tag + "_time_invalid"); bad = True
        elif ends <= starts:
            errors.append(tag + "_ends_not_after_starts"); bad = True
        if not _num(quota) or quota <= 0:
            errors.append(tag + "_quota_invalid"); bad = True
        if not _num(used) or used < 0:
            errors.append(tag + "_used_invalid"); bad = True
        if bad:
            continue
        if prev_end is not None:
            if starts < prev_end:
                errors.append(tag + "_overlaps_previous")
            elif starts > prev_end:
                pending.append(tag + "_gap_after_previous")
        prev_end = ends
        quota = float(quota); used = float(used)
        if used > quota + EPS:
            errors.append(tag + "_used_exceeds_quota")
        if checked is not None and starts > checked and used > EPS:
            errors.append(tag + "_future_window_already_used")
        remaining = round(max(0.0, quota - used), 3)
        pct = round(used / quota * 100.0, 3)
        if used + EPS >= quota:
            status = "exhausted"
            exhausted += 1
        elif pct >= float(near_pct):
            status = "near_limit"
        else:
            status = "ok"
        declared_remaining = win.get("declared_remaining")
        if (not _num(declared_remaining)
                or abs(float(declared_remaining) - remaining) > 0.001):
            errors.append(tag + "_declared_remaining_mismatch")
        declared_pct = win.get("declared_utilization_pct")
        if (not _num(declared_pct)
                or abs(float(declared_pct) - pct) > 0.001):
            errors.append(tag + "_declared_utilization_mismatch")
        if win.get("declared_status") != status:
            errors.append(tag + "_declared_status_mismatch")
        is_current = (checked is not None
                      and starts <= checked < ends)
        if is_current:
            if current_id is not None:
                errors.append("multiple_current_windows")
            current_id = wid
            seconds_to_reset = int((ends - checked).total_seconds())
            if status == "exhausted":
                pending.append("current_window_exhausted")
            elif status == "near_limit":
                pending.append("current_window_near_limit")
        total_quota += quota
        total_used += used
        out["windows"].append({
            "window_id": wid, "remaining": remaining,
            "utilization_pct": pct, "status": status,
            "is_current": is_current})
    if windows and checked is not None and current_id is None:
        pending.append("no_current_window")
    out["window_count"] = len(windows)
    out["total_quota"] = round(total_quota, 3)
    out["total_used"] = round(total_used, 3)
    out["total_remaining"] = round(
        max(0.0, total_quota - total_used), 3)
    out["exhausted_count"] = exhausted
    out["current_window_id"] = current_id
    out["seconds_to_reset"] = seconds_to_reset
    declared_nums = [
        ("declared_window_count", len(windows)),
        ("declared_total_quota", out["total_quota"]),
        ("declared_total_used", out["total_used"]),
        ("declared_total_remaining", out["total_remaining"]),
        ("declared_exhausted_count", exhausted)]
    for key, derived in declared_nums:
        if key not in receipt:
            errors.append(key + "_missing")
            continue
        val = receipt[key]
        if not _num(val) or abs(float(val) - float(derived)) > 0.001:
            errors.append(key + "_mismatch")
    if "declared_current_window_id" not in receipt:
        errors.append("declared_current_window_id_missing")
    elif receipt["declared_current_window_id"] != current_id:
        errors.append("declared_current_window_id_mismatch")
    if "declared_seconds_to_reset" not in receipt:
        errors.append("declared_seconds_to_reset_missing")
    elif receipt["declared_seconds_to_reset"] != seconds_to_reset:
        errors.append("declared_seconds_to_reset_mismatch")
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
