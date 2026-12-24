#!/usr/bin/env python3
"""CI e2e 端到端旅程门声明校验（图纸行:CI，只本地）。

与 visual_check（截图比对）、flaky_check（不稳定测试）、
coverage_check（行覆盖率）分工：本件专管 e2e 面——关键用户旅程
有没有真跑全、通过率/失败数/运行年龄必须派生复算不许自己说了算、
关键旅程失败/跳过/重试掩盖不许压着、旅程太少不许冒充覆盖、
通过率门槛只许收紧不许悄悄放宽（棘轮）、运行陈旧。e2e 声明对版
!= 产品真可用 != CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "playwright",
               "environment": "staging",
               "total_journeys": 40, "passed_journeys": 40,
               "skipped_journeys": 0, "declared_failed_journeys": 0,
               "declared_pass_rate_pct": 100.0,
               "critical_journeys": 10, "critical_passed": 10,
               "passed_after_retry": 0,
               "min_pass_rate_pct": 100.0,
               "baseline_min_pass_rate_pct": 100.0,
               "ran_at": ISO带时区,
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
                     "e2e_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"playwright", "cypress", "selenium", "puppeteer",
         "testcafe", "webdriverio", "maestro", "detox"}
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
        pending.append("no_e2e_entries")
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
        if e.get("environment") not in ENVIRONMENTS:
            errors.append(p + "_environment_invalid")
        total = e.get("total_journeys")
        passed = e.get("passed_journeys")
        skipped = e.get("skipped_journeys")
        total_ok = _int(total) and total > 0
        passed_ok = _int(passed) and passed >= 0
        skipped_ok = _int(skipped) and skipped >= 0
        if not total_ok:
            errors.append(p + "_total_journeys_invalid")
            total = None
        if not passed_ok:
            errors.append(p + "_passed_journeys_invalid")
            passed = None
        if not skipped_ok:
            errors.append(p + "_skipped_journeys_invalid")
            skipped = None
        rate = None
        if total is not None and passed is not None and skipped is not None:
            if passed + skipped > total:
                errors.append(p + "_passed_skipped_over_total")
            else:
                failed = total - passed - skipped
                if e.get("declared_failed_journeys") != failed or \
                        not _int(e.get("declared_failed_journeys")):
                    errors.append(p + "_declared_failed_mismatch_derived")
                if failed > 0:
                    pending.append(p + "_failed_journeys_present")
            if total < 10:
                pending.append(p + "_journeys_too_few_to_claim")
            if skipped > 0:
                pending.append(p + "_skipped_journeys_present")
            rate = passed * 100.0 / total
            declared_rate = e.get("declared_pass_rate_pct")
            if not _num(declared_rate) or declared_rate < 0:
                errors.append(p + "_declared_pass_rate_invalid")
            elif abs(declared_rate - rate) > 0.1:
                errors.append(p + "_declared_pass_rate_mismatch_derived")
        critical = e.get("critical_journeys")
        critical_passed = e.get("critical_passed")
        if not _int(critical) or critical <= 0:
            errors.append(p + "_critical_journeys_invalid")
            critical = None
        if not _int(critical_passed) or critical_passed < 0:
            errors.append(p + "_critical_passed_invalid")
            critical_passed = None
        if critical is not None and critical_passed is not None:
            if critical_passed > critical:
                errors.append(p + "_critical_passed_over_critical")
            elif critical_passed < critical:
                pending.append(p + "_critical_journeys_not_all_passing")
            if total is not None and critical > total:
                errors.append(p + "_critical_over_total")
        retry = e.get("passed_after_retry")
        if not _int(retry) or retry < 0:
            errors.append(p + "_passed_after_retry_invalid")
        else:
            if passed is not None and retry > passed:
                errors.append(p + "_passed_after_retry_over_passed")
            elif retry > 0:
                pending.append(p + "_retry_masking_present")
        min_rate = e.get("min_pass_rate_pct")
        if not _num(min_rate) or min_rate < 50 or min_rate > 100:
            errors.append(p + "_min_pass_rate_invalid")
            min_rate = None
        elif min_rate < 90:
            pending.append(p + "_min_pass_rate_too_lax")
        if rate is not None and min_rate is not None and rate < min_rate:
            over += 1
            pending.append(p + "_pass_rate_below_threshold")
        base_min = e.get("baseline_min_pass_rate_pct")
        if base_min is not None:
            if not _num(base_min) or base_min < 50 or base_min > 100:
                errors.append(p + "_baseline_min_pass_rate_invalid")
            elif min_rate is not None and min_rate < base_min:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        ran_at = _time(e.get("ran_at"))
        if ran_at is None:
            errors.append(p + "_ran_at_invalid")
        elif checked is not None:
            if ran_at > checked:
                errors.append(p + "_ran_at_in_future")
            else:
                age = (checked - ran_at).total_seconds() / 3600.0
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
                    pending.append(p + "_run_stale")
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
