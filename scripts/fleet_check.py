#!/usr/bin/env python3
"""CI runner 舰队容量时序回执校验（图纸行:CI，只本地）。

与 runner_check（单个时点舰队清单：身份/状态/labels）、
runtime_check（job 实际跑在哪台机）、queue/starve（排队等待与
饥饿）分工：本件专管一段窗口内舰队容量随时间的变化——快照
序列是否连续覆盖窗口（缺口判 pending 不冒充全程有容量）、
每池计数自洽（total=online+offline、online=busy+idle）、
池 online 跌破声明最低在线判 pending、末时点未达 desired
判 pending（扩缩容未到位不冒充）、故障域集中（单域占 online
过高判 pending，单点故障不冒充冗余）、排队却零空闲判
pending、总量骤变判 pending（churn 尖峰）、时间加权可用率
（online_total>0 的区间占比）与声明对版且不低于声明下限、
声明计数与派生对版。时序对版 != CI 全绿 != 已授权 cancel
!= 已处置，永不联网、永不 cancel、永不扩缩容。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "window_start": ISO带时区, "window_end": ISO带时区,
  "max_gap_seconds": 900,              // 可选，快照最大间隔
  "minimum_availability_pct": 99.0,    // 可选
  "pools": [{"name": str, "labels": [str], "desired": int,
             "min_online": int, "max_total": int|null}],
  "snapshots": [{"seq": int, "at": ISO带时区, "queued": int,
    "pools": [{"name": str, "total": int, "online": int,
               "busy": int, "idle": int, "offline": int,
               "domains": {"az-a": int}}]}],
  "declared_snapshot_count": int, "declared_min_online_total": int,
  "declared_peak_queued": int, "declared_availability_pct": float,
  "synthetic": false, "price": null}
退出 0 时序对版完整 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
DEFAULT_MAX_GAP = 900
CONCENTRATION_LIMIT = 0.75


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
            and not isinstance(value, bool))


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
           "snapshot_count": 0, "pool_count": 0,
           "min_online_total": None, "peak_queued": 0,
           "availability_pct": None, "peak_utilization_pct": None,
           "ci_green": False, "cancel_authorized": False,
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
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    checked_at = _time(receipt.get("checked_at"))
    start = _time(receipt.get("window_start"))
    end = _time(receipt.get("window_end"))
    if checked_at is None:
        errors.append("checked_at_invalid")
    if start is None or end is None or not start < end:
        errors.append("window_invalid")
        start = end = None
    if checked_at is not None and end is not None \
            and checked_at < end:
        errors.append("checked_before_window_end")
    max_gap = receipt.get("max_gap_seconds", DEFAULT_MAX_GAP)
    if not _int(max_gap) or max_gap <= 0:
        errors.append("max_gap_seconds_invalid")
        max_gap = DEFAULT_MAX_GAP
    min_avail = receipt.get("minimum_availability_pct")
    if min_avail is not None and (not _num(min_avail)
                                  or not 0 <= min_avail <= 100):
        errors.append("minimum_availability_pct_invalid")
        min_avail = None

    pool_defs = {}
    pools = receipt.get("pools")
    if not isinstance(pools, list) or not pools:
        pending.append("no_pools")
        pools = pools if isinstance(pools, list) else []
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
        if name.lower() in pool_defs:
            errors.append(f"{name}_pool_duplicate")
            continue
        labels = pool.get("labels")
        if not isinstance(labels, list) or not labels or any(
                not isinstance(v, str) or not v.strip()
                for v in labels):
            errors.append(f"{name}_labels_invalid")
        elif len({v.strip().lower() for v in labels}) != len(labels):
            errors.append(f"{name}_labels_duplicate")
        desired, min_online = pool.get("desired"), \
            pool.get("min_online")
        if not _int(desired) or desired <= 0:
            errors.append(f"{name}_desired_invalid")
        if not _int(min_online) or min_online <= 0:
            errors.append(f"{name}_min_online_invalid")
        elif _int(desired) and min_online > desired:
            errors.append(f"{name}_min_online_exceeds_desired")
        max_total = pool.get("max_total")
        if max_total is not None and (not _int(max_total)
                                      or (_int(desired)
                                          and max_total < desired)):
            errors.append(f"{name}_max_total_invalid")
        pool_defs[name.lower()] = {
            "name": name, "desired": desired,
            "min_online": min_online, "max_total": max_total}
    out["pool_count"] = len(pool_defs)

    snapshots = receipt.get("snapshots")
    if not isinstance(snapshots, list) or len(snapshots) < 2:
        pending.append("insufficient_history")
        snapshots = snapshots if isinstance(snapshots, list) else []
    out["snapshot_count"] = len(snapshots)

    prev_at = prev_total = None
    avail_seconds = covered_seconds = 0.0
    prev_online_total = None
    last_totals = {}
    for i, snap in enumerate(snapshots):
        tag = f"snapshots[{i}]"
        if not isinstance(snap, dict):
            errors.append(f"{tag}_not_object")
            continue
        if snap.get("seq") != i + 1:
            errors.append(f"{tag}_seq_not_continuous")
        at = _time(snap.get("at"))
        if at is None:
            errors.append(f"{tag}_at_invalid")
            continue
        if start is not None and not start <= at <= end:
            errors.append(f"{tag}_outside_window")
        if checked_at is not None and at > checked_at:
            errors.append(f"{tag}_in_future")
        if prev_at is not None:
            gap = (at - prev_at).total_seconds()
            if gap <= 0:
                errors.append(f"{tag}_at_not_increasing")
            else:
                if gap > max_gap:
                    pending.append(f"{tag}_snapshot_gap")
                covered_seconds += gap
                if prev_online_total:
                    avail_seconds += gap
        elif start is not None \
                and (at - start).total_seconds() > max_gap:
            pending.append("window_head_gap")

        queued = snap.get("queued")
        if not _int(queued) or queued < 0:
            errors.append(f"{tag}_queued_invalid")
            queued = 0
        out["peak_queued"] = max(out["peak_queued"], queued)

        snap_pools = snap.get("pools")
        if not isinstance(snap_pools, list):
            errors.append(f"{tag}_pools_invalid")
            snap_pools = []
        seen, online_total, idle_total, total_all = set(), 0, 0, 0
        for entry in snap_pools:
            if not isinstance(entry, dict):
                errors.append(f"{tag}_pool_not_object")
                continue
            name = entry.get("name")
            if not isinstance(name, str) \
                    or name.strip().lower() not in pool_defs:
                errors.append(f"{tag}_pool_unknown")
                continue
            key = name.strip().lower()
            if key in seen:
                errors.append(f"{tag}_{key}_duplicate")
                continue
            seen.add(key)
            spec = pool_defs[key]
            counts = {}
            bad = False
            for field in ("total", "online", "busy", "idle",
                          "offline"):
                value = entry.get(field)
                if not _int(value) or value < 0:
                    errors.append(
                        f"{tag}_{spec['name']}_{field}_invalid")
                    bad = True
                counts[field] = value if _int(value) else 0
            if bad:
                continue
            if counts["total"] != counts["online"] \
                    + counts["offline"]:
                errors.append(
                    f"{tag}_{spec['name']}_total_mismatch")
            if counts["online"] != counts["busy"] + counts["idle"]:
                errors.append(
                    f"{tag}_{spec['name']}_online_mismatch")
            if spec["max_total"] is not None \
                    and counts["total"] > spec["max_total"]:
                errors.append(
                    f"{tag}_{spec['name']}_exceeds_max_total")
            if _int(spec["min_online"]) \
                    and counts["online"] < spec["min_online"]:
                pending.append(
                    f"{tag}_{spec['name']}_below_min_online")
            domains = entry.get("domains")
            if domains is not None:
                if not isinstance(domains, dict) or any(
                        not isinstance(k, str) or not k.strip()
                        or not _int(v) or v < 0
                        for k, v in domains.items()):
                    errors.append(
                        f"{tag}_{spec['name']}_domains_invalid")
                elif sum(domains.values()) != counts["online"]:
                    errors.append(
                        f"{tag}_{spec['name']}_domains_mismatch")
                elif counts["online"] >= 2 and domains and \
                        max(domains.values()) / counts["online"] \
                        > CONCENTRATION_LIMIT:
                    pending.append(
                        f"{tag}_{spec['name']}"
                        "_failure_domain_concentration")
            online_total += counts["online"]
            idle_total += counts["idle"]
            total_all += counts["total"]
            last_totals[key] = counts["total"]
            if counts["online"]:
                util = counts["busy"] / counts["online"] * 100
                if out["peak_utilization_pct"] is None \
                        or util > out["peak_utilization_pct"]:
                    out["peak_utilization_pct"] = round(util, 2)
        for key, spec in pool_defs.items():
            if key not in seen:
                errors.append(f"{tag}_{spec['name']}_missing")
        if queued > 0 and idle_total == 0:
            pending.append(f"{tag}_queued_without_idle")
        if out["min_online_total"] is None \
                or online_total < out["min_online_total"]:
            out["min_online_total"] = online_total
        if prev_total is not None and prev_total > 0 and \
                abs(total_all - prev_total) > max(2, prev_total / 2):
            pending.append(f"{tag}_fleet_churn_spike")
        prev_at, prev_total = at, total_all
        prev_online_total = online_total

    if snapshots and end is not None and prev_at is not None \
            and (end - prev_at).total_seconds() > max_gap:
        pending.append("window_tail_gap")
    for key, spec in pool_defs.items():
        if key in last_totals and _int(spec["desired"]) \
                and last_totals[key] != spec["desired"]:
            pending.append(f"{spec['name']}_not_at_desired")
    if covered_seconds > 0:
        out["availability_pct"] = round(
            avail_seconds / covered_seconds * 100, 2)
        if min_avail is not None \
                and out["availability_pct"] < min_avail:
            pending.append("availability_below_minimum")

    for field, derived in (
            ("declared_snapshot_count", out["snapshot_count"]),
            ("declared_min_online_total", out["min_online_total"]),
            ("declared_peak_queued", out["peak_queued"])):
        value = receipt.get(field)
        if value is not None and (not _int(value)
                                  or value != derived):
            errors.append(f"{field}_mismatch")
    declared_avail = receipt.get("declared_availability_pct")
    if declared_avail is not None:
        if not _num(declared_avail) \
                or out["availability_pct"] is None \
                or abs(declared_avail - out["availability_pct"]) > 0.1:
            errors.append("declared_availability_pct_mismatch")

    out["verdict"] = "fail" if errors else \
        "pending" if pending else "ok"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI runner 舰队容量时序回执校验（只本地）")
    ap.add_argument("--fixture", help="舰队时序回执 JSON 路径")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False, "price": None},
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
