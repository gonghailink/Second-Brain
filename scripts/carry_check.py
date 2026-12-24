#!/usr/bin/env python3
"""CI 窗口结转回执校验（图纸行:CI，只本地）。

与 queue_check（排队等待）、absorb_check（积压吸收过程）、
throttle_check（触发限流）、burst_check（突发排空）分工：
本件专管窗口结转（carry）——上一窗口未完作业结转入本窗口
（opening carry-in，带 carried_from 与 age_windows），本窗
新到达（arrivals），本窗完成/取消/过期（completed/
cancelled/expired），期末结转出（closing carry-out）须逐件
对版 closing=(opening+arrivals)-completed-cancelled-expired，
结转件与新到达不得重叠双计，各清单内不得重复，处置清单
互斥且只能处置在册件。结转率超声明上限、结转年龄超声明
上限（陈年结转）、过期件超声明上限判 pending 并点名，
不冒充已清仓；声明集合/计数与派生不对版、窗口时刻错乱
判错。结转对版 != CI 全绿 != 已授权 cancel != 已授权扩容
!= 已处置，永不联网、永不 cancel、永不扩缩容、永不真结转。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "window_started_at": ISO带时区, "window_ended_at": ISO带时区,
  "opening_carry": [{"id": str, "carried_from": ISO带时区,
                     "age_windows": int>=1}],
  "arrival_ids": [str], "completed_ids": [str],
  "cancelled_ids": [str], "expired_ids": [str],
  "declared_closing_carry_ids": [str],
  "maximum_carry_ratio_pct": float,      // 可选
  "maximum_carry_age_windows": int,      // 可选
  "maximum_expired_count": int,          // 可选
  "declared_opening_count": int, "declared_arrival_count": int,
  "declared_completed_count": int, "declared_cancelled_count": int,
  "declared_expired_count": int, "declared_closing_count": int,
  "declared_carry_ratio_pct": float,
  "synthetic": false, "price": null}
退出 0 结转对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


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


def _id_list(receipt, key, errors):
    val = receipt.get(key)
    if not isinstance(val, list):
        errors.append(key + "_not_list")
        return []
    ids = []
    for i, item in enumerate(val):
        if not isinstance(item, str) or not item.strip():
            errors.append("%s_%d_invalid" % (key, i))
        else:
            ids.append(item)
    if len(ids) != len(set(ids)):
        errors.append(key + "_duplicate_ids")
    return ids


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "opening_count": 0, "arrival_count": 0,
           "completed_count": 0, "cancelled_count": 0,
           "expired_count": 0, "closing_count": 0,
           "carry_ratio_pct": 0.0, "max_carry_age_windows": None,
           "closing_carry_ids": [], "ci_green": False,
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
    started = _time(receipt.get("window_started_at"))
    if started is None:
        errors.append("window_started_at_invalid")
    ended = _time(receipt.get("window_ended_at"))
    if ended is None:
        errors.append("window_ended_at_invalid")
    if started is not None and ended is not None and ended <= started:
        errors.append("window_not_positive")
    if checked is not None and ended is not None and ended > checked:
        errors.append("window_ended_in_future")
    max_ratio = receipt.get("maximum_carry_ratio_pct")
    if max_ratio is not None and (not _num(max_ratio)
                                  or not 0 <= max_ratio <= 100):
        errors.append("maximum_carry_ratio_pct_invalid")
        max_ratio = None
    max_age_limit = receipt.get("maximum_carry_age_windows")
    if max_age_limit is not None and (not _int(max_age_limit)
                                      or max_age_limit < 1):
        errors.append("maximum_carry_age_windows_invalid")
        max_age_limit = None
    max_expired = receipt.get("maximum_expired_count")
    if max_expired is not None and (not _int(max_expired)
                                    or max_expired < 0):
        errors.append("maximum_expired_count_invalid")
        max_expired = None
    opening_raw = receipt.get("opening_carry")
    if not isinstance(opening_raw, list):
        errors.append("opening_carry_not_list")
        opening_raw = []
    opening_ids, ages = [], []
    for i, item in enumerate(opening_raw):
        tag = "opening_carry_%d" % i
        if not isinstance(item, dict):
            errors.append(tag + "_not_object")
            continue
        oid = item.get("id")
        if not isinstance(oid, str) or not oid.strip():
            errors.append(tag + "_id_invalid")
            continue
        opening_ids.append(oid)
        carried_from = _time(item.get("carried_from"))
        if carried_from is None:
            errors.append(tag + "_carried_from_invalid")
        elif started is not None and carried_from >= started:
            errors.append(tag + "_carried_from_not_before_window")
        age = item.get("age_windows")
        if not _int(age) or age < 1:
            errors.append(tag + "_age_windows_invalid")
        else:
            ages.append(age)
    if len(opening_ids) != len(set(opening_ids)):
        errors.append("opening_carry_duplicate_ids")
    arrivals = _id_list(receipt, "arrival_ids", errors)
    completed = _id_list(receipt, "completed_ids", errors)
    cancelled = _id_list(receipt, "cancelled_ids", errors)
    expired = _id_list(receipt, "expired_ids", errors)
    declared_closing = _id_list(receipt, "declared_closing_carry_ids",
                                errors)
    opening_set, arrival_set = set(opening_ids), set(arrivals)
    if opening_set & arrival_set:
        errors.append("opening_arrival_overlap_double_count")
    roster = opening_set | arrival_set
    if not roster:
        pending.append("no_jobs_in_window")
    disposed_sets = {"completed": set(completed),
                     "cancelled": set(cancelled),
                     "expired": set(expired)}
    names = list(disposed_sets)
    for i, a in enumerate(names):
        if not disposed_sets[a] <= roster:
            errors.append(a + "_not_in_roster")
        for b in names[i + 1:]:
            if disposed_sets[a] & disposed_sets[b]:
                errors.append(a + "_" + b + "_overlap")
    disposed = set().union(*disposed_sets.values()) if disposed_sets else set()
    closing = roster - disposed
    if set(declared_closing) != closing:
        errors.append("declared_closing_carry_mismatch")
    total = len(roster)
    ratio = round(len(closing) / total * 100.0, 3) if total else 0.0
    max_age = max(ages) if ages else None
    out["opening_count"] = len(opening_set)
    out["arrival_count"] = len(arrival_set)
    out["completed_count"] = len(set(completed))
    out["cancelled_count"] = len(set(cancelled))
    out["expired_count"] = len(set(expired))
    out["closing_count"] = len(closing)
    out["carry_ratio_pct"] = ratio
    out["max_carry_age_windows"] = max_age
    out["closing_carry_ids"] = sorted(closing)
    if max_ratio is not None and ratio > max_ratio:
        pending.append("carry_ratio_above_maximum")
    if (max_age_limit is not None and max_age is not None
            and max_age > max_age_limit):
        pending.append("stale_carry_age_above_maximum")
    if max_expired is not None and len(set(expired)) > max_expired:
        pending.append("expired_count_above_maximum")
    declared = [("declared_opening_count", out["opening_count"]),
                ("declared_arrival_count", out["arrival_count"]),
                ("declared_completed_count", out["completed_count"]),
                ("declared_cancelled_count", out["cancelled_count"]),
                ("declared_expired_count", out["expired_count"]),
                ("declared_closing_count", out["closing_count"]),
                ("declared_carry_ratio_pct", ratio)]
    for key, derived in declared:
        if key not in receipt:
            errors.append(key + "_missing")
            continue
        val = receipt[key]
        if not _num(val) or abs(float(val) - float(derived)) > 0.001:
            errors.append(key + "_mismatch")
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
