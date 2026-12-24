#!/usr/bin/env python3
"""CI 容量供需回执校验（图纸行:CI，只本地）。

与 runner_check（单个时点舰队清单）、fleet_check（舰队容量
时序）、queue/starve（排队等待与饥饿）、concurrency_check
（并发组配置）分工：本件专管一个时点的容量供需账——每池
有效槽位（online_runners*slots_per_runner-reserved_slots，
再受 concurrency_limit 封顶）对当前需求（running+queued）
与预测需求（arrivals_per_hour*avg_job_minutes/60/
target_utilization，Little 定律口径）是否够用：需求超有效
槽位、利用率超目标、余量低于声明下限、排队排空时长
（queued*avg/effective）超声明上限、预测所需超有效槽位、
并发封顶低于预测所需，全部判 pending 并点名池，不冒充
容量充足；running 超有效槽位是回执自相矛盾判错；声明
总数（池数/有效槽/需求槽/缺口槽/最高利用率）与派生逐字
对版。供需对版 != CI 全绿 != 已授权 cancel != 已授权
扩容 != 已处置，永不联网、永不 cancel、永不扩缩容。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "horizon_minutes": 60,                  // 可选，预测窗
  "minimum_headroom_pct": 10.0,           // 可选
  "maximum_drain_minutes": 30.0,          // 可选
  "pools": [{"name": str, "labels": [str],
             "online_runners": int, "slots_per_runner": int,
             "reserved_slots": int,
             "concurrency_limit": int|null,
             "running_jobs": int, "queued_jobs": int,
             "avg_job_minutes": float,
             "arrivals_per_hour": float,
             "target_utilization_pct": float}],
  "declared_pool_count": int, "declared_effective_slots": int,
  "declared_demand_slots": int, "declared_shortfall_slots": int,
  "declared_max_utilization_pct": float,
  "synthetic": false, "price": null}
退出 0 供需对版且容量够 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
DEFAULT_HORIZON = 60
DEFAULT_MIN_HEADROOM = 10.0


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
           "pool_count": 0, "effective_slots": 0, "demand_slots": 0,
           "shortfall_slots": 0, "max_utilization_pct": None,
           "pools": [], "ci_green": False,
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    horizon = receipt.get("horizon_minutes", DEFAULT_HORIZON)
    if not _int(horizon) or not 1 <= horizon <= 10080:
        errors.append("horizon_minutes_invalid")
        horizon = DEFAULT_HORIZON
    min_headroom = receipt.get("minimum_headroom_pct",
                               DEFAULT_MIN_HEADROOM)
    if not _num(min_headroom) or not 0 <= min_headroom < 100:
        errors.append("minimum_headroom_pct_invalid")
        min_headroom = DEFAULT_MIN_HEADROOM
    max_drain = receipt.get("maximum_drain_minutes")
    if max_drain is not None and (not _num(max_drain)
                                  or max_drain <= 0):
        errors.append("maximum_drain_minutes_invalid")
        max_drain = None

    pools = receipt.get("pools")
    if not isinstance(pools, list) or not pools:
        pending.append("no_pools")
        pools = pools if isinstance(pools, list) else []
    seen = set()
    for i, pool in enumerate(pools):
        tag = f"pools[{i}]"
        if not isinstance(pool, dict):
            errors.append(f"{tag}_not_object")
            continue
        name = pool.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"{tag}_name_invalid")
            continue
        name = name.strip()
        if name.lower() in seen:
            errors.append(f"{name}_pool_duplicate")
            continue
        seen.add(name.lower())
        labels = pool.get("labels")
        if not isinstance(labels, list) or not labels or any(
                not isinstance(v, str) or not v.strip()
                for v in labels):
            errors.append(f"{name}_labels_invalid")
        elif len({v.strip().lower() for v in labels}) != len(labels):
            errors.append(f"{name}_labels_duplicate")

        ints = {}
        bad = False
        for field, lo in (("online_runners", 0),
                          ("slots_per_runner", 1),
                          ("reserved_slots", 0),
                          ("running_jobs", 0), ("queued_jobs", 0)):
            value = pool.get(field)
            if not _int(value) or value < lo:
                errors.append(f"{name}_{field}_invalid")
                bad = True
            ints[field] = value if _int(value) else 0
        limit = pool.get("concurrency_limit")
        if limit is not None and (not _int(limit) or limit <= 0):
            errors.append(f"{name}_concurrency_limit_invalid")
            bad = True
            limit = None
        avg = pool.get("avg_job_minutes")
        if not _num(avg) or not 0 < avg <= 1440:
            errors.append(f"{name}_avg_job_minutes_invalid")
            bad = True
            avg = 0
        arrivals = pool.get("arrivals_per_hour")
        if not _num(arrivals) or arrivals < 0:
            errors.append(f"{name}_arrivals_per_hour_invalid")
            bad = True
            arrivals = 0
        target = pool.get("target_utilization_pct")
        if not _num(target) or not 0 < target <= 100:
            errors.append(f"{name}_target_utilization_pct_invalid")
            bad = True
            target = 100
        if bad:
            continue

        gross = ints["online_runners"] * ints["slots_per_runner"]
        if ints["reserved_slots"] > gross:
            errors.append(f"{name}_reserved_exceeds_gross")
            continue
        effective = gross - ints["reserved_slots"]
        if limit is not None:
            effective = min(effective, limit)
        demand = ints["running_jobs"] + ints["queued_jobs"]
        if ints["running_jobs"] > effective:
            errors.append(f"{name}_running_exceeds_effective")
        required_raw = arrivals * avg / 60 / (target / 100)
        required = math.ceil(required_raw) if required_raw else 0
        required_runners = math.ceil(
            (required + ints["reserved_slots"])
            / ints["slots_per_runner"]) if required else 0
        shortfall = max(0, max(demand, required) - effective)
        utilization = (round(demand / effective * 100, 2)
                       if effective else None)
        headroom_pct = (round((effective - demand) / effective
                              * 100, 2) if effective else None)
        drain = (round(ints["queued_jobs"] * avg / effective, 2)
                 if effective and ints["queued_jobs"] else
                 0.0 if not ints["queued_jobs"] else None)

        if effective == 0 and (demand or required):
            pending.append(f"{name}_no_effective_capacity")
        if demand > effective:
            pending.append(f"{name}_demand_over_capacity")
        if utilization is not None and utilization > target:
            pending.append(f"{name}_utilization_above_target")
        if headroom_pct is not None \
                and headroom_pct < min_headroom:
            pending.append(f"{name}_headroom_below_minimum")
        if max_drain is not None and drain is not None \
                and drain > max_drain:
            pending.append(f"{name}_drain_above_maximum")
        if required > effective:
            pending.append(f"{name}_forecast_shortfall")
        if limit is not None and required > limit:
            pending.append(
                f"{name}_concurrency_cap_below_forecast")

        out["pools"].append({
            "name": name, "gross_slots": gross,
            "effective_slots": effective, "demand_slots": demand,
            "utilization_pct": utilization,
            "headroom_slots": effective - demand,
            "headroom_pct": headroom_pct,
            "drain_minutes": drain,
            "forecast_arrivals": round(
                arrivals * horizon / 60, 2),
            "required_slots": required,
            "required_runners": required_runners,
            "shortfall_slots": shortfall})
        out["effective_slots"] += effective
        out["demand_slots"] += demand
        out["shortfall_slots"] += shortfall
        if utilization is not None and (
                out["max_utilization_pct"] is None
                or utilization > out["max_utilization_pct"]):
            out["max_utilization_pct"] = utilization
    out["pool_count"] = len(out["pools"])

    for field, derived in (
            ("declared_pool_count", out["pool_count"]),
            ("declared_effective_slots", out["effective_slots"]),
            ("declared_demand_slots", out["demand_slots"]),
            ("declared_shortfall_slots", out["shortfall_slots"])):
        value = receipt.get(field)
        if value is not None and (not _int(value)
                                  or value != derived):
            errors.append(f"{field}_mismatch")
    declared_util = receipt.get("declared_max_utilization_pct")
    if declared_util is not None:
        if not _num(declared_util) \
                or out["max_utilization_pct"] is None \
                or abs(declared_util
                       - out["max_utilization_pct"]) > 0.1:
            errors.append("declared_max_utilization_pct_mismatch")

    out["verdict"] = "fail" if errors else \
        "pending" if pending else "ok"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI 容量供需回执校验（只本地）")
    ap.add_argument("--fixture", help="容量供需回执 JSON 路径")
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
