#!/usr/bin/env python3
"""CI CODEOWNERS 审查路由声明校验（图纸行:CI，只本地）。

与 ruleset_check（规则集面）、branch_check（分支面）、
permissions_check（权限面）分工：本件专管 CODEOWNERS 面——
文件放错位置平台根本不读、否定/字符范围语法平台不支持会静默
失效、没开 require-code-owner-review 时 CODEOWNERS 只是摆设
不成闸、workflow 目录无主则改 CI 的人无人必审。
codeowners 声明对版 != 审查真路由 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "location": ".github/CODEOWNERS",
  "require_code_owner_reviews": true, "branch_protected": true,
  "entries": [{"pattern": "*", "owners": ["@org/team"]},
              {"pattern": ".github/workflows/",
               "owners": ["@alice"]}],
  "declared_entry_count": int, "declared_owner_count": int,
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
                     "codeowners_token", "authorization",
                     "access_key", "session_token", "private_key"}
# GitHub only reads CODEOWNERS from these three locations.
LOCATIONS = {".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS"}
OWNER_RE = re.compile(
    r"^@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?"
    r"(?:/[A-Za-z0-9](?:[A-Za-z0-9_-]*[A-Za-z0-9])?)?$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
WORKFLOW_PATTERNS = {"*", "**", ".github/", ".github/workflows/",
                     ".github/workflows/*", "/.github/workflows/"}
CATCHALL_PATTERNS = {"*", "**", "/*"}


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
            "entry_count": None, "owner_count": None}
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
    if receipt.get("location") not in LOCATIONS:
        errors.append("location_not_read_by_platform")
    for key in ("require_code_owner_reviews", "branch_protected"):
        if not isinstance(receipt.get(key), bool):
            errors.append(key + "_not_bool")
    # a CODEOWNERS file without the review gate is decoration, not a gate
    if receipt.get("require_code_owner_reviews") is False:
        pending.append("codeowners_not_enforced_no_required_review")
    if receipt.get("branch_protected") is False:
        pending.append("branch_not_protected_codeowners_unenforced")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_codeowners_entries")
    seen_patterns = set()
    owners_all = set()
    patterns = []
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        pattern = e.get("pattern")
        if not isinstance(pattern, str) or not pattern.strip() \
                or any(c.isspace() for c in pattern):
            errors.append(p + "_pattern_invalid")
            pattern = None
        else:
            patterns.append(pattern)
            # CODEOWNERS does not support negation or character ranges;
            # such lines are silently ignored by the platform
            if pattern.startswith("!"):
                errors.append(p + "_negation_pattern_unsupported")
            if "[" in pattern or "]" in pattern:
                errors.append(p + "_character_range_unsupported")
            if pattern in seen_patterns:
                pending.append(p + "_duplicate_pattern_shadowed")
            seen_patterns.add(pattern)
        owners = e.get("owners")
        if not isinstance(owners, list):
            errors.append(p + "_owners_not_list")
            continue
        if not owners:
            pending.append(p + "_pattern_unowned")
        if len(owners) != len(set(map(str, owners))):
            errors.append(p + "_duplicate_owner")
        for owner in owners:
            if not isinstance(owner, str) or not (
                    OWNER_RE.match(owner) or EMAIL_RE.match(owner)):
                errors.append(p + "_owner_format_invalid")
                continue
            owners_all.add(owner)
            if owner.endswith("[bot]"):
                pending.append(p + "_bot_owner_cannot_approve")
    if entries and not (set(patterns) & CATCHALL_PATTERNS):
        pending.append("no_catchall_owner_some_files_unowned")
    if entries and not (set(patterns) & WORKFLOW_PATTERNS):
        pending.append("workflows_dir_unowned_ci_changes_unreviewed")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_owner_count")) or \
            receipt.get("declared_owner_count") != len(owners_all):
        errors.append("declared_owner_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), owner_count=len(owners_all))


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
