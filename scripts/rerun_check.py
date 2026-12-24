#!/usr/bin/env python3
"""CI 重跑 rerun 政策校验（图纸行:CI，只本地）。

与 attempt_check（尝试计数面）、queue_check（排队面）、
concurrency_check（并发取消面）分工：本件专管「失败 run
重跑」政策面——只许重跑失败/取消/超时的 run、重跑次数
有上限、只读角色不许触发、重跑须同 SHA（换 SHA 是新 run
不是重跑、结果不可比）、flaky 反复重跑点名防掩盖真红。
重跑政策对版 != 重跑已执行 != flaky 已治 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "max_reruns": 2,
  "entries": [{"run_id": 123, "attempt": 2,
               "mode": "failed_only", "reason": "infra",
               "actor_role": "maintainer",
               "original_conclusion": "failure",
               "head_sha": "<40hex>", "same_sha": true}],
  "declared_entry_count": int, "declared_rerun_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "rerun_token", "authorization", "access_key",
                     "session_token", "private_key"}
MODES = {"failed_only", "all_jobs"}
REASONS = {"flaky", "infra", "timeout", "manual"}
ROLES = {"maintainer", "write", "read"}
CONCLUSIONS = {"failure", "cancelled", "timed_out", "success",
               "skipped", "neutral"}
RERUNNABLE = {"failure", "cancelled", "timed_out"}
SHA = re.compile(r"^[0-9a-f]{40}$")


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
            "entry_count": None, "rerun_count": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    errors, pending = [], []
    if receipt.get("synthetic") is not False:
        errors.append("synthetic_not_false")
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        errors.append("green_or_cancel_claim_rejected")
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    if not isinstance(receipt.get("workflow"), str) \
            or not receipt["workflow"].strip():
        errors.append("workflow_missing")
    max_reruns = receipt.get("max_reruns")
    if not _int(max_reruns) or not 1 <= max_reruns <= 3:
        errors.append("max_reruns_invalid")
        max_reruns = None
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_not_list")
        entries = []
    if not entries:
        pending.append("no_rerun_entries_recorded")
    seen = set()
    attempts_by_run = {}
    rerun_count = 0
    for i, e in enumerate(entries):
        tag = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag}_not_object")
            continue
        run_id = e.get("run_id")
        if not _int(run_id) or run_id <= 0:
            errors.append(f"{tag}_run_id_invalid")
            run_id = None
        attempt = e.get("attempt")
        if not _int(attempt) or attempt < 2:
            errors.append(f"{tag}_attempt_not_rerun")
            attempt = None
        else:
            rerun_count += 1
            if max_reruns is not None and attempt - 1 > max_reruns:
                errors.append(f"{tag}_rerun_limit_exceeded")
        if run_id is not None and attempt is not None:
            key = (run_id, attempt)
            if key in seen:
                errors.append(f"{tag}_duplicate_rerun")
            seen.add(key)
            attempts_by_run.setdefault(run_id, []).append(attempt)
        mode = e.get("mode")
        if mode not in MODES:
            errors.append(f"{tag}_mode_invalid")
        elif mode == "all_jobs":
            pending.append(f"{tag}_rerun_all_jobs_wasteful")
        reason = e.get("reason")
        if reason not in REASONS:
            errors.append(f"{tag}_reason_invalid")
        if reason == "flaky" and attempt is not None and attempt >= 3:
            pending.append(f"{tag}_flaky_rerun_masking_review")
        role = e.get("actor_role")
        if role not in ROLES:
            errors.append(f"{tag}_actor_role_invalid")
        elif role == "read":
            errors.append(f"{tag}_read_role_cannot_rerun")
        conclusion = e.get("original_conclusion")
        if conclusion not in CONCLUSIONS:
            errors.append(f"{tag}_original_conclusion_invalid")
        elif conclusion not in RERUNNABLE:
            errors.append(f"{tag}_rerun_of_non_failed_run")
        sha = e.get("head_sha")
        if not isinstance(sha, str) or not SHA.match(sha):
            errors.append(f"{tag}_head_sha_invalid")
        same = e.get("same_sha")
        if not isinstance(same, bool):
            errors.append(f"{tag}_same_sha_not_bool")
        elif not same:
            errors.append(f"{tag}_rerun_sha_changed_not_rerun")
    for run_id, attempts in attempts_by_run.items():
        ordered = sorted(attempts)
        if ordered != list(range(2, 2 + len(ordered))):
            errors.append(f"run_{run_id}_attempts_not_contiguous")
    for field, derived in (("declared_entry_count", len(entries)),
                           ("declared_rerun_count", rerun_count)):
        value = receipt.get(field)
        if not _int(value):
            errors.append(f"{field}_not_int")
        elif value != derived:
            errors.append(f"{field}_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), rerun_count=rerun_count)


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("path", nargs="?")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "pending": ["dry-run-no-network"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "unreadable", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
