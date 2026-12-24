#!/usr/bin/env python3
"""CI 负载门声明校验（图纸行:CI，只本地）。

与 benchmark_check（单点性能基准）、smoke_check（部署后探活）、
e2e_check（关键用户旅程）分工：本件专管 load 面——并发负载下
错误率/吞吐/p95 延迟有没有真测、派生复算不许自己说了算、
p99 不许小于 p95 自相矛盾、直打 production 施压判错、
门槛只许收紧（棘轮）、观察陈旧。负载声明对版 != 系统真扛得住
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "k6",
               "environment": "staging", "virtual_users": 50,
               "duration_seconds": 300, "requests_total": 30000,
               "failed_requests": 30,
               "declared_error_rate_pct": 0.1,
               "declared_throughput_rps": 100.0,
               "p95_ms": 420, "p99_ms": 800, "max_p95_ms": 500,
               "max_error_rate_pct": 1.0,
               "baseline_max_error_rate_pct": 1.0,
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 24}],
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
                     "load_token", "authorization", "access_key",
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
        pending.append("no_load_entries")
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
            errors.append(p + "_load_on_production_forbidden")
        elif env not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        vus = e.get("virtual_users")
        if not _int(vus) or vus < 1:
            errors.append(p + "_virtual_users_invalid")
            vus = None
        elif vus < 10:
            pending.append(p + "_too_few_virtual_users_not_load")
        duration = e.get("duration_seconds")
        if not _num(duration) or duration <= 0:
            errors.append(p + "_duration_seconds_invalid")
            duration = None
        elif duration < 60:
            pending.append(p + "_duration_too_short_not_load")
        total = e.get("requests_total")
        if not _int(total) or total <= 0:
            errors.append(p + "_requests_total_invalid")
            total = None
        failed = e.get("failed_requests")
        if not _int(failed) or failed < 0:
            errors.append(p + "_failed_requests_invalid")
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
        if total is not None and duration is not None:
            throughput = total / duration
            declared_t = e.get("declared_throughput_rps")
            if not _num(declared_t) or declared_t <= 0:
                errors.append(p + "_declared_throughput_rps_invalid")
            elif abs(declared_t - throughput) > max(0.1, throughput * 0.01):
                errors.append(
                    p + "_declared_throughput_rps_mismatch_derived")
        p95 = e.get("p95_ms")
        if not _num(p95) or p95 <= 0:
            errors.append(p + "_p95_ms_invalid")
            p95 = None
        p99 = e.get("p99_ms")
        if not _num(p99) or p99 <= 0:
            errors.append(p + "_p99_ms_invalid")
            p99 = None
        if p95 is not None and p99 is not None and p99 < p95:
            errors.append(p + "_p99_below_p95_inconsistent")
        max_p95 = e.get("max_p95_ms")
        if not _num(max_p95) or max_p95 <= 0 or max_p95 > 60000:
            errors.append(p + "_max_p95_ms_invalid")
            max_p95 = None
        elif max_p95 > 5000:
            pending.append(p + "_max_p95_too_lax")
        entry_over = False
        if p95 is not None and max_p95 is not None and p95 > max_p95:
            entry_over = True
            pending.append(p + "_p95_over_threshold")
        max_err = e.get("max_error_rate_pct")
        if not _num(max_err) or max_err < 0 or max_err > 100:
            errors.append(p + "_max_error_rate_pct_invalid")
            max_err = None
        elif max_err > 5:
            pending.append(p + "_max_error_rate_too_lax")
        if error_rate is not None and max_err is not None and \
                error_rate > max_err:
            entry_over = True
            pending.append(p + "_error_rate_over_threshold")
        if entry_over:
            over += 1
        baseline = e.get("baseline_max_error_rate_pct")
        if baseline is not None:
            if not _num(baseline) or baseline < 0 or baseline > 100:
                errors.append(p + "_baseline_max_error_rate_pct_invalid")
            elif max_err is not None and max_err > baseline:
                pending.append(p + "_threshold_loosened_ratchet_broken")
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
