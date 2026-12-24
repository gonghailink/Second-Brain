#!/usr/bin/env python3
"""CI 步骤/任务内重试声明校验（图纸行:CI，只本地）。

与 rerun_check（整跑重跑）、flaky_check（不稳定测试登记）、
continue_on_error_check（失败继续）分工：本件专管 retry 面——
步骤/job 内自动重试有没有把真失败重试成绿掩盖掉、重试次数
有没有上限且只许收紧、无限重试/对确定性失败（编译/断言）
也重试有没有开、重试率与重试后通过率派生复算有没有藏、
退避间隔够不够、观察陈旧。retry 声明对版 != 失败真已修复
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，凭证
字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "scope": "step",
               "steps_total": 200, "steps_retried": 0,
               "steps_passed_after_retry": 0,
               "steps_failed_after_retry": 0,
               "declared_retry_rate_pct": 0.0,
               "declared_retry_pass_rate_pct": 0.0,
               "max_attempts": 3, "baseline_max_attempts": 3,
               "max_retry_passed": 0,
               "unlimited_retry": false,
               "retry_on_deterministic": false,
               "observed_backoff_seconds": 10,
               "min_backoff_seconds": 5,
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
                     "retry_token", "authorization", "access_key",
                     "session_token", "private_key"}
SCOPES = {"step", "job"}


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
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        if e.get("scope") not in SCOPES:
            errors.append(p + "_scope_not_whitelisted")
        counts = {}
        counts_ok = True
        for name in ("steps_total", "steps_retried",
                     "steps_passed_after_retry",
                     "steps_failed_after_retry"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["steps_total"]) and counts["steps_total"] == 0:
            errors.append(p + "_steps_total_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["steps_total"]
            retried = counts["steps_retried"]
            passed = counts["steps_passed_after_retry"]
            failed = counts["steps_failed_after_retry"]
            if retried > total:
                errors.append(p + "_steps_retried_exceeds_total")
            # 一致性闸：重试过的步骤最终不是重试后过就是重试后
            # 仍败，两者之和必须等于重试数，藏去向判错。
            if passed + failed != retried:
                errors.append(p + "_retry_outcome_mismatch")
            # 双派生复算：重试率与重试后通过率不许自己说了算；
            # 零重试时重试后通过率恒为 0。
            rate = retried * 100.0 / total
            declared = e.get("declared_retry_rate_pct")
            if not _num(declared) or abs(declared - rate) > 0.01:
                errors.append(p + "_declared_retry_rate_mismatch")
            pass_rate = passed * 100.0 / retried if retried else 0.0
            declared_pass = e.get("declared_retry_pass_rate_pct")
            if (not _num(declared_pass)
                    or abs(declared_pass - pass_rate) > 0.01):
                errors.append(
                    p + "_declared_retry_pass_rate_mismatch")
            # 重试后通过零容忍闸（本面独有）：失败重试成绿是
            # flaky 被掩盖的证据，上限只许为零，放宽 pending；
            # 重试后通过超上限计 over 并点名。
            max_passed = e.get("max_retry_passed")
            if not _int(max_passed) or max_passed < 0:
                errors.append(p + "_max_retry_passed_invalid")
            else:
                if max_passed > 0:
                    pending.append(p + "_max_retry_passed_too_lax")
                if passed > max_passed:
                    entry_over = True
                    pending.append(p + "_retry_passed_present")
            # 尝试上限闸：max_attempts 至少 1（1=不重试），
            # >5 pending 太松，棘轮只许收紧（不许较 baseline
            # 放宽）；上限为 1 却有重试自相矛盾判错。
            max_attempts = e.get("max_attempts")
            if not _int(max_attempts) or max_attempts < 1:
                errors.append(p + "_max_attempts_invalid")
            else:
                if max_attempts > 5:
                    pending.append(p + "_max_attempts_too_lax")
                baseline = e.get("baseline_max_attempts")
                if baseline is not None:
                    if not _int(baseline) or baseline < 1:
                        errors.append(
                            p + "_baseline_max_attempts_invalid")
                    elif max_attempts > baseline:
                        pending.append(
                            p + "_max_attempts_loosened_ratchet_broken")
                if max_attempts == 1 and retried > 0:
                    errors.append(
                        p + "_retried_despite_single_attempt")
        # 无限重试零容忍闸（本面独有）：unlimited_retry 开着
        # 等于失败永远重试到绿，pending 点名且计 over。
        unlimited = e.get("unlimited_retry")
        if not isinstance(unlimited, bool):
            errors.append(p + "_unlimited_retry_invalid")
        elif unlimited:
            pending.append(p + "_unlimited_retry_enabled")
            entry_over = True
        # 确定性失败重试闸（本面独有）：编译错误/断言失败重试
        # 只会掩盖真 bug，只许对瞬时故障重试，开着计 over。
        deterministic = e.get("retry_on_deterministic")
        if not isinstance(deterministic, bool):
            errors.append(p + "_retry_on_deterministic_invalid")
        elif deterministic:
            pending.append(p + "_retry_on_deterministic_enabled")
            entry_over = True
        # 退避闸：观测退避低于下限计 over（无退避连打掩盖
        # 瞬时故障也烧配额），恰等于下限算过；下限 <1 秒
        # pending 太松。
        backoff = e.get("observed_backoff_seconds")
        min_backoff = e.get("min_backoff_seconds")
        if not _num(backoff) or backoff < 0:
            errors.append(p + "_observed_backoff_seconds_invalid")
        elif not _num(min_backoff) or min_backoff < 0:
            errors.append(p + "_min_backoff_seconds_invalid")
        else:
            if min_backoff < 1:
                pending.append(p + "_min_backoff_seconds_too_lax")
            if backoff < min_backoff:
                entry_over = True
                pending.append(p + "_backoff_below_min")
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
