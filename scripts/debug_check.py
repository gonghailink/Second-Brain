#!/usr/bin/env python3
"""CI debug 日志开关声明校验（图纸行:CI，只本地）。

与 mask_check（::add-mask:: 脱敏）、command_check（workflow 命令）、
env_check（env 声明）分工：本件专管 ACTIONS_STEP_DEBUG /
ACTIONS_RUNNER_DEBUG 调试日志开关面——debug 只许单次重跑临时开，
不许写死进 workflow、不许设成仓库/组织变量常开（常开等于每跑
都把环境与上下文细节打进日志）、手动输入不许默认开、公开仓
带 secrets 时 runner debug 是泄漏面、须有理由与过期时刻。
debug 声明对版 != 日志真无泄漏 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"run_id": 123, "scope": "rerun",
               "step_debug": true, "runner_debug": false,
               "enabled_by_role": "maintainer",
               "reason_present": true,
               "expires_at": "2026-12-25T00:00:00+08:00",
               "public_repo": false, "secrets_in_scope": true,
               "default_on": false}],
  "declared_entry_count": int, "declared_debug_run_count": int,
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
                     "debug_token", "authorization", "access_key",
                     "session_token", "private_key"}
SCOPES = {"rerun", "repo_variable", "org_variable", "workflow_env",
          "manual_dispatch_input"}
PERSISTENT_SCOPES = {"repo_variable", "org_variable"}
ROLES = {"maintainer", "admin", "write", "read", "bot"}
MAX_EXPIRY = timedelta(days=7)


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
            "entry_count": None, "debug_run_count": None}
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
        pending.append("no_debug_entries")
    seen = set()
    debug_runs = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        run_id = e.get("run_id")
        if not _int(run_id) or run_id <= 0:
            errors.append(p + "_run_id_invalid")
        elif run_id in seen:
            errors.append(p + "_duplicate_run_id")
        seen.add(run_id)
        scope = e.get("scope")
        if scope not in SCOPES:
            errors.append(p + "_scope_invalid")
        flags = {}
        for flag in ("step_debug", "runner_debug", "reason_present",
                     "public_repo", "secrets_in_scope", "default_on"):
            flags[flag] = e.get(flag)
            if not isinstance(flags[flag], bool):
                errors.append(p + "_" + flag + "_not_bool")
        any_debug = flags["step_debug"] is True or \
            flags["runner_debug"] is True
        if any_debug:
            debug_runs += 1
            if scope in PERSISTENT_SCOPES:
                errors.append(p + "_persistent_debug_variable_always_on")
            if scope == "workflow_env":
                errors.append(p + "_debug_hardcoded_in_workflow")
        else:
            pending.append(p + "_no_debug_enabled")
        if flags["default_on"] is True:
            errors.append(p + "_debug_default_on")
        if flags["runner_debug"] is True and \
                flags["public_repo"] is True and \
                flags["secrets_in_scope"] is True:
            errors.append(p + "_runner_debug_public_repo_with_secrets")
        elif flags["runner_debug"] is True and \
                flags["public_repo"] is True:
            pending.append(p + "_runner_debug_public_logs")
        if flags["step_debug"] is True and flags["public_repo"] is True:
            pending.append(p + "_step_debug_public_logs")
        role = e.get("enabled_by_role")
        if role not in ROLES:
            errors.append(p + "_enabled_by_role_invalid")
        elif role in ("read", "bot"):
            errors.append(p + "_debug_enabled_by_unprivileged_role")
        elif role == "write":
            pending.append(p + "_debug_enabled_by_write_role")
        if flags["reason_present"] is False:
            pending.append(p + "_no_debug_reason")
        expires_raw = e.get("expires_at")
        if expires_raw is None:
            pending.append(p + "_no_debug_expiry")
        else:
            expires = _time(expires_raw)
            if expires is None:
                errors.append(p + "_expires_at_invalid")
            elif checked is not None and expires <= checked:
                errors.append(p + "_debug_expired_but_still_registered")
            elif checked is not None and expires - checked > MAX_EXPIRY:
                pending.append(p + "_debug_expiry_too_far")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_debug_run_count")) or \
            receipt.get("declared_debug_run_count") != debug_runs:
        errors.append("declared_debug_run_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), debug_run_count=debug_runs)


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
