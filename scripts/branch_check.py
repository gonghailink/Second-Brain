#!/usr/bin/env python3
"""CI 分支覆盖回执校验（图纸行:CI，只本地）。

与 ref_check（refs 清单命名/计数）、main_check（最新 main 一轮）、
head_check（单分支 head 与最新 run 对版）分工：本件专管分支
清单整体——每条活跃分支的 head 都有对应 CI、受保护分支带必需
检查、已合并未删/长期不动的陈旧分支明标 pending 不冒充干净、
默认分支在册且受保护。分支覆盖对版 != CI 全绿 != 已授权
cancel != 已授权删分支，永不联网、永不 cancel、永不删分支。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "default_branch": "main",
  "stale_days": 90,                    // 可选，陈旧阈值
  "branches": [{"name": "main", "head_sha": "40hex小写",
    "protected": true, "required_checks": ["test"],
    "last_commit_at": ISO带时区, "merged_into_default": false,
    "ahead": 0, "behind": 0,
    "ci": {"head_sha": "40hex", "status": "completed",
           "conclusion": "success", "updated_at": ISO带时区}}],
  "declared_branch_count": int, "declared_protected_count": int,
  "synthetic": false, "price": null}
ci 可为 null（明示无 CI，判 pending 点名，不冒充已覆盖）。
退出 0 全覆盖且无陈旧 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

SHA_RE = re.compile(r"^[0-9a-f]{40}$")
ZERO = "0" * 40
BAD_NAME_CHARS = set(" ~^:?*[\\")
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", None}
STATUSES = {"queued", "in_progress", "completed", "waiting",
            "requested", "pending"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _sha_ok(value):
    return isinstance(value, str) and bool(SHA_RE.match(value)) \
        and value != ZERO


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _name_ok(name):
    return (isinstance(name, str) and bool(name)
            and not name.startswith(("/", ".", "-"))
            and not name.endswith(("/", ".", ".lock"))
            and ".." not in name and "//" not in name
            and "@{" not in name and name != "@"
            and not (BAD_NAME_CHARS & set(name))
            and all(ord(c) >= 32 and ord(c) != 127 for c in name))


def check(data):
    errors, pending = [], []
    if not isinstance(data, dict):
        return ["not_an_object"], []
    if _has_credential(data):
        return ["credential_field_present"], []
    if data.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    if data.get("price") is not None:
        errors.append("price_must_be_null")
    for claim in ("ci_green", "cancel_authorized",
                  "delete_authorized", "scaling_authorized"):
        if data.get(claim) is True:
            errors.append(f"unbacked_claim:{claim}")
    checked = _time(data.get("checked_at"))
    if checked is None:
        errors.append("bad_checked_at")
    stale_days = data.get("stale_days", 90)
    if not isinstance(stale_days, int) or isinstance(stale_days, bool) \
            or not 1 <= stale_days <= 3650:
        errors.append("bad_stale_days")
        stale_days = 90
    default = data.get("default_branch")
    if not _name_ok(default):
        errors.append("bad_default_branch")
    branches = data.get("branches")
    if not isinstance(branches, list) or not branches:
        errors.append("no_branches")
        branches = branches if isinstance(branches, list) else []
    seen, lowered = set(), set()
    protected_count = 0
    for b in branches:
        if not isinstance(b, dict):
            errors.append("branch_not_object")
            continue
        name = b.get("name")
        if not _name_ok(name):
            errors.append(f"bad_branch_name:{name!r}")
            continue
        if name in seen:
            errors.append(f"duplicate_branch:{name}")
        if name.lower() in lowered and name not in seen:
            errors.append(f"case_collision:{name}")
        seen.add(name)
        lowered.add(name.lower())
        if not _sha_ok(b.get("head_sha")):
            errors.append(f"bad_head_sha:{name}")
        protected = b.get("protected")
        if not isinstance(protected, bool):
            errors.append(f"bad_protected:{name}")
            protected = False
        if protected:
            protected_count += 1
            checks = b.get("required_checks")
            if not isinstance(checks, list) or not checks \
                    or not all(isinstance(c, str) and c for c in checks):
                errors.append(f"protected_without_checks:{name}")
            elif len(set(checks)) != len(checks):
                errors.append(f"duplicate_required_check:{name}")
        last = _time(b.get("last_commit_at"))
        if last is None:
            errors.append(f"bad_last_commit_at:{name}")
        elif checked is not None:
            if last > checked:
                errors.append(f"future_commit:{name}")
            elif name != default and \
                    checked - last > timedelta(days=stale_days):
                pending.append(f"stale_branch:{name}")
        ahead, behind = b.get("ahead"), b.get("behind")
        for label, val in (("ahead", ahead), ("behind", behind)):
            if not isinstance(val, int) or isinstance(val, bool) or val < 0:
                errors.append(f"bad_{label}:{name}")
        merged = b.get("merged_into_default")
        if not isinstance(merged, bool):
            errors.append(f"bad_merged_flag:{name}")
        elif merged and name != default:
            if isinstance(ahead, int) and ahead > 0:
                errors.append(f"merged_but_ahead:{name}")
            pending.append(f"merged_not_deleted:{name}")
        ci = b.get("ci", "missing")
        if ci == "missing":
            errors.append(f"ci_field_missing:{name}")
        elif ci is None:
            pending.append(f"missing_ci:{name}")
        elif not isinstance(ci, dict):
            errors.append(f"bad_ci:{name}")
        else:
            if not _sha_ok(ci.get("head_sha")):
                errors.append(f"bad_ci_head_sha:{name}")
            elif ci["head_sha"] != b.get("head_sha"):
                pending.append(f"stale_ci_head_moved:{name}")
            if ci.get("status") not in STATUSES:
                errors.append(f"bad_ci_status:{name}")
            if ci.get("conclusion") not in CONCLUSIONS:
                errors.append(f"bad_ci_conclusion:{name}")
            if ci.get("status") == "completed" \
                    and ci.get("conclusion") is None:
                errors.append(f"completed_without_conclusion:{name}")
            if ci.get("status") != "completed" \
                    and ci.get("conclusion") is not None:
                errors.append(f"unfinished_with_conclusion:{name}")
            updated = _time(ci.get("updated_at"))
            if updated is None:
                errors.append(f"bad_ci_updated_at:{name}")
            elif checked is not None and updated > checked:
                errors.append(f"future_ci:{name}")
            if ci.get("conclusion") in ("failure", "timed_out"):
                pending.append(f"red_branch:{name}")
            elif ci.get("conclusion") == "cancelled":
                pending.append(f"cancelled_ci:{name}")
    if isinstance(default, str) and branches and default not in seen:
        errors.append("default_branch_missing")
    for b in branches:
        if isinstance(b, dict) and b.get("name") == default \
                and b.get("protected") is not True:
            errors.append("default_branch_unprotected")
    for field, derived in (
            ("declared_branch_count", len(branches)),
            ("declared_protected_count", protected_count)):
        if field in data and data[field] != derived:
            errors.append(f"declared_drift:{field}")
    return errors, pending


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="分支回执 JSON")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "delete_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        data = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"error": "unreadable",
                          "detail": type(exc).__name__}))
        return 2
    errors, pending = check(data)
    ok = not errors and not pending
    print(json.dumps({"ok": ok, "errors": errors, "pending": pending,
                      "ci_green": False, "cancel_authorized": False,
                      "delete_authorized": False, "price": None},
                     ensure_ascii=False))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
