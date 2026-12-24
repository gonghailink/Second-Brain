#!/usr/bin/env python3
"""CI paths 路径过滤声明校验（图纸行:CI，只本地）。

与 branch_check（分支过滤）、tag_check（tag 过滤）、
event_check/trigger_check（触发事件面）分工：本件专管一个
workflow 全部 `on.<event>.paths` / `paths-ignore` 声明面——
哪些事件带路径过滤、模式写得对不对、会不会把自己过滤没。
GitHub 语义：同一事件 paths 与 paths-ignore 不能并用；
paths 只有否定模式等于什么都不匹配；paths-ignore 写 `**`
等于永不触发；关键（必过）检查带路径过滤时，不匹配的 PR
永远等不到这个检查汇报，会卡死合并——判 pending 点名，
不冒充安全。paths 对版 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"event": "push"|"pull_request"|"pull_request_target",
               "kind": "paths"|"paths-ignore",
               "patterns": [str], "critical": bool}],
  "declared_entry_count": int, "declared_pattern_count": int,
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
PATH_EVENTS = {"push", "pull_request", "pull_request_target"}
KINDS = {"paths", "paths-ignore"}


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
            "entry_count": None, "pattern_count": None,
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

    pattern_count = 0
    critical_count = 0
    events = {}
    seen = set()
    kinds_by_event = {}
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        event = entry.get("event")
        kind = entry.get("kind")
        if not isinstance(event, str) or not event.strip():
            errors.append("event_missing")
            continue
        event = event.strip()
        if event not in PATH_EVENTS:
            errors.append("paths_on_unsupported_event:" + event)
        if kind not in KINDS:
            errors.append("kind_invalid:" + event)
            continue
        key = (event, kind)
        if key in seen:
            errors.append("entry_duplicate:" + event + ":" + kind)
        seen.add(key)
        kinds_by_event.setdefault(event, set()).add(kind)
        events.setdefault(event, []).append(kind)

        critical = entry.get("critical")
        if not isinstance(critical, bool):
            errors.append("critical_not_bool:" + event)
            critical = False
        if critical:
            critical_count += 1
            pending.append(
                "critical_check_with_paths_filter_may_never_report:"
                + event)

        patterns = entry.get("patterns")
        if not isinstance(patterns, list) or not patterns:
            errors.append("patterns_missing_or_empty:" + event)
            continue
        seen_patterns = set()
        positives = 0
        for pattern in patterns:
            pattern_count += 1
            if not isinstance(pattern, str) or not pattern.strip():
                errors.append("pattern_empty:" + event)
                continue
            if pattern != pattern.strip():
                errors.append("pattern_whitespace:" + event)
            pattern = pattern.strip()
            if pattern in seen_patterns:
                errors.append("pattern_duplicate:" + event + ":" + pattern)
            seen_patterns.add(pattern)
            body = pattern[1:] if pattern.startswith("!") else pattern
            if not pattern.startswith("!"):
                positives += 1
            if "${{" in pattern or "}}" in pattern:
                pending.append("expression_pattern_unaudited:" + event)
                continue
            if not body:
                errors.append("pattern_negation_only:" + event)
            if body.startswith("/"):
                errors.append("pattern_absolute:" + event + ":" + pattern)
            if "\\" in body:
                errors.append("pattern_backslash:" + event + ":" + pattern)
            if ".." in body.split("/"):
                errors.append("pattern_escapes_root:" + event + ":"
                              + pattern)
            if body == "**":
                if kind == "paths-ignore" \
                        and not pattern.startswith("!"):
                    errors.append("paths_ignore_matches_all_never_runs:"
                                  + event)
                elif kind == "paths" and not pattern.startswith("!"):
                    pending.append("paths_matches_all_filter_redundant:"
                                   + event)
        if positives == 0:
            errors.append("patterns_only_negations_match_nothing:" + event)

    for event, kinds in kinds_by_event.items():
        if kinds == KINDS:
            errors.append("paths_and_paths_ignore_same_event:" + event)

    base.update(entry_count=len(entries), pattern_count=pattern_count,
                critical_count=critical_count,
                events={k: sorted(v) for k, v in sorted(events.items())})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_pattern_count", pattern_count),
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
        description="CI paths 路径过滤校验（只本地）")
    ap.add_argument("--fixture", help="paths 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="paths 回执 JSON 路径")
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
