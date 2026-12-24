#!/usr/bin/env python3
"""CI 部署后冒烟门声明校验（图纸行:CI，只本地）。

与 e2e_check（关键用户旅程全跑）、deployment_check（部署登记）、
flaky_check（不稳定测试）分工：本件专管 smoke 面——部署后最关键
的几条探活检查有没有真跑、关键检查有没有全过、跳过有没有被藏、
重试后才过有没有掩盖、冒烟跑太久还算不算冒烟、通过率派生复算
不许自己说了算、门槛只许收紧（棘轮）、观察陈旧。冒烟声明对版
!= 产品真可用 != CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "playwright",
               "environment": "staging", "read_only": true,
               "checks_total": 10, "passed": 10, "skipped": 0,
               "declared_failed": 0,
               "declared_pass_rate_pct": 100.0,
               "critical_checks": 4, "critical_passed": 4,
               "duration_seconds": 45, "max_duration_seconds": 300,
               "passed_after_retry": 0,
               "min_pass_rate_pct": 100,
               "baseline_min_pass_rate_pct": 100,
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
                     "smoke_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"playwright", "cypress", "pytest", "newman", "k6",
         "curl", "httpie", "selenium", "puppeteer", "maestro"}
ENVIRONMENTS = {"staging", "preprod", "prod-like", "production"}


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
        pending.append("no_smoke_entries")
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
        if env not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        elif env == "production" and e.get("read_only") is not True:
            errors.append(p + "_production_smoke_must_be_read_only")
        total = e.get("checks_total")
        total_ok = _int(total) and total > 0
        if not total_ok:
            errors.append(p + "_checks_total_invalid")
            total = None
        elif total < 3:
            pending.append(p + "_too_few_checks_not_a_gate")
        passed = e.get("passed")
        if not _int(passed) or passed < 0:
            errors.append(p + "_passed_invalid")
            passed = None
        skipped = e.get("skipped")
        if not _int(skipped) or skipped < 0:
            errors.append(p + "_skipped_invalid")
            skipped = None
        pass_rate = None
        if total is not None and passed is not None and skipped is not None:
            if passed + skipped > total:
                errors.append(p + "_passed_plus_skipped_over_total")
            else:
                failed = total - passed - skipped
                declared_failed = e.get("declared_failed")
                if not _int(declared_failed) or declared_failed != failed:
                    errors.append(p + "_declared_failed_mismatch_derived")
                if failed > 0:
                    pending.append(p + "_smoke_checks_failed")
            if skipped > 0:
                pending.append(p + "_smoke_checks_skipped_unverified")
            pass_rate = passed * 100.0 / total
            declared_rate = e.get("declared_pass_rate_pct")
            if not _num(declared_rate) or declared_rate < 0 or \
                    declared_rate > 100:
                errors.append(p + "_declared_pass_rate_pct_invalid")
            elif abs(declared_rate - pass_rate) > 0.1:
                errors.append(
                    p + "_declared_pass_rate_pct_mismatch_derived")
        critical = e.get("critical_checks")
        critical_passed = e.get("critical_passed")
        if not _int(critical) or critical < 1:
            errors.append(p + "_critical_checks_invalid")
            critical = None
        if not _int(critical_passed) or critical_passed < 0:
            errors.append(p + "_critical_passed_invalid")
            critical_passed = None
        if critical is not None and total is not None and \
                critical > total:
            errors.append(p + "_critical_over_total")
        if critical is not None and critical_passed is not None:
            if critical_passed > critical:
                errors.append(p + "_critical_passed_over_critical")
            elif critical_passed < critical:
                pending.append(p + "_critical_checks_not_all_passed")
        duration = e.get("duration_seconds")
        if not _num(duration) or duration <= 0:
            errors.append(p + "_duration_seconds_invalid")
            duration = None
        max_duration = e.get("max_duration_seconds")
        if not _num(max_duration) or max_duration <= 0 or \
                max_duration > 3600:
            errors.append(p + "_max_duration_seconds_invalid")
            max_duration = None
        elif max_duration > 600:
            pending.append(p + "_max_duration_too_lax_not_smoke")
        if duration is not None and max_duration is not None and \
                duration > max_duration:
            pending.append(p + "_smoke_too_slow")
        retry = e.get("passed_after_retry")
        if not _int(retry) or retry < 0:
            errors.append(p + "_passed_after_retry_invalid")
        elif passed is not None and retry > passed:
            errors.append(p + "_passed_after_retry_over_passed")
        elif retry > 0:
            pending.append(p + "_passed_after_retry_masking")
        min_rate = e.get("min_pass_rate_pct")
        if not _num(min_rate) or min_rate < 50 or min_rate > 100:
            errors.append(p + "_min_pass_rate_pct_invalid")
            min_rate = None
        elif min_rate < 90:
            pending.append(p + "_min_pass_rate_too_lax")
        if pass_rate is not None and min_rate is not None and \
                pass_rate < min_rate:
            over += 1
            pending.append(p + "_pass_rate_below_threshold")
        baseline = e.get("baseline_min_pass_rate_pct")
        if baseline is not None:
            if not _num(baseline) or baseline < 0 or baseline > 100:
                errors.append(p + "_baseline_min_pass_rate_pct_invalid")
            elif min_rate is not None and min_rate < baseline:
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
