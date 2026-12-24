#!/usr/bin/env python3
"""CI 压力破点测试声明校验（图纸行:CI，只本地）。

与 load_check（预期峰值负载）、soak_check（长时耐久）、
spike_check（突刺）、chaos_check（故障注入）分工：本件专管
stress 面——逐步加压到破点（breaking point）有没有真压过预期
峰值、破点余量派生复算、破点处错误率派生复算、卸压后恢复
时长有没有超限/没恢复被藏、加压阶梯够不够、门槛棘轮
（只许收紧）、观察陈旧。压力声明对版 != 系统真扛得住
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。直打 production 加压判错。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "k6",
               "environment": "staging",
               "expected_peak_rps": 1000,
               "breaking_point_rps": 1600,
               "declared_headroom_pct": 60.0,
               "min_headroom_pct": 50,
               "baseline_min_headroom_pct": 50,
               "peak_requests_total": 10000,
               "peak_requests_failed": 300,
               "declared_peak_error_rate_pct": 3.0,
               "max_peak_error_rate_pct": 10,
               "baseline_max_peak_error_rate_pct": 10,
               "ramp_steps": 8,
               "recovered": true, "recovery_seconds": 45,
               "max_recovery_seconds": 120,
               "baseline_max_recovery_seconds": 120,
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
                     "stress_token", "authorization", "access_key",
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


def _max_threshold(e, name, baseline_name, lax_over, p, errors, pending):
    """上限门槛：越小越严，棘轮只许收紧（变小）。"""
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


def _min_threshold(e, name, baseline_name, lax_under, p, errors, pending):
    """下限门槛：越大越严，棘轮只许收紧（变大）。"""
    limit = e.get(name)
    if not _num(limit) or limit < 0:
        errors.append(p + "_" + name + "_invalid")
        return None
    if lax_under is not None and limit < lax_under:
        pending.append(p + "_" + name + "_too_lax")
    baseline = e.get(baseline_name)
    if baseline is not None:
        if not _num(baseline) or baseline < 0:
            errors.append(p + "_" + baseline_name + "_invalid")
        elif limit < baseline:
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
    if not isinstance(entries, list) or not entries:
        errors.append("entries_missing_or_empty")
        entries = entries if isinstance(entries, list) else []
    seen_targets = set()
    over = 0
    for i, e in enumerate(entries):
        p = "entry_%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen_targets:
            errors.append(p + "_target_duplicate")
        else:
            seen_targets.add(target)
        if e.get("tool") not in TOOLS:
            errors.append(p + "_tool_invalid")
        env = e.get("environment")
        if env == "production":
            errors.append(p + "_production_stress_forbidden")
        elif env not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        entry_over = False
        # 破点余量派生复算
        peak = e.get("expected_peak_rps")
        breaking = e.get("breaking_point_rps")
        headroom = None
        if not _num(peak) or peak <= 0:
            errors.append(p + "_expected_peak_rps_invalid")
        if not _num(breaking) or breaking <= 0:
            errors.append(p + "_breaking_point_rps_invalid")
        if _num(peak) and peak > 0 and _num(breaking) and breaking > 0:
            headroom = (breaking - peak) * 100.0 / peak
            declared = e.get("declared_headroom_pct")
            if not _num(declared) or abs(declared - headroom) > 0.1:
                errors.append(p + "_declared_headroom_pct_mismatch")
            if breaking <= peak:
                pending.append(p + "_breaking_point_not_above_peak")
                entry_over = True
        min_head = _min_threshold(
            e, "min_headroom_pct", "baseline_min_headroom_pct",
            10, p, errors, pending)
        if headroom is not None and min_head is not None \
                and headroom < min_head:
            entry_over = True
        # 破点错误率派生复算
        total = e.get("peak_requests_total")
        failed = e.get("peak_requests_failed")
        rate = None
        if not _int(total) or total <= 0:
            errors.append(p + "_peak_requests_total_invalid")
        if not _int(failed) or failed < 0:
            errors.append(p + "_peak_requests_failed_invalid")
        if _int(total) and total > 0 and _int(failed) and failed >= 0:
            if failed > total:
                errors.append(p + "_peak_requests_failed_exceeds_total")
            else:
                rate = failed * 100.0 / total
                declared = e.get("declared_peak_error_rate_pct")
                if not _num(declared) or abs(declared - rate) > 0.01:
                    errors.append(
                        p + "_declared_peak_error_rate_pct_mismatch")
        max_rate = _max_threshold(
            e, "max_peak_error_rate_pct",
            "baseline_max_peak_error_rate_pct", 25, p, errors, pending)
        if rate is not None and max_rate is not None and rate > max_rate:
            entry_over = True
        # 加压阶梯
        steps = e.get("ramp_steps")
        if not _int(steps) or steps < 1:
            errors.append(p + "_ramp_steps_invalid")
        elif steps < 3:
            pending.append(p + "_ramp_steps_too_few_not_stress")
        # 卸压恢复
        recovered = e.get("recovered")
        if not isinstance(recovered, bool):
            errors.append(p + "_recovered_invalid")
        elif not recovered:
            pending.append(p + "_not_recovered_after_stress")
            entry_over = True
        rec = e.get("recovery_seconds")
        if not _num(rec) or rec < 0:
            errors.append(p + "_recovery_seconds_invalid")
        max_rec = _max_threshold(
            e, "max_recovery_seconds",
            "baseline_max_recovery_seconds", 1800, p, errors, pending)
        if _num(rec) and max_rec is not None and rec > max_rec:
            entry_over = True
        if entry_over:
            over += 1
        # 观察陈旧
        observed = _time(e.get("observed_at"))
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_at_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_hours_mismatch")
            max_age = e.get("max_age_hours")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending or over
                                         else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["unreadable"], "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
