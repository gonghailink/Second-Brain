#!/usr/bin/env python3
"""CI flaky 不稳定测试门声明校验（图纸行:CI，只本地）。

与 quarantine_check（隔离名单本身）、rerun_check（重跑动作）、
coverage_check（行覆盖率）分工：本件专管 flaky 面——每个测试套件
有没有真测出不稳定测试、flaky 率/超标数/观察年龄必须派生复算不许
自己说了算、未分诊/过期隔离不许压着、观察轮次太少不许冒充稳定、
容忍门槛只许收紧不许悄悄放宽（棘轮）、观察陈旧。flaky 声明对版
!= 测试真稳定 != CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "buildpulse",
               "total_tests": 500, "flaky_tests": 0,
               "declared_flaky_rate_pct": 0.0,
               "runs_observed": 50, "triaged_count": 0,
               "quarantined_tests": 0, "expired_quarantine": 0,
               "max_flaky": 0, "baseline_max_flaky": 0,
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
                     "flaky_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"buildpulse", "trunk", "datadog-ci", "testpulse",
         "launchable", "develocity", "circleci-insights",
         "github-actions"}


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
        pending.append("no_flaky_entries")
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
        total = e.get("total_tests")
        flaky = e.get("flaky_tests")
        total_ok = _int(total) and total > 0
        flaky_ok = _int(flaky) and flaky >= 0
        if not total_ok:
            errors.append(p + "_total_tests_invalid")
            total = None
        if not flaky_ok:
            errors.append(p + "_flaky_tests_invalid")
            flaky = None
        if total is not None and flaky is not None:
            if flaky > total:
                errors.append(p + "_flaky_over_total")
            if total < 50:
                pending.append(p + "_tests_too_few_to_claim")
            rate = flaky * 100.0 / total
            declared_rate = e.get("declared_flaky_rate_pct")
            if not _num(declared_rate) or declared_rate < 0:
                errors.append(p + "_declared_flaky_rate_invalid")
            elif abs(declared_rate - rate) > 0.1:
                errors.append(p + "_declared_flaky_rate_mismatch_derived")
            if flaky > 0:
                pending.append(p + "_flaky_tests_present")
        runs = e.get("runs_observed")
        if not _int(runs) or runs < 0:
            errors.append(p + "_runs_observed_invalid")
        elif runs < 10:
            pending.append(p + "_runs_too_few_to_claim_stable")
        triaged = e.get("triaged_count")
        if not _int(triaged) or triaged < 0:
            errors.append(p + "_triaged_count_invalid")
        elif flaky is not None:
            if triaged > flaky:
                errors.append(p + "_triaged_over_flaky")
            elif triaged < flaky:
                pending.append(p + "_untriaged_flaky_tests")
        quarantined = e.get("quarantined_tests")
        expired = e.get("expired_quarantine")
        if not _int(quarantined) or quarantined < 0:
            errors.append(p + "_quarantined_tests_invalid")
            quarantined = None
        elif flaky is not None and quarantined > flaky:
            errors.append(p + "_quarantined_over_flaky")
        if not _int(expired) or expired < 0:
            errors.append(p + "_expired_quarantine_invalid")
        elif quarantined is not None and expired > quarantined:
            errors.append(p + "_expired_over_quarantined")
        elif expired > 0:
            pending.append(p + "_expired_quarantine_still_suppressing")
        max_flaky = e.get("max_flaky")
        if not _int(max_flaky) or max_flaky < 0:
            errors.append(p + "_max_flaky_invalid")
        elif max_flaky > 10:
            pending.append(p + "_max_flaky_too_lax")
        if flaky is not None and _int(max_flaky) and flaky > max_flaky:
            over += 1
            pending.append(p + "_flaky_over_threshold")
        base_max = e.get("baseline_max_flaky")
        if base_max is not None:
            if not _int(base_max) or base_max < 0:
                errors.append(p + "_baseline_max_flaky_invalid")
            elif _int(max_flaky) and max_flaky > base_max:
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
