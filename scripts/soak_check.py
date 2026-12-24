#!/usr/bin/env python3
"""CI 长时浸泡/耐久测试声明校验（图纸行:CI，只本地）。

与 load_check（短时峰值负载）、chaos_check（故障注入）、
benchmark_check（单点性能基准）分工：本件专管 soak 面——长时间
持续负载下内存有没有持续增长（泄漏斜率派生复算）、错误率派生
复算、p95 延迟随时间漂移派生复算、浸泡时长够不够格算 soak、
进程重启有没有被藏、门槛棘轮（只许收紧）、观察陈旧。浸泡声明
对版 != 系统真耐久 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。直打 production 长时施压
判错（与 load 同律）。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "k6",
               "environment": "staging",
               "duration_hours": 12, "min_duration_hours": 8,
               "requests_total": 100000, "requests_failed": 50,
               "declared_error_rate_pct": 0.05,
               "max_error_rate_pct": 1.0,
               "baseline_max_error_rate_pct": 1.0,
               "memory_start_mb": 512, "memory_end_mb": 548,
               "declared_memory_growth_mb_per_hour": 3.0,
               "max_memory_growth_mb_per_hour": 10,
               "baseline_max_memory_growth_mb_per_hour": 10,
               "p95_start_ms": 200, "p95_end_ms": 220,
               "declared_p95_drift_pct": 10.0,
               "max_p95_drift_pct": 25,
               "baseline_max_p95_drift_pct": 25,
               "restarts": 0, "max_restarts": 0,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_over_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "soak_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"k6", "locust", "jmeter", "gatling", "vegeta", "wrk",
         "artillery", "hey", "bombardier"}
ENVIRONMENTS = {"staging", "preprod", "prod-like"}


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


def _threshold(e, name, baseline_name, lax_over, p, errors, pending):
    """读门槛+棘轮，返回门槛值或 None。"""
    limit = e.get(name)
    if not _num(limit) or limit < 0:
        errors.append(p + "_" + name + "_invalid")
        return None
    if lax_over is not None and limit > lax_over:
        pending.append(p + "_" + name + "_too_lax")
    baseline = e.get(baseline_name)
    if baseline is not None:
        if not _num(baseline) or baseline < 0:
            errors.append(p + "_" + baseline_name + "_invalid")
        elif limit > baseline:
            pending.append(p + "_" + name + "_loosened_ratchet_broken")
    return limit


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "over_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_present"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green"):
        errors.append("ci_green_claimed")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorized_claimed")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_soak_entries")
    seen = set()
    over = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_duplicate_target")
        seen.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_invalid")
        env = e.get("environment")
        if env == "production":
            errors.append(p + "_soak_on_production_forbidden")
        elif env not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        duration = e.get("duration_hours")
        if not _num(duration) or duration <= 0 or duration > 720:
            errors.append(p + "_duration_hours_invalid")
            duration = None
        min_duration = e.get("min_duration_hours")
        if not _num(min_duration) or min_duration <= 0 or \
                min_duration > 720:
            errors.append(p + "_min_duration_hours_invalid")
            min_duration = None
        elif min_duration < 4:
            pending.append(p + "_min_duration_too_short_not_soak")
        if duration is not None and min_duration is not None and \
                duration < min_duration:
            pending.append(p + "_soak_too_short_not_evidence")
        entry_over = False
        total = e.get("requests_total")
        failed = e.get("requests_failed")
        if not _int(total) or total <= 0:
            errors.append(p + "_requests_total_invalid")
            total = None
        if not _int(failed) or failed < 0:
            errors.append(p + "_requests_failed_invalid")
            failed = None
        error_rate = None
        if total is not None and failed is not None:
            if failed > total:
                errors.append(p + "_failed_over_total")
            else:
                error_rate = failed * 100.0 / total
                declared = e.get("declared_error_rate_pct")
                if not _num(declared) or declared < 0 or declared > 100:
                    errors.append(p + "_declared_error_rate_pct_invalid")
                elif abs(declared - error_rate) > 0.01:
                    errors.append(
                        p + "_declared_error_rate_pct_mismatch_derived")
        max_error = _threshold(e, "max_error_rate_pct",
                               "baseline_max_error_rate_pct", 5,
                               p, errors, pending)
        if error_rate is not None and max_error is not None and \
                error_rate > max_error:
            entry_over = True
            pending.append(p + "_error_rate_over_limit")
        mem_start = e.get("memory_start_mb")
        mem_end = e.get("memory_end_mb")
        for name, val in (("memory_start_mb", mem_start),
                          ("memory_end_mb", mem_end)):
            if not _num(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
        growth = None
        if _num(mem_start) and _num(mem_end) and mem_start >= 0 and \
                mem_end >= 0 and duration:
            growth = (mem_end - mem_start) / duration
            declared_growth = e.get(
                "declared_memory_growth_mb_per_hour")
            if not _num(declared_growth):
                errors.append(
                    p + "_declared_memory_growth_mb_per_hour_invalid")
            elif abs(declared_growth - growth) > 0.01:
                errors.append(
                    p + "_declared_memory_growth_mismatch_derived")
        max_growth = _threshold(e, "max_memory_growth_mb_per_hour",
                                "baseline_max_memory_growth_mb_per_hour",
                                100, p, errors, pending)
        if growth is not None and max_growth is not None and \
                growth > max_growth:
            entry_over = True
            pending.append(p + "_memory_growth_over_limit_leak_suspect")
        p95_start = e.get("p95_start_ms")
        p95_end = e.get("p95_end_ms")
        if not _num(p95_start) or p95_start <= 0:
            errors.append(p + "_p95_start_ms_invalid")
            p95_start = None
        if not _num(p95_end) or p95_end < 0:
            errors.append(p + "_p95_end_ms_invalid")
            p95_end = None
        drift = None
        if p95_start is not None and p95_end is not None:
            drift = (p95_end - p95_start) * 100.0 / p95_start
            declared_drift = e.get("declared_p95_drift_pct")
            if not _num(declared_drift):
                errors.append(p + "_declared_p95_drift_pct_invalid")
            elif abs(declared_drift - drift) > 0.1:
                errors.append(
                    p + "_declared_p95_drift_pct_mismatch_derived")
        max_drift = _threshold(e, "max_p95_drift_pct",
                               "baseline_max_p95_drift_pct", 50,
                               p, errors, pending)
        if drift is not None and max_drift is not None and \
                drift > max_drift:
            entry_over = True
            pending.append(p + "_p95_drift_over_limit")
        if entry_over:
            over += 1
        restarts = e.get("restarts")
        max_restarts = e.get("max_restarts")
        if not _int(restarts) or restarts < 0:
            errors.append(p + "_restarts_invalid")
            restarts = None
        if not _int(max_restarts) or max_restarts < 0:
            errors.append(p + "_max_restarts_invalid")
            max_restarts = None
        if restarts is not None and max_restarts is not None and \
                restarts > max_restarts:
            pending.append(p + "_restarts_over_limit_not_hidden")
        observed_at = _time(e.get("observed_at"))
        if observed_at is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            if observed_at > checked:
                errors.append(p + "_observed_at_in_future")
            else:
                age = (checked - observed_at).total_seconds() / 3600.0
                declared_age = e.get("declared_age_hours")
                if not _num(declared_age) or declared_age < 0:
                    errors.append(p + "_declared_age_hours_invalid")
                elif abs(declared_age - age) > 0.01:
                    errors.append(
                        p + "_declared_age_hours_mismatch_derived")
                max_age = e.get("max_age_hours")
                if not _num(max_age) or max_age < 1 or max_age > 720:
                    errors.append(p + "_max_age_hours_invalid")
                elif age > max_age:
                    pending.append(p + "_observation_stale")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_over_count")) or \
            receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "mode": "dry-run-no-network",
                          "ci_green": False, "cancel_authorized": False,
                          "price": None, "pending": ["no_receipt"]}))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid", "ci_green": False,
                          "cancel_authorized": False, "price": None,
                          "errors": ["unreadable"], "pending": []}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
