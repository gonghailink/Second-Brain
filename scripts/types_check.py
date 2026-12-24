#!/usr/bin/env python3
"""CI types 活动类型过滤声明校验（图纸行:CI，只本地）。

与 event_check/trigger_check（触发事件面）、paths_check
（路径过滤）、branch_check/tag_check（分支/tag 过滤）分工：
本件专管一个 workflow 全部 `on.<event>.types` 声明面——
哪些事件带活动类型过滤、类型名对不对、关键检查会不会
因为少了 opened/synchronize/reopened 而在 PR 更新时不跑、
卡死合并。GitHub 语义：push/schedule/workflow_dispatch
不支持 types；类型名写错永不触发；types 为空等于不跑。
types 对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"event": "pull_request",
               "types": ["opened", "synchronize", "reopened"],
               "critical": bool}],
  "declared_entry_count": int, "declared_type_count": int,
  "declared_critical_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}

PR_TYPES = {"opened", "edited", "closed", "reopened", "synchronize",
            "assigned", "unassigned", "labeled", "unlabeled",
            "ready_for_review", "converted_to_draft", "locked",
            "unlocked", "review_requested", "review_request_removed",
            "auto_merge_enabled", "auto_merge_disabled",
            "enqueued", "dequeued"}
VALID_TYPES = {
    "pull_request": PR_TYPES,
    "pull_request_target": PR_TYPES,
    "pull_request_review": {"submitted", "edited", "dismissed"},
    "pull_request_review_comment": {"created", "edited", "deleted"},
    "issues": {"opened", "edited", "deleted", "transferred",
               "pinned", "unpinned", "closed", "reopened",
               "assigned", "unassigned", "labeled", "unlabeled",
               "locked", "unlocked", "milestoned", "demilestoned"},
    "issue_comment": {"created", "edited", "deleted"},
    "release": {"published", "unpublished", "created", "edited",
                "deleted", "prereleased", "released"},
    "discussion": {"created", "edited", "deleted", "transferred",
                   "pinned", "unpinned", "labeled", "unlabeled",
                   "locked", "unlocked", "category_changed",
                   "answered", "unanswered"},
    "discussion_comment": {"created", "edited", "deleted"},
    "label": {"created", "edited", "deleted"},
    "milestone": {"created", "closed", "opened", "edited", "deleted"},
    "workflow_run": {"completed", "requested", "in_progress"},
    "check_run": {"created", "rerequested", "completed",
                  "requested_action"},
    "check_suite": {"completed", "requested", "rerequested"},
    "registry_package": {"published", "updated"},
    "deployment_status": {"created"},
}
PR_CRITICAL_REQUIRED = ("opened", "synchronize", "reopened")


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
            "entry_count": None, "type_count": None,
            "critical_count": None, "events": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid",
                    errors=["receipt_not_object"], pending=[])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"], pending=[])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid",
                    errors=["price_must_be_null"], pending=[])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=[], pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")
    if not isinstance(receipt.get("workflow"), str) \
            or not receipt["workflow"].strip():
        pending.append("workflow_missing_not_evidence")

    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_missing")
        entries = []
    elif not entries:
        pending.append("entries_empty_not_evidence")

    type_count = 0
    critical_count = 0
    events = {}
    seen_events = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        event = entry.get("event")
        if not isinstance(event, str) or not event.strip():
            errors.append("event_missing")
            continue
        event = event.strip()
        if event in seen_events:
            errors.append("entry_duplicate:" + event)
        seen_events.add(event)
        valid = VALID_TYPES.get(event)
        if valid is None:
            errors.append("types_on_unsupported_event:" + event)

        critical = entry.get("critical")
        if not isinstance(critical, bool):
            errors.append("critical_not_bool:" + event)
            critical = False
        if critical:
            critical_count += 1

        types = entry.get("types")
        if not isinstance(types, list) or not types:
            errors.append("types_missing_or_empty_never_runs:" + event)
            events.setdefault(event, [])
            continue
        seen_types = set()
        clean = []
        for item in types:
            type_count += 1
            if not isinstance(item, str) or not item.strip():
                errors.append("type_empty:" + event)
                continue
            if item != item.strip():
                errors.append("type_whitespace:" + event)
            item = item.strip()
            if item in seen_types:
                errors.append("type_duplicate:" + event + ":" + item)
            seen_types.add(item)
            clean.append(item)
            if "${{" in item or "}}" in item:
                pending.append("expression_type_unaudited:" + event)
                continue
            if valid is not None and item not in valid:
                errors.append("type_unknown_for_event:"
                              + event + ":" + item)
        events.setdefault(event, sorted(set(clean)))

        if critical and event in ("pull_request", "pull_request_target"):
            for required in PR_CRITICAL_REQUIRED:
                if required not in seen_types:
                    pending.append(
                        "critical_pr_check_missing_type_may_not_report:"
                        + event + ":" + required)
        if critical and clean and all(
                t in ("closed", "deleted", "dismissed")
                for t in clean):
            pending.append(
                "critical_check_only_terminal_types_never_gates:"
                + event)

    base.update(entry_count=len(entries), type_count=type_count,
                critical_count=critical_count,
                events={k: events[k] for k in sorted(events)})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_type_count", type_count),
            ("declared_critical_count", critical_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI types 活动类型过滤校验（只本地）")
    ap.add_argument("--fixture", help="types 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="types 回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(path).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
