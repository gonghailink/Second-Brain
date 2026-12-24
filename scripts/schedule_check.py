#!/usr/bin/env python3
"""CI 定时调度（schedule/cron）回执校验（图纸行:CI，只本地）。

与 patrol_check（queued 巡检回执）、window_check（窗执行七步）、
deadline_check（完成截止）分工：本件专管定时调度本身——cron
表达式五字段合法（分 时 日 月 周，支持 *、*/n、a-b、a,b，逐字段
范围校验）；窗口内预期触发按 first_fire_at + k*interval_minutes
派生网格，实际触发须逐件落在网格容差内：缺触发判 pending 点名
missing（该响没响，不冒充已跑）、格外触发判错（不该响却响）、
重复触发判错、未来触发判错；enabled=false 的调度窗口内有触发
判错、无触发不判缺；enabled=true 而窗口内零触发判 pending。
触发漂移（实际-预期）超声明上限判 pending 点名。声明计数须与
派生对版。调度对版 != CI 全绿 != 已授权 cancel != 已授权扩容
!= 已清仓，永不联网、永不 cancel。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "schedules": [{"id": str, "cron": "*/30 * * * *",
                 "enabled": true,
                 "window_start_at": ISO带时区,
                 "window_end_at": ISO带时区,
                 "first_fire_at": ISO带时区,
                 "interval_minutes": int>0,
                 "fires_at": [ISO带时区, ...]}],
  "maximum_drift_seconds": float,         // 可选
  "declared_schedule_count": int,
  "declared_expected_count": int,
  "declared_actual_count": int,
  "declared_missing_count": int,
  "synthetic": false, "price": null}
退出 0 调度对版且无缺触发 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
CRON_RANGES = ((0, 59), (0, 23), (1, 31), (1, 12), (0, 7))
MAX_INTERVAL_MINUTES = 10080  # 一周硬顶
MAX_EXPECTED_FIRES = 100000
GRID_TOLERANCE_SECONDS = 120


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


def _cron_field_ok(field, lo, hi):
    if not field:
        return False
    for part in field.split(","):
        if not part:
            return False
        base, slash, step = part.partition("/")
        if slash:
            if not step.isdigit() or int(step) < 1:
                return False
            if base != "*" and "-" not in base:
                return False
        if base == "*":
            continue
        if "-" in base:
            a, _, b = base.partition("-")
            if not (a.isdigit() and b.isdigit()):
                return False
            if not (lo <= int(a) <= int(b) <= hi):
                return False
        else:
            if not base.isdigit() or not lo <= int(base) <= hi:
                return False
    return True


def _cron_ok(expr):
    if not isinstance(expr, str):
        return False
    fields = expr.split()
    if len(fields) != 5:
        return False
    return all(_cron_field_ok(f, lo, hi)
               for f, (lo, hi) in zip(fields, CRON_RANGES))


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "schedule_count": 0, "expected_count": 0, "actual_count": 0,
           "missing_count": 0, "missing_ids": [], "off_grid_ids": [],
           "max_drift_seconds": None,
           "ci_green": False, "cancel_authorized": False,
           "scaling_authorized": False, "price": None}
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
    max_drift = receipt.get("maximum_drift_seconds")
    if max_drift is not None and (not _num(max_drift) or max_drift < 0):
        errors.append("maximum_drift_seconds_invalid")
        max_drift = None
    schedules_raw = receipt.get("schedules")
    if not isinstance(schedules_raw, list):
        errors.append("schedules_not_list")
        schedules_raw = []
    if not schedules_raw:
        pending.append("no_schedules_in_receipt")
    ids, missing_ids, off_grid_ids, drifts = [], [], [], []
    expected_total = actual_total = missing_total = 0
    for i, sched in enumerate(schedules_raw):
        tag = "schedule_%d" % i
        if not isinstance(sched, dict):
            errors.append(tag + "_not_object")
            continue
        sid = sched.get("id")
        if not isinstance(sid, str) or not sid.strip():
            errors.append(tag + "_id_invalid")
            continue
        tag = "schedule_" + sid
        ids.append(sid)
        if not _cron_ok(sched.get("cron")):
            errors.append(tag + "_cron_invalid")
        enabled = sched.get("enabled")
        if not isinstance(enabled, bool):
            errors.append(tag + "_enabled_invalid")
            enabled = None
        start = _time(sched.get("window_start_at"))
        end = _time(sched.get("window_end_at"))
        first = _time(sched.get("first_fire_at"))
        for key, val in (("window_start_at", start),
                         ("window_end_at", end),
                         ("first_fire_at", first)):
            if val is None:
                errors.append(tag + "_" + key + "_invalid")
        if start is not None and end is not None and end < start:
            errors.append(tag + "_window_end_before_start")
        if end is not None and checked is not None and end > checked:
            errors.append(tag + "_window_end_in_future")
        if first is not None and start is not None and end is not None \
                and not start <= first <= end:
            errors.append(tag + "_first_fire_outside_window")
        interval = sched.get("interval_minutes")
        if not _int(interval) or not 1 <= interval <= MAX_INTERVAL_MINUTES:
            errors.append(tag + "_interval_minutes_invalid")
            interval = None
        fires_raw = sched.get("fires_at")
        if not isinstance(fires_raw, list):
            errors.append(tag + "_fires_at_not_list")
            fires_raw = []
        fires = []
        for raw in fires_raw:
            ft = _time(raw)
            if ft is None:
                errors.append(tag + "_fire_at_invalid")
            else:
                fires.append(ft)
                if checked is not None and ft > checked:
                    errors.append(tag + "_fire_in_future")
                if start is not None and end is not None \
                        and not start <= ft <= end:
                    errors.append(tag + "_fire_outside_window")
        if len(fires) != len(set(fires)):
            errors.append(tag + "_duplicate_fires")
        actual_total += len(set(fires))
        if enabled is False:
            if fires:
                errors.append(tag + "_disabled_but_fired")
            continue
        if enabled is not True or None in (start, end, first) \
                or interval is None or end < start \
                or not start <= first <= end:
            continue
        step = timedelta(minutes=interval)
        expected = []
        t = first
        while t <= end and len(expected) <= MAX_EXPECTED_FIRES:
            expected.append(t)
            t += step
        if len(expected) > MAX_EXPECTED_FIRES:
            errors.append(tag + "_expected_fires_too_many")
            continue
        expected_total += len(expected)
        if not fires:
            pending.append(tag + "_enabled_but_no_fires")
        matched = set()
        for ft in sorted(set(fires)):
            best = None
            for idx, et in enumerate(expected):
                drift = abs((ft - et).total_seconds())
                if drift <= GRID_TOLERANCE_SECONDS and (
                        best is None or drift < best[1]):
                    best = (idx, drift)
            if best is None:
                off_grid_ids.append(sid)
                errors.append(tag + "_fire_off_grid")
            elif best[0] in matched:
                errors.append(tag + "_duplicate_grid_slot")
            else:
                matched.add(best[0])
                drifts.append(best[1])
        missing = len(expected) - len(matched)
        if missing:
            missing_total += missing
            missing_ids.append(sid)
    if len(ids) != len(set(ids)):
        errors.append("duplicate_schedule_ids")
    out["schedule_count"] = len(set(ids))
    out["expected_count"] = expected_total
    out["actual_count"] = actual_total
    out["missing_count"] = missing_total
    out["missing_ids"] = sorted(set(missing_ids))
    out["off_grid_ids"] = sorted(set(off_grid_ids))
    out["max_drift_seconds"] = round(max(drifts), 3) if drifts else None
    if missing_total:
        pending.append("missing_expected_fires")
    if max_drift is not None and drifts and max(drifts) > max_drift:
        pending.append("drift_above_maximum")
    declared = [("declared_schedule_count", out["schedule_count"]),
                ("declared_expected_count", expected_total),
                ("declared_actual_count", actual_total),
                ("declared_missing_count", missing_total)]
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
