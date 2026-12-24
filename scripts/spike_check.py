#!/usr/bin/env python3
"""CI 突发流量尖峰门声明校验（图纸行:CI，只本地）。

与 load_check（稳态并发负载）、soak_check（长时耐久）、
chaos_check（故障注入）、benchmark_check（单点基准）分工：
本件专管 spike 面——流量骤增数倍时错误率/p95 退化/恢复时长
有没有真测、尖峰倍数与退化率派生复算不许自己说了算、
爬升太慢不算突发、倍数太小不算尖峰、直打 production
施压判错、门槛只许收紧（棘轮）、观察陈旧。尖峰声明对版
!= 系统真扛得住突发 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "k6",
               "environment": "staging",
               "baseline_rps": 100, "spike_rps": 500,
               "declared_spike_multiple": 5.0,
               "ramp_seconds": 10, "hold_seconds": 120,
               "requests_total": 60000, "failed_requests": 60,
               "declared_error_rate_pct": 0.1,
               "baseline_p95_ms": 200, "spike_p95_ms": 420,
               "declared_p95_degradation_pct": 110.0,
               "recovery_seconds": 45,
               "max_error_rate_pct": 1.0,
               "max_p95_degradation_pct": 200.0,
               "max_recovery_seconds": 120,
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
                     "spike_token", "authorization", "access_key",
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
        pending.append("no_spike_entries")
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
            errors.append(p + "_spike_on_production_forbidden")
        elif env not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        baseline_rps = e.get("baseline_rps")
        if not _num(baseline_rps) or baseline_rps <= 0:
            errors.append(p + "_baseline_rps_invalid")
            baseline_rps = None
        spike_rps = e.get("spike_rps")
        if not _num(spike_rps) or spike_rps <= 0:
            errors.append(p + "_spike_rps_invalid")
            spike_rps = None
        if baseline_rps is not None and spike_rps is not None:
            multiple = spike_rps / baseline_rps
            declared_m = e.get("declared_spike_multiple")
            if not _num(declared_m) or declared_m <= 0:
                errors.append(p + "_declared_spike_multiple_invalid")
            elif abs(declared_m - multiple) > 0.01:
                errors.append(
                    p + "_declared_spike_multiple_mismatch_derived")
            if multiple < 2:
                pending.append(p + "_multiple_too_small_not_spike")
        ramp = e.get("ramp_seconds")
        if not _num(ramp) or ramp < 0:
            errors.append(p + "_ramp_seconds_invalid")
        elif ramp > 60:
            pending.append(p + "_ramp_too_slow_not_sudden")
        hold = e.get("hold_seconds")
        if not _num(hold) or hold <= 0:
            errors.append(p + "_hold_seconds_invalid")
        elif hold < 30:
            pending.append(p + "_hold_too_short_not_spike")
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
        base_p95 = e.get("baseline_p95_ms")
        if not _num(base_p95) or base_p95 <= 0:
            errors.append(p + "_baseline_p95_ms_invalid")
            base_p95 = None
        spike_p95 = e.get("spike_p95_ms")
        if not _num(spike_p95) or spike_p95 <= 0:
            errors.append(p + "_spike_p95_ms_invalid")
            spike_p95 = None
        degradation = None
        if base_p95 is not None and spike_p95 is not None:
            degradation = (spike_p95 - base_p95) * 100.0 / base_p95
            declared_d = e.get("declared_p95_degradation_pct")
            if not _num(declared_d):
                errors.append(
                    p + "_declared_p95_degradation_pct_invalid")
            elif abs(declared_d - degradation) > 0.1:
                errors.append(
                    p + "_declared_p95_degradation_pct_mismatch_derived")
        recovery = e.get("recovery_seconds")
        if not _num(recovery) or recovery < 0:
            errors.append(p + "_recovery_seconds_invalid")
            recovery = None
        entry_over = False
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
        max_deg = e.get("max_p95_degradation_pct")
        if not _num(max_deg) or max_deg < 0:
            errors.append(p + "_max_p95_degradation_pct_invalid")
            max_deg = None
        elif max_deg > 500:
            pending.append(p + "_max_p95_degradation_too_lax")
        if degradation is not None and max_deg is not None and \
                degradation > max_deg:
            entry_over = True
            pending.append(p + "_p95_degradation_over_threshold")
        max_rec = e.get("max_recovery_seconds")
        if not _num(max_rec) or max_rec <= 0 or max_rec > 86400:
            errors.append(p + "_max_recovery_seconds_invalid")
            max_rec = None
        elif max_rec > 600:
            pending.append(p + "_max_recovery_too_lax")
        if recovery is not None and max_rec is not None and \
                recovery > max_rec:
            entry_over = True
            pending.append(p + "_recovery_over_threshold")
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
