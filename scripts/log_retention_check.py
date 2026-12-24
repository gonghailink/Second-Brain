#!/usr/bin/env python3
"""CI run 日志保留声明校验（图纸行:CI，只本地）。

与 artifact_check（制品 retention_days）、expire_check（到期面）
分工：本件专管 workflow run 日志保留面——保留天数是否在平台
上限内、红 run 日志有没有留够排查期、到期前有没有归档、
声明的清理有没有真执行（最老日志年龄超保留期 = 声明与实况
打架）。log_retention 对版 != 日志真可查 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝
不回显。

输入 JSON：{"checked_at": ISO带时区,
  "entries": [{"workflow": "ci.yml", "retention_days": 90,
               "failure_retention_days": 90,
               "archive_before_expiry": true,
               "archive_destination_kind": "object_storage",
               "deletion_mode": "auto",
               "last_purge_at": ISO带时区|null,
               "oldest_log_age_days": 40}],
  "declared_entry_count": int, "declared_archive_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "authorization", "access_key", "session_token",
                     "private_key", "archive_key"}
DESTINATIONS = {"none", "object_storage", "artifact", "repo"}
DELETION_MODES = {"auto", "manual", "never"}
MAX_RETENTION_DAYS = 400
MIN_DEBUG_DAYS = 7
MIN_FAILURE_DAYS = 14
SHORT_RETENTION_DAYS = 30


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


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "archive_count": None}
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
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_log_retention_entries")
    seen = set()
    archive_count = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        wf = e.get("workflow")
        if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
            errors.append(p + "_workflow_invalid")
        elif wf in seen:
            errors.append(p + "_duplicate_workflow")
        seen.add(wf)
        retention = e.get("retention_days")
        if not _int(retention) or retention < 1:
            errors.append(p + "_retention_days_invalid")
            retention = None
        elif retention > MAX_RETENTION_DAYS:
            errors.append(p + "_retention_beyond_platform_max")
        elif retention < MIN_DEBUG_DAYS:
            pending.append(p + "_retention_too_short_to_debug")
        failure = e.get("failure_retention_days")
        if not _int(failure) or failure < 1:
            errors.append(p + "_failure_retention_days_invalid")
        elif failure > MAX_RETENTION_DAYS:
            errors.append(p + "_failure_retention_beyond_platform_max")
        elif failure < MIN_FAILURE_DAYS:
            pending.append(p + "_failure_logs_kept_too_short")
        elif retention is not None and failure < retention:
            pending.append(p + "_failure_kept_shorter_than_success")
        archive = e.get("archive_before_expiry")
        if not isinstance(archive, bool):
            errors.append(p + "_archive_before_expiry_not_bool")
        elif archive:
            archive_count += 1
        dest = e.get("archive_destination_kind")
        if dest not in DESTINATIONS:
            errors.append(p + "_archive_destination_invalid")
        elif archive is True and dest == "none":
            errors.append(p + "_archive_claimed_without_destination")
        elif archive is True and dest == "artifact":
            pending.append(p + "_archive_to_expiring_artifact")
        elif archive is False and dest != "none":
            pending.append(p + "_destination_without_archive")
        if archive is False and retention is not None and \
                retention < SHORT_RETENTION_DAYS:
            pending.append(p + "_short_retention_without_archive")
        mode = e.get("deletion_mode")
        if mode not in DELETION_MODES:
            errors.append(p + "_deletion_mode_invalid")
        elif mode == "never":
            errors.append(p + "_never_delete_beyond_platform_max")
        elif mode == "manual":
            pending.append(p + "_manual_purge_may_lapse")
        purge_raw = e.get("last_purge_at")
        purge = _time(purge_raw) if purge_raw is not None else None
        if purge_raw is not None and purge is None:
            errors.append(p + "_last_purge_at_invalid")
        elif purge is not None and checked_at is not None:
            if purge > checked_at:
                errors.append(p + "_last_purge_in_future")
            elif retention is not None and \
                    checked_at - purge > timedelta(days=retention):
                pending.append(p + "_purge_stale_beyond_retention")
        elif purge is None and mode == "auto":
            pending.append(p + "_auto_purge_never_recorded")
        oldest = e.get("oldest_log_age_days")
        if not _int(oldest) or oldest < 0:
            errors.append(p + "_oldest_log_age_days_invalid")
        elif retention is not None and oldest > retention:
            errors.append(p + "_oldest_log_beyond_declared_retention")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_archive_count")) or \
            receipt.get("declared_archive_count") != archive_count:
        errors.append("declared_archive_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), archive_count=archive_count)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending", "mode": "dry-run-no-network",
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
