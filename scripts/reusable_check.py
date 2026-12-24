#!/usr/bin/env python3
"""CI reusable workflow 调用声明校验（图纸行:CI，只本地）。

与 inputs_check（workflow_call 入参）、secrets_check（secrets 引用）、
permissions_check（令牌权限）分工：本件专管 caller job 的
`jobs.<id>.uses` 可复用工作流调用面——调的是不是真 workflow 文件、
远程引用钉没钉版、secrets 是不是整包 inherit 往外送。
GitHub 语义：本地调用写 ./.github/workflows/x.yml 不带 ref；
远程写 owner/repo/.github/workflows/x.yml@ref，ref 只认完整
40 位 commit SHA 才算钉版，tag/分支可被移动判 pending；
`secrets: inherit` 把 caller 全部 secrets 传给被调方，传给
第三方 owner 判错、同 owner 判 pending 点名。reusable 对版
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显（secret 只登记键名）。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "repo_owner": "gonghailink",
  "entries": [{"job": str, "uses": str,
               "secrets_mode": "none"|"explicit"|"inherit",
               "secret_names": [str], "with_keys": [str],
               "permissions_declared": bool}],
  "declared_entry_count": int, "declared_remote_count": int,
  "declared_local_count": int, "declared_inherit_count": int,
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
                     "credential", "token", "authorization",
                     "secret_value"}
SECRETS_MODES = {"none", "explicit", "inherit"}
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
NAME_RE = re.compile(r"^[A-Z][A-Z0-9_]*$")
KEY_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
REMOTE_RE = re.compile(
    r"^([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)/"
    r"(\.github/workflows/[^@/]+\.ya?ml)(?:@(.+))?$")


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
            "entry_count": None, "remote_count": None,
            "local_count": None, "inherit_count": None, "jobs": None}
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
    repo_owner = receipt.get("repo_owner")
    if not isinstance(repo_owner, str) or not repo_owner.strip():
        pending.append("repo_owner_missing_inherit_unaudited")
        repo_owner = None
    else:
        repo_owner = repo_owner.strip()

    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_missing")
        entries = []
    elif not entries:
        pending.append("entries_empty_not_evidence")

    remote_count = local_count = inherit_count = 0
    jobs = []
    seen_jobs = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        job = entry.get("job")
        if not isinstance(job, str) or not job.strip():
            errors.append("job_missing")
            continue
        job = job.strip()
        if job in seen_jobs:
            errors.append("job_duplicate:" + job)
        seen_jobs.add(job)
        jobs.append(job)

        uses = entry.get("uses")
        remote_owner = None
        if not isinstance(uses, str) or not uses.strip():
            errors.append("uses_missing:" + job)
            uses = ""
        else:
            uses = uses.strip()
            if "${{" in uses or "}}" in uses:
                pending.append("expression_uses_unaudited:" + job)
            elif uses.startswith("./"):
                local_count += 1
                if not re.match(r"^\./\.github/workflows/[^@/]+\.ya?ml$",
                                uses):
                    errors.append("local_uses_not_workflow_file:"
                                  + job + ":" + uses)
                if "@" in uses:
                    errors.append("local_uses_with_ref:" + job)
            else:
                match = REMOTE_RE.match(uses)
                if not match:
                    errors.append("uses_not_reusable_workflow:"
                                  + job + ":" + uses)
                else:
                    remote_count += 1
                    remote_owner = match.group(1)
                    ref = match.group(4)
                    if not ref:
                        errors.append("remote_uses_missing_ref:" + job)
                    elif not SHA_RE.match(ref):
                        pending.append(
                            "remote_ref_not_sha_pinned:" + job + ":" + ref)

        mode = entry.get("secrets_mode")
        if mode not in SECRETS_MODES:
            errors.append("secrets_mode_invalid:" + job)
            mode = None
        names = entry.get("secret_names", [])
        if not isinstance(names, list):
            errors.append("secret_names_not_list:" + job)
            names = []
        seen_names = set()
        for name in names:
            if not isinstance(name, str) or not NAME_RE.match(name):
                errors.append("secret_name_invalid:" + job + ":"
                              + str(name))
                continue
            if name in seen_names:
                errors.append("secret_name_duplicate:" + job + ":" + name)
            seen_names.add(name)
        if mode == "inherit":
            inherit_count += 1
            if names:
                errors.append("inherit_with_secret_names:" + job)
            if remote_owner and repo_owner \
                    and remote_owner != repo_owner:
                errors.append("secrets_inherit_to_third_party:" + job
                              + ":" + remote_owner)
            else:
                pending.append("secrets_inherit_passes_all:" + job)
        elif mode == "explicit" and not names:
            errors.append("explicit_secrets_empty:" + job)
        elif mode == "none" and names:
            errors.append("secrets_none_with_names:" + job)

        with_keys = entry.get("with_keys", [])
        if not isinstance(with_keys, list):
            errors.append("with_keys_not_list:" + job)
            with_keys = []
        seen_keys = set()
        for key in with_keys:
            if not isinstance(key, str) or not KEY_RE.match(key):
                errors.append("with_key_invalid:" + job + ":" + str(key))
                continue
            if key in seen_keys:
                errors.append("with_key_duplicate:" + job + ":" + key)
            seen_keys.add(key)

        declared = entry.get("permissions_declared")
        if not isinstance(declared, bool):
            errors.append("permissions_declared_not_bool:" + job)
        elif remote_owner and repo_owner \
                and remote_owner != repo_owner and not declared:
            pending.append(
                "third_party_call_without_permissions_cap:" + job)

    base.update(entry_count=len(entries), remote_count=remote_count,
                local_count=local_count, inherit_count=inherit_count,
                jobs=sorted(jobs))
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_remote_count", remote_count),
            ("declared_local_count", local_count),
            ("declared_inherit_count", inherit_count)):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI reusable workflow 调用校验（只本地）")
    ap.add_argument("--fixture", help="reusable 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="reusable 回执 JSON 路径")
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
