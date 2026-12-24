#!/usr/bin/env python3
"""CI 回滚就绪声明校验（图纸行:CI，只本地）。

与 deployment_check（部署登记）、canary_check（金丝雀放量）、
smoke_check（部署后探活）分工：本件专管 rollback 面——上一版
制品还在不在、回滚真演练过没有且演练陈不陈旧、回滚要多久、
数据迁移可不可逆、历史回滚成功率派生复算不许自己说了算、
数据丢失窗口有没有超界、门槛只许收紧（棘轮）。回滚声明对版
!= 真能回滚 != CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "second-brain", "tool": "wrangler",
               "environment": "production",
               "current_version": "2026.12.25-2",
               "previous_version": "2026.12.25-1",
               "rollback_artifact_available": true,
               "rollback_tested_at": ISO带时区,
               "declared_test_age_days": 1.0, "max_test_age_days": 30,
               "rollback_duration_seconds": 120,
               "max_rollback_seconds": 600,
               "has_migration": true, "migration_reversible": true,
               "rollback_attempts": 5, "rollback_successes": 5,
               "declared_success_rate_pct": 100.0,
               "min_success_rate_pct": 100,
               "baseline_min_success_rate_pct": 100,
               "rpo_seconds": 60, "max_rpo_seconds": 300,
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
                     "rollback_token", "authorization", "access_key",
                     "session_token", "private_key"}
TOOLS = {"argocd", "flux", "kubernetes", "helm", "terraform",
         "github-actions", "cloudflare", "wrangler", "vercel",
         "netlify"}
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
        pending.append("no_rollback_entries")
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
        current = e.get("current_version")
        previous = e.get("previous_version")
        if not isinstance(current, str) or not current.strip():
            errors.append(p + "_current_version_invalid")
            current = None
        if not isinstance(previous, str) or not previous.strip():
            errors.append(p + "_previous_version_invalid")
            previous = None
        if current is not None and previous is not None and \
                current.strip() == previous.strip():
            errors.append(p + "_previous_same_as_current")
        artifact = e.get("rollback_artifact_available")
        if not isinstance(artifact, bool):
            errors.append(p + "_rollback_artifact_available_invalid")
        elif artifact is not True:
            pending.append(p + "_rollback_artifact_missing")
        tested_at = _time(e.get("rollback_tested_at"))
        if tested_at is None:
            errors.append(p + "_rollback_tested_at_invalid")
        elif checked is not None:
            if tested_at > checked:
                errors.append(p + "_rollback_tested_at_in_future")
            else:
                test_age = (checked - tested_at).total_seconds() / 86400.0
                declared_test_age = e.get("declared_test_age_days")
                if not _num(declared_test_age) or declared_test_age < 0:
                    errors.append(p + "_declared_test_age_days_invalid")
                elif abs(declared_test_age - test_age) > 0.01:
                    errors.append(
                        p + "_declared_test_age_days_mismatch_derived")
                max_test_age = e.get("max_test_age_days")
                if not _num(max_test_age) or max_test_age < 1 or \
                        max_test_age > 90:
                    errors.append(p + "_max_test_age_days_invalid")
                elif test_age > max_test_age:
                    pending.append(p + "_rollback_test_stale")
        duration = e.get("rollback_duration_seconds")
        if not _num(duration) or duration <= 0:
            errors.append(p + "_rollback_duration_seconds_invalid")
            duration = None
        max_duration = e.get("max_rollback_seconds")
        if not _num(max_duration) or max_duration <= 0 or \
                max_duration > 86400:
            errors.append(p + "_max_rollback_seconds_invalid")
            max_duration = None
        elif max_duration > 3600:
            pending.append(p + "_max_rollback_too_lax")
        if duration is not None and max_duration is not None and \
                duration > max_duration:
            pending.append(p + "_rollback_too_slow")
        has_migration = e.get("has_migration")
        reversible = e.get("migration_reversible")
        if not isinstance(has_migration, bool):
            errors.append(p + "_has_migration_invalid")
        if not isinstance(reversible, bool):
            errors.append(p + "_migration_reversible_invalid")
        elif has_migration is True and reversible is not True:
            pending.append(p + "_migration_not_reversible")
        elif has_migration is False and reversible is True:
            errors.append(p + "_reversible_without_migration")
        attempts = e.get("rollback_attempts")
        successes = e.get("rollback_successes")
        if not _int(attempts) or attempts < 0:
            errors.append(p + "_rollback_attempts_invalid")
            attempts = None
        elif attempts < 3:
            pending.append(p + "_rollback_attempts_too_few_sample")
        if not _int(successes) or successes < 0:
            errors.append(p + "_rollback_successes_invalid")
            successes = None
        success_rate = None
        if attempts is not None and successes is not None:
            if successes > attempts:
                errors.append(p + "_successes_over_attempts")
            elif attempts > 0:
                success_rate = successes * 100.0 / attempts
                declared_rate = e.get("declared_success_rate_pct")
                if not _num(declared_rate) or declared_rate < 0 or \
                        declared_rate > 100:
                    errors.append(p + "_declared_success_rate_pct_invalid")
                elif abs(declared_rate - success_rate) > 0.1:
                    errors.append(
                        p + "_declared_success_rate_pct_mismatch_derived")
                if successes < attempts:
                    pending.append(p + "_rollback_failures_on_record")
        min_rate = e.get("min_success_rate_pct")
        if not _num(min_rate) or min_rate < 50 or min_rate > 100:
            errors.append(p + "_min_success_rate_pct_invalid")
            min_rate = None
        elif min_rate < 90:
            pending.append(p + "_min_success_rate_too_lax")
        if success_rate is not None and min_rate is not None and \
                success_rate < min_rate:
            over += 1
            pending.append(p + "_success_rate_below_threshold")
        baseline = e.get("baseline_min_success_rate_pct")
        if baseline is not None:
            if not _num(baseline) or baseline < 0 or baseline > 100:
                errors.append(
                    p + "_baseline_min_success_rate_pct_invalid")
            elif min_rate is not None and min_rate < baseline:
                pending.append(p + "_threshold_loosened_ratchet_broken")
        rpo = e.get("rpo_seconds")
        if not _num(rpo) or rpo < 0:
            errors.append(p + "_rpo_seconds_invalid")
            rpo = None
        max_rpo = e.get("max_rpo_seconds")
        if not _num(max_rpo) or max_rpo < 0 or max_rpo > 86400:
            errors.append(p + "_max_rpo_seconds_invalid")
            max_rpo = None
        elif max_rpo > 3600:
            pending.append(p + "_max_rpo_too_lax")
        if rpo is not None and max_rpo is not None and rpo > max_rpo:
            pending.append(p + "_data_loss_window_over_rpo")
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
