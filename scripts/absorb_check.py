#!/usr/bin/env python3
"""CI 持续吸收回执校验（图纸行:CI，只本地）。

与 burst_check（单次突发峰值排队/排空）、demand_check
（窗口需求剖面）、capacity_check（时点稳态供需）、
fleet_check（容量时序）分工：本件专管一段窗口内积压
（backlog）随时间的吸收过程——逐区间按
backlog_end=max(0, backlog_start+净到达-容量) 递推，
容量=effective_slots*duration/avg_job_minutes，核每区间
声明期末积压、峰值/期末积压、回到基线所需吸收时长与
吸收率。窗口结束仍未回到基线、吸收时长超声明上限、
吸收率低于声明下限、零容量却有积压、区间有缺口，
判 pending 并点名，不冒充已吸收；声明期末积压与递推
不对版、区间重叠/时刻未来、声明总数与派生不对版判错。
持续吸收对版 != CI 全绿 != 已授权 cancel != 已授权扩容
!= 已处置，永不联网、永不 cancel、永不扩缩容。合成永不
计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "baseline_backlog": int,
  "maximum_absorb_minutes": float,      // 可选
  "minimum_absorption_pct": float,      // 可选
  "intervals": [{"started_at": ISO带时区,
    "duration_minutes": float, "arrivals": int,
    "cancelled_superseded": int, "effective_slots": int,
    "avg_job_minutes": float, "declared_backlog_end": float}],
  "declared_interval_count": int, "declared_net_arrivals": int,
  "declared_peak_backlog": float, "declared_final_backlog": float,
  "declared_absorb_minutes": float|null,
  "synthetic": false, "price": null}
退出 0 吸收对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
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


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "interval_count": 0, "net_arrivals": 0,
           "peak_backlog": 0.0, "final_backlog": 0.0,
           "absorb_minutes": None, "absorption_pct": None,
           "intervals": [], "ci_green": False,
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
    baseline = receipt.get("baseline_backlog")
    if not _int(baseline) or baseline < 0:
        errors.append("baseline_backlog_invalid")
        baseline = 0
    max_absorb = receipt.get("maximum_absorb_minutes")
    if max_absorb is not None and (not _num(max_absorb)
                                   or max_absorb <= 0):
        errors.append("maximum_absorb_minutes_invalid")
        max_absorb = None
    min_pct = receipt.get("minimum_absorption_pct")
    if min_pct is not None and (not _num(min_pct)
                                or not 0 <= min_pct <= 100):
        errors.append("minimum_absorption_pct_invalid")
        min_pct = None
    intervals = receipt.get("intervals")
    if not isinstance(intervals, list):
        errors.append("intervals_not_list")
        intervals = []
    if not intervals:
        pending.append("no_intervals")
    backlog = float(baseline)
    peak = backlog
    net_total = 0
    elapsed = 0.0
    absorb_minutes = None
    rose_above = False
    prev_end = None
    for i, iv in enumerate(intervals):
        tag = "interval_%d" % i
        if not isinstance(iv, dict):
            errors.append(tag + "_not_object")
            continue
        start = _time(iv.get("started_at"))
        dur = iv.get("duration_minutes")
        arr = iv.get("arrivals")
        canc = iv.get("cancelled_superseded")
        slots = iv.get("effective_slots")
        avg = iv.get("avg_job_minutes")
        declared_end = iv.get("declared_backlog_end")
        bad = False
        if start is None:
            errors.append(tag + "_started_at_invalid"); bad = True
        if not _num(dur) or dur <= 0:
            errors.append(tag + "_duration_invalid"); bad = True
        if not _int(arr) or arr < 0:
            errors.append(tag + "_arrivals_invalid"); bad = True
        if not _int(canc) or canc < 0:
            errors.append(tag + "_cancelled_invalid"); bad = True
        if not _int(slots) or slots < 0:
            errors.append(tag + "_slots_invalid"); bad = True
        if not _num(avg) or avg <= 0:
            errors.append(tag + "_avg_invalid"); bad = True
        if not _num(declared_end) or declared_end < 0:
            errors.append(tag + "_declared_end_invalid"); bad = True
        if bad:
            continue
        if canc > arr + backlog:
            errors.append(tag + "_cancelled_exceeds_available")
        if checked is not None and start > checked:
            errors.append(tag + "_in_future")
        end = start + timedelta(minutes=float(dur))
        if checked is not None and end > checked:
            errors.append(tag + "_ends_in_future")
        if prev_end is not None:
            if start < prev_end:
                errors.append(tag + "_overlaps_previous")
            elif start > prev_end:
                pending.append(tag + "_gap_after_previous")
        prev_end = end
        net = arr - canc
        net_total += net
        capacity = slots * float(dur) / float(avg)
        start_backlog = backlog
        backlog = max(0.0, backlog + net - capacity)
        backlog = round(backlog, 3)
        if abs(float(declared_end) - backlog) > 0.001:
            errors.append(tag + "_declared_end_mismatch")
        if slots == 0 and backlog > baseline:
            pending.append(tag + "_zero_capacity_with_backlog")
        peak = max(peak, backlog)
        elapsed += float(dur)
        if backlog > baseline:
            rose_above = True
            absorb_minutes = None
        elif rose_above and absorb_minutes is None:
            absorb_minutes = round(elapsed, 3)
        out["intervals"].append({
            "index": i, "backlog_start": round(start_backlog, 3),
            "net_arrivals": net, "capacity_jobs": round(capacity, 3),
            "backlog_end": backlog})
    out["interval_count"] = len(intervals)
    out["net_arrivals"] = net_total
    out["peak_backlog"] = round(peak, 3)
    out["final_backlog"] = round(backlog, 3)
    if not rose_above:
        absorb_minutes = 0.0
    out["absorb_minutes"] = absorb_minutes
    if peak > baseline:
        pct = (peak - backlog) / (peak - baseline) * 100.0
        out["absorption_pct"] = round(min(100.0, max(0.0, pct)), 3)
    else:
        out["absorption_pct"] = 100.0
    if intervals and backlog > baseline:
        pending.append("not_absorbed_final_above_baseline")
    if (max_absorb is not None and absorb_minutes is not None
            and absorb_minutes > max_absorb):
        pending.append("absorb_minutes_above_maximum")
    if (min_pct is not None
            and out["absorption_pct"] is not None
            and out["absorption_pct"] < min_pct):
        pending.append("absorption_pct_below_minimum")
    declared = [("declared_interval_count", len(intervals)),
                ("declared_net_arrivals", net_total),
                ("declared_peak_backlog", out["peak_backlog"]),
                ("declared_final_backlog", out["final_backlog"]),
                ("declared_absorb_minutes", absorb_minutes)]
    for key, derived in declared:
        if key not in receipt:
            errors.append(key + "_missing")
            continue
        val = receipt[key]
        if derived is None:
            if val is not None:
                errors.append(key + "_mismatch")
        elif not _num(val) or abs(float(val) - float(derived)) > 0.001:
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
