#!/usr/bin/env python3
"""CI defaults 默认值声明校验（图纸行:CI，只本地）。

与 shell_check（step shell 取值）、working_directory_check
（step 工作目录）分工：本件专管 workflow 级与 job 级
`defaults.run` 声明面——默认值设在哪一层、键写得对不对、
job 层是不是在无意义复述 workflow 层。GitHub 语义：
`defaults.run` 只许 `shell` 与 `working-directory` 两键，
其它键（如 env/timeout-minutes 塞进 defaults）会被拒或
静默无效；job 级覆盖 workflow 级，同值复述是冗余噪音；
自定义 shell 命令须含 `{0}` 占位，未审计判 pending。
defaults 对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"scope": "workflow"|"job", "job_id": str|null,
               "keys": ["shell"|"working-directory"],
               "shell": str|null, "working_directory": str|null}],
  "declared_entry_count": int, "declared_job_count": int,
  "declared_shell_count": int,
  "declared_working_directory_count": int,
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
ALLOWED_KEYS = {"shell", "working-directory"}
KNOWN_SHELLS = {"bash", "sh", "pwsh", "powershell", "cmd", "python"}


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
            "entry_count": None, "job_count": None,
            "shell_count": None, "working_directory_count": None}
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

    job_count = shell_count = wd_count = 0
    seen = set()
    workflow_defaults = None
    job_defaults = []
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        scope = entry.get("scope")
        if scope not in ("workflow", "job"):
            errors.append("scope_invalid:" + str(scope))
            continue
        job_id = entry.get("job_id")
        if scope == "job":
            job_count += 1
            if not isinstance(job_id, str) or not job_id.strip():
                errors.append("job_id_missing")
                continue
            job_id = job_id.strip()
        else:
            job_id = None
            if entry.get("job_id") is not None:
                errors.append("workflow_scope_with_job_id")
        key = (scope, job_id)
        if key in seen:
            errors.append("entry_duplicate:" + scope + ":"
                          + str(job_id))
        seen.add(key)
        label = job_id or "workflow"

        keys = entry.get("keys")
        if not isinstance(keys, list) or not keys:
            errors.append("keys_missing_or_empty:" + label)
            keys = []
        if len(keys) != len(set(map(str, keys))):
            errors.append("keys_duplicate:" + label)
        for k in keys:
            if k not in ALLOWED_KEYS:
                errors.append("defaults_key_not_allowed:" + label
                              + ":" + str(k))

        shell = entry.get("shell")
        wd = entry.get("working_directory")
        if ("shell" in keys) != (shell is not None):
            errors.append("shell_key_value_mismatch:" + label)
        if ("working-directory" in keys) != (wd is not None):
            errors.append("working_directory_key_value_mismatch:"
                          + label)
        if shell is None and wd is None:
            pending.append("defaults_empty_redundant:" + label)
        if shell is not None:
            shell_count += 1
            if not isinstance(shell, str) or not shell.strip():
                errors.append("shell_empty:" + label)
            elif shell.strip() in KNOWN_SHELLS:
                pass
            elif "{0}" in shell:
                pending.append("custom_shell_unaudited:" + label)
            else:
                errors.append("shell_unknown_without_placeholder:"
                              + label)
        if wd is not None:
            wd_count += 1
            if not isinstance(wd, str) or not wd.strip():
                errors.append("working_directory_empty:" + label)
            else:
                wd = wd.strip()
                if "${{" in wd or "}}" in wd:
                    pending.append(
                        "expression_working_directory_unaudited:"
                        + label)
                if wd.startswith("/") or ":\\" in wd:
                    pending.append(
                        "absolute_working_directory_not_portable:"
                        + label)
                if ".." in wd.split("/"):
                    errors.append("working_directory_escapes_root:"
                                  + label)
                if "\\" in wd:
                    errors.append("working_directory_backslash:"
                                  + label)
        pair = (shell.strip() if isinstance(shell, str) else shell,
                wd.strip() if isinstance(wd, str) else wd)
        if scope == "workflow":
            workflow_defaults = pair
        else:
            job_defaults.append((label, pair))

    if workflow_defaults is not None:
        for label, pair in job_defaults:
            if pair == workflow_defaults:
                pending.append("job_defaults_redundant_same_as_"
                               "workflow:" + label)

    base.update(entry_count=len(entries), job_count=job_count,
                shell_count=shell_count,
                working_directory_count=wd_count)
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_job_count", job_count),
            ("declared_shell_count", shell_count),
            ("declared_working_directory_count", wd_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI defaults 默认值校验（只本地）")
    ap.add_argument("--fixture", help="defaults 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="defaults 回执 JSON 路径")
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
