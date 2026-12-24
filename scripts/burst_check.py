#!/usr/bin/env python3
"""CI 突发吸收回执校验（图纸行:CI，只本地）。

与 demand_check（一段窗口需求剖面/突发比）、capacity_check
（一个时点稳态供需与预测）、fleet_check（容量时序）、
queue/starve（排队等待与饥饿）分工：本件专管单次突发事件
本身的吸收账——短时间内涌入的 burst_jobs 扣掉被取代取消
（cancelled_superseded_jobs）得净突发，叠加基线 running+
queued 得峰值需求，对有效槽位（受 concurrency_limit 封顶）
算峰值排队、排空时长（peak_queue*avg/effective）、突发率
对服务率（effective/avg 每分钟）、吸收比。峰值排队/排空
超声明上限、吸收比低于声明下限、突发率超服务率、零有效
容量却有峰值排队，判 pending 并点名，不冒充已吸收；
cancelled 超 burst、基线 running 超有效槽位（回执自相
矛盾）、事件时刻在未来、声明总数与派生不对版判错。
突发吸收对版 != CI 全绿 != 已授权 cancel != 已授权扩容
!= 已处置，永不联网、永不 cancel、永不扩缩容。合成永不
计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "maximum_peak_queue": int,          // 可选
  "maximum_drain_minutes": float,     // 可选
  "minimum_absorption_pct": float,    // 可选
  "episodes": [{"name": str,
    "trigger": "push|pull_request|tag|schedule|manual|release",
    "started_at": ISO带时区, "duration_minutes": float,
    "burst_jobs": int, "cancelled_superseded_jobs": int,
    "baseline_running_jobs": int, "baseline_queued_jobs": int,
    "effective_slots": int, "concurrency_limit": int|null,
    "avg_job_minutes": float}],
  "declared_episode_count": int, "declared_burst_jobs": int,
  "declared_net_burst_jobs": int, "declared_max_peak_queue": int,
  "declared_max_drain_minutes": float,
  "synthetic": false, "price": null}
退出 0 突发吸收对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
TRIGGERS = {"push", "pull_request", "tag", "schedule", "manual",
            "release"}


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
           "episode_count": 0, "burst_jobs": 0, "net_burst_jobs": 0,
           "max_peak_queue": 0, "max_drain_minutes": None,
           "episodes": [], "ci_green": False,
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
    max_queue = receipt.get("maximum_peak_queue")
    if max_queue is not None and (not _int(max_queue)
                                  or max_queue < 0):
        errors.append("maximum_peak_queue_invalid")
        max_queue = None
    max_drain = receipt.get("maximum_drain_minutes")
    if max_drain is not None and (not _num(max_drain)
                                  or max_drain <= 0):
        errors.append("maximum_drain_minutes_invalid")
        max_drain = None
    min_absorb = receipt.get("minimum_absorption_pct")
    if min_absorb is not None and (not _num(min_absorb)
                                   or not 0 <= min_absorb <= 100):
        errors.append("minimum_absorption_pct_invalid")
        min_absorb = None

    episodes = receipt.get("episodes")
    if not isinstance(episodes, list) or not episodes:
        pending.append("no_episodes")
        episodes = episodes if isinstance(episodes, list) else []
    seen = set()
    prev_start = None
    for i, ep in enumerate(episodes):
        tag = f"episodes[{i}]"
        if not isinstance(ep, dict):
            errors.append(f"{tag}_not_object")
            continue
        name = ep.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{tag}_name_invalid")
            continue
        name = name.strip()
        if name.lower() in seen:
            errors.append(f"{name}_episode_duplicate")
            continue
        seen.add(name.lower())
        bad = False
        if ep.get("trigger") not in TRIGGERS:
            errors.append(f"{name}_trigger_invalid")
            bad = True
        started = _time(ep.get("started_at"))
        if started is None:
            errors.append(f"{name}_started_at_invalid")
            bad = True
        else:
            if checked is not None and started > checked + timedelta(
                    minutes=5):
                errors.append(f"{name}_started_in_future")
                bad = True
            if prev_start is not None and started < prev_start:
                errors.append(f"{name}_episodes_out_of_order")
                bad = True
            prev_start = started
        duration = ep.get("duration_minutes")
        if not _num(duration) or not 0 < duration <= 1440:
            errors.append(f"{name}_duration_minutes_invalid")
            bad = True
            duration = 0
        avg = ep.get("avg_job_minutes")
        if not _num(avg) or not 0 < avg <= 1440:
            errors.append(f"{name}_avg_job_minutes_invalid")
            bad = True
            avg = 0
        ints = {}
        for field in ("burst_jobs", "cancelled_superseded_jobs",
                      "baseline_running_jobs", "baseline_queued_jobs",
                      "effective_slots"):
            value = ep.get(field)
            if not _int(value) or value < 0:
                errors.append(f"{name}_{field}_invalid")
                bad = True
            ints[field] = value if _int(value) else 0
        limit = ep.get("concurrency_limit")
        if limit is not None and (not _int(limit) or limit <= 0):
            errors.append(f"{name}_concurrency_limit_invalid")
            bad = True
            limit = None
        if ints["cancelled_superseded_jobs"] > ints["burst_jobs"]:
            errors.append(f"{name}_cancelled_exceeds_burst")
            bad = True
        if bad:
            continue

        effective = ints["effective_slots"]
        if limit is not None:
            effective = min(effective, limit)
        if ints["baseline_running_jobs"] > effective:
            errors.append(f"{name}_baseline_running_exceeds_effective")
        net = ints["burst_jobs"] - ints["cancelled_superseded_jobs"]
        peak_demand = (ints["baseline_running_jobs"]
                       + ints["baseline_queued_jobs"] + net)
        peak_queue = max(0, peak_demand - effective)
        drain = (round(peak_queue * avg / effective, 2)
                 if effective and peak_queue else
                 0.0 if not peak_queue else None)
        burst_rate = round(ints["burst_jobs"] / duration, 4)
        service_rate = (round(effective / avg, 4)
                        if effective else 0.0)
        absorption = (round(min(effective, peak_demand)
                            / peak_demand * 100, 2)
                      if peak_demand else 100.0)

        if effective == 0 and peak_queue:
            pending.append(f"{name}_no_effective_capacity")
        if max_queue is not None and peak_queue > max_queue:
            pending.append(f"{name}_peak_queue_above_maximum")
        if max_drain is not None and drain is not None \
                and drain > max_drain:
            pending.append(f"{name}_drain_above_maximum")
        if min_absorb is not None and absorption < min_absorb:
            pending.append(f"{name}_absorption_below_minimum")
        if burst_rate > service_rate and net:
            pending.append(f"{name}_burst_rate_above_service_rate")

        out["episodes"].append({
            "name": name, "trigger": ep["trigger"],
            "net_burst_jobs": net, "peak_demand_jobs": peak_demand,
            "effective_slots": effective, "peak_queue": peak_queue,
            "drain_minutes": drain,
            "burst_rate_per_minute": burst_rate,
            "service_rate_per_minute": service_rate,
            "absorption_pct": absorption})
        out["burst_jobs"] += ints["burst_jobs"]
        out["net_burst_jobs"] += net
        out["max_peak_queue"] = max(out["max_peak_queue"], peak_queue)
        if drain is not None and (
                out["max_drain_minutes"] is None
                or drain > out["max_drain_minutes"]):
            out["max_drain_minutes"] = drain
    out["episode_count"] = len(out["episodes"])

    for field, derived in (
            ("declared_episode_count", out["episode_count"]),
            ("declared_burst_jobs", out["burst_jobs"]),
            ("declared_net_burst_jobs", out["net_burst_jobs"]),
            ("declared_max_peak_queue", out["max_peak_queue"])):
        value = receipt.get(field)
        if value is not None and (not _int(value)
                                  or value != derived):
            errors.append(f"{field}_mismatch")
    declared_drain = receipt.get("declared_max_drain_minutes")
    if declared_drain is not None:
        if not _num(declared_drain) \
                or out["max_drain_minutes"] is None \
                or abs(declared_drain
                       - out["max_drain_minutes"]) > 0.1:
            errors.append("declared_max_drain_minutes_mismatch")

    out["verdict"] = "fail" if errors else \
        "pending" if pending else "ok"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI 突发吸收回执校验（只本地）")
    ap.add_argument("--fixture", help="突发吸收回执 JSON 路径")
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
