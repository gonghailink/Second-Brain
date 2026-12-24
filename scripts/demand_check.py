#!/usr/bin/env python3
"""CI 需求剖面回执校验（图纸行:CI，只本地）。

与 capacity_check（一个时点供需对版）、fleet_check（舰队
容量时序）、queue/starve（排队等待与饥饿）、runner_check
（舰队清单）分工：本件专管需求本身一段窗口的剖面——
分桶到达是否连续覆盖窗口、净需求 runner-minutes
（(requested-cancelled)*avg_job_minutes）、到达率、峰值桶
与突发比（peak/mean）、后半窗对前半窗增长、取消率、
来源（workflow）集中度。桶缺口/重叠/越窗、cancelled 超
requested、来源合计与总需求不对版、声明总数与派生不对版
判错；突发比/增长/取消率/单来源占比超声明上限判 pending
并点名，不冒充需求平稳。需求剖面对版 != CI 全绿 !=
已授权 cancel != 已授权扩容 != 已处置，永不联网、永不
cancel、永不扩缩容。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "window_start": ISO带时区, "window_end": ISO带时区,
  "bucket_minutes": 60,
  "maximum_burst_ratio": 3.0,        // 可选
  "maximum_growth_pct": 50.0,        // 可选
  "maximum_cancellation_pct": 20.0,  // 可选
  "maximum_source_share_pct": 80.0,  // 可选
  "buckets": [{"started_at": ISO带时区,
               "requested_jobs": int, "cancelled_jobs": int,
               "avg_job_minutes": float,
               "peak_concurrent_jobs": int}],
  "sources": [{"name": str, "requested_jobs": int}],  // 可选
  "declared_bucket_count": int, "declared_requested_jobs": int,
  "declared_cancelled_jobs": int,
  "declared_runner_minutes": float,
  "declared_peak_concurrent_jobs": int,
  "synthetic": false, "price": null}
退出 0 需求剖面对版且平稳 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
DEFAULT_MAX_BURST = 3.0
DEFAULT_MAX_GROWTH = 50.0
DEFAULT_MAX_CANCELLATION = 20.0
DEFAULT_MAX_SOURCE_SHARE = 80.0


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
           "bucket_count": 0, "requested_jobs": 0,
           "cancelled_jobs": 0, "net_jobs": 0,
           "runner_minutes": 0.0, "gross_runner_minutes": 0.0,
           "arrival_rate_per_hour": None,
           "mean_bucket_jobs": None, "peak_bucket_jobs": 0,
           "peak_bucket_started_at": None, "burst_ratio": None,
           "growth_pct": None, "cancellation_pct": None,
           "peak_concurrent_jobs": 0, "sources": [],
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    start = _time(receipt.get("window_start"))
    end = _time(receipt.get("window_end"))
    if start is None or end is None or end <= start:
        errors.append("window_invalid")
        start = end = None
    bucket_minutes = receipt.get("bucket_minutes")
    if not _int(bucket_minutes) or not 1 <= bucket_minutes <= 1440:
        errors.append("bucket_minutes_invalid")
        bucket_minutes = None
    limits = {}
    for field, default in (
            ("maximum_burst_ratio", DEFAULT_MAX_BURST),
            ("maximum_growth_pct", DEFAULT_MAX_GROWTH),
            ("maximum_cancellation_pct", DEFAULT_MAX_CANCELLATION),
            ("maximum_source_share_pct", DEFAULT_MAX_SOURCE_SHARE)):
        value = receipt.get(field, default)
        if not _num(value) or value <= 0:
            errors.append(f"{field}_invalid")
            value = default
        limits[field] = value

    buckets = receipt.get("buckets")
    if not isinstance(buckets, list) or not buckets:
        pending.append("no_buckets")
        buckets = buckets if isinstance(buckets, list) else []
    parsed = []
    for i, bucket in enumerate(buckets):
        tag = f"buckets[{i}]"
        if not isinstance(bucket, dict):
            errors.append(f"{tag}_not_object")
            continue
        started = _time(bucket.get("started_at"))
        if started is None:
            errors.append(f"{tag}_started_at_invalid")
            continue
        bad = False
        ints = {}
        for field in ("requested_jobs", "cancelled_jobs",
                      "peak_concurrent_jobs"):
            value = bucket.get(field)
            if not _int(value) or value < 0:
                errors.append(f"{tag}_{field}_invalid")
                bad = True
            ints[field] = value if _int(value) else 0
        avg = bucket.get("avg_job_minutes")
        if not _num(avg) or avg < 0 or avg > 1440 or (
                ints["requested_jobs"] > 0 and avg <= 0):
            errors.append(f"{tag}_avg_job_minutes_invalid")
            bad = True
            avg = 0
        if ints["cancelled_jobs"] > ints["requested_jobs"]:
            errors.append(f"{tag}_cancelled_exceeds_requested")
            bad = True
        if bad:
            continue
        parsed.append((started, ints, avg))
    parsed.sort(key=lambda item: item[0])

    if start is not None and bucket_minutes is not None and parsed:
        step = timedelta(minutes=bucket_minutes)
        if parsed[0][0] != start:
            errors.append("buckets_do_not_start_at_window_start")
        for (prev, _, _), (cur, _, _) in zip(parsed, parsed[1:]):
            if cur == prev:
                errors.append("bucket_duplicate_start")
            elif cur < prev + step:
                errors.append("bucket_overlap")
            elif cur > prev + step:
                pending.append("bucket_gap")
        if parsed[-1][0] + step != end:
            errors.append("buckets_do_not_end_at_window_end")

    for started, ints, avg in parsed:
        requested = ints["requested_jobs"]
        cancelled = ints["cancelled_jobs"]
        out["requested_jobs"] += requested
        out["cancelled_jobs"] += cancelled
        out["runner_minutes"] += (requested - cancelled) * avg
        out["gross_runner_minutes"] += requested * avg
        if requested > out["peak_bucket_jobs"]:
            out["peak_bucket_jobs"] = requested
            out["peak_bucket_started_at"] = started.isoformat()
        out["peak_concurrent_jobs"] = max(
            out["peak_concurrent_jobs"], ints["peak_concurrent_jobs"])
    out["bucket_count"] = len(parsed)
    out["net_jobs"] = out["requested_jobs"] - out["cancelled_jobs"]
    out["runner_minutes"] = round(out["runner_minutes"], 2)
    out["gross_runner_minutes"] = round(
        out["gross_runner_minutes"], 2)
    if start is not None:
        hours = (end - start).total_seconds() / 3600
        out["arrival_rate_per_hour"] = round(
            out["requested_jobs"] / hours, 2)
    if parsed:
        mean = out["requested_jobs"] / len(parsed)
        out["mean_bucket_jobs"] = round(mean, 2)
        if mean > 0:
            out["burst_ratio"] = round(
                out["peak_bucket_jobs"] / mean, 2)
            if out["burst_ratio"] > limits["maximum_burst_ratio"]:
                pending.append("burst_ratio_above_maximum")
        half = len(parsed) // 2
        if half:
            first = sum(b[1]["requested_jobs"]
                        for b in parsed[:half]) / half
            second = sum(b[1]["requested_jobs"]
                         for b in parsed[half:]) / (
                             len(parsed) - half)
            if first > 0:
                out["growth_pct"] = round(
                    (second - first) / first * 100, 2)
                if out["growth_pct"] > limits["maximum_growth_pct"]:
                    pending.append("growth_above_maximum")
            elif second > 0:
                pending.append("growth_from_zero_demand")
    if out["requested_jobs"]:
        out["cancellation_pct"] = round(
            out["cancelled_jobs"] / out["requested_jobs"] * 100, 2)
        if out["cancellation_pct"] > limits[
                "maximum_cancellation_pct"]:
            pending.append("cancellation_above_maximum")

    sources = receipt.get("sources")
    if sources is not None:
        if not isinstance(sources, list):
            errors.append("sources_not_list")
            sources = []
        seen = set()
        source_total = 0
        for i, source in enumerate(sources):
            tag = f"sources[{i}]"
            if not isinstance(source, dict):
                errors.append(f"{tag}_not_object")
                continue
            name = source.get("name")
            if not isinstance(name, str) or not name.strip():
                errors.append(f"{tag}_name_invalid")
                continue
            name = name.strip()
            if name.lower() in seen:
                errors.append(f"{name}_source_duplicate")
                continue
            seen.add(name.lower())
            jobs = source.get("requested_jobs")
            if not _int(jobs) or jobs < 0:
                errors.append(f"{name}_requested_jobs_invalid")
                continue
            source_total += jobs
            share = (round(jobs / out["requested_jobs"] * 100, 2)
                     if out["requested_jobs"] else None)
            out["sources"].append({"name": name,
                                   "requested_jobs": jobs,
                                   "share_pct": share})
            if share is not None and share > limits[
                    "maximum_source_share_pct"]:
                pending.append(f"{name}_source_share_above_maximum")
        if sources and source_total != out["requested_jobs"]:
            errors.append("sources_total_mismatch")

    for field, derived in (
            ("declared_bucket_count", out["bucket_count"]),
            ("declared_requested_jobs", out["requested_jobs"]),
            ("declared_cancelled_jobs", out["cancelled_jobs"]),
            ("declared_peak_concurrent_jobs",
             out["peak_concurrent_jobs"])):
        value = receipt.get(field)
        if value is not None and (not _int(value)
                                  or value != derived):
            errors.append(f"{field}_mismatch")
    declared_minutes = receipt.get("declared_runner_minutes")
    if declared_minutes is not None and (
            not _num(declared_minutes)
            or abs(declared_minutes - out["runner_minutes"]) > 0.1):
        errors.append("declared_runner_minutes_mismatch")

    out["verdict"] = "fail" if errors else \
        "pending" if pending else "ok"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI 需求剖面回执校验（只本地）")
    ap.add_argument("--fixture", help="需求剖面回执 JSON 路径")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "scaling_authorized": False,
                          "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
