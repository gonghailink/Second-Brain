#!/usr/bin/env python3
"""CI workflow 注解（annotation）声明校验（图纸行:CI，只本地）。

与 command_check（workflow 命令面）、mask_check（日志脱敏面）、
summary_check（job summary 面）分工：本件专管 ::error/::warning/
::notice 注解面——注解是给人看的红字，级别标错会把真红藏成
黄字、位置缺失让人找不到行、同级超量会被平台截断丢弃。
annotation 声明对版 != 注解真显示 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "build", "level": "error",
               "file": "src/a.py", "line": 12, "col": 3,
               "title": "type error", "message_present": true,
               "step_conclusion": "failure",
               "from_problem_matcher": false}],
  "declared_entry_count": int, "declared_error_count": int,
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
                     "annotation_token", "authorization",
                     "access_key", "session_token", "private_key"}
LEVELS = {"error", "warning", "notice"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped", "unknown"}
# GitHub caps annotations per level per step; beyond it they are dropped.
LEVEL_CAP = 10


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
            "entry_count": None, "error_count": None}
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
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_annotation_entries")
    seen = set()
    error_count = 0
    per_job_level = {}
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        job = e.get("job_id")
        if not isinstance(job, str) or not job.strip():
            errors.append(p + "_job_id_invalid")
        level = e.get("level")
        if level not in LEVELS:
            errors.append(p + "_level_invalid")
        elif level == "error":
            error_count += 1
        if isinstance(job, str) and level in LEVELS:
            key = (job, level)
            per_job_level[key] = per_job_level.get(key, 0) + 1
        file = e.get("file")
        line = e.get("line")
        col = e.get("col")
        if file is not None and (not isinstance(file, str)
                                 or not file.strip()):
            errors.append(p + "_file_invalid")
        if line is not None and (not _int(line) or line < 1):
            errors.append(p + "_line_invalid")
        if col is not None and (not _int(col) or col < 1):
            errors.append(p + "_col_invalid")
        if col is not None and line is None:
            errors.append(p + "_col_without_line")
        if line is not None and not file:
            errors.append(p + "_line_without_file")
        if level == "error" and not file:
            pending.append(p + "_error_annotation_without_location")
        title = e.get("title")
        if title is not None and (not isinstance(title, str)
                                  or not title.strip()):
            errors.append(p + "_title_invalid")
        if isinstance(title, str) and len(title) > 200:
            pending.append(p + "_title_too_long_may_truncate")
        if e.get("message_present") is not True:
            errors.append(p + "_message_missing")
        conclusion = e.get("step_conclusion")
        if conclusion not in CONCLUSIONS:
            errors.append(p + "_step_conclusion_invalid")
        elif conclusion == "unknown":
            pending.append(p + "_step_conclusion_unknown_unaudited")
        # an error annotation on a green step hides whether it failed
        if level == "error" and conclusion == "success":
            pending.append(p + "_error_annotation_on_success_step")
        # a failed step explained only by notice hides the red
        if level == "notice" and conclusion == "failure":
            pending.append(p + "_failure_explained_only_by_notice")
        if not isinstance(e.get("from_problem_matcher"), bool):
            errors.append(p + "_from_problem_matcher_not_bool")
        key = (job, level, file, line, title)
        if key in seen:
            errors.append(p + "_duplicate_annotation_entry")
        seen.add(key)
    for (job, level), count in sorted(per_job_level.items()):
        if count > LEVEL_CAP:
            pending.append(
                f"{job}_{level}_annotations_{count}_over_cap_{LEVEL_CAP}"
                "_may_be_dropped")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_error_count")) or \
            receipt.get("declared_error_count") != error_count:
        errors.append("declared_error_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), error_count=error_count)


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
