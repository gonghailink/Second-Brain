#!/usr/bin/env python3
"""CI fork PR 特权上下文执行校验（图纸行:CI，只本地）。

与 permissions_check（令牌权限面）、secrets_check（静态密钥面）、
checkout_check（检出面）分工：本件专管 fork PR 触发面——
pull_request_target/workflow_run/issue_comment 是特权上下文
（有 secrets、写令牌），在其中检出并执行 fork 的代码即
pwn request，等于把仓库钥匙递给陌生人。
fork 审计对版 != 仓库真安全 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "build", "trigger": "pull_request",
               "head_repo_kind": "fork", "checkout_ref_kind": "head",
               "runs_pr_code": true, "secrets_available": false,
               "write_token": false, "approval_gate": false,
               "author_association_checked": false}],
  "declared_entry_count": int, "declared_privileged_count": int,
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
                     "fork_token", "pr_token", "authorization",
                     "access_key", "session_token", "private_key"}
TRIGGERS = {"pull_request", "pull_request_target", "workflow_run",
            "issue_comment", "push", "workflow_dispatch"}
PRIVILEGED = {"pull_request_target", "workflow_run", "issue_comment"}
HEAD_KINDS = {"fork", "same", "unknown"}
CHECKOUT_KINDS = {"base", "head", "head_sha", "none", "unknown"}
BOOL_FLAGS = ("runs_pr_code", "secrets_available", "write_token",
              "approval_gate", "author_association_checked")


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
            "entry_count": None, "privileged_count": None}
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
        pending.append("no_fork_entries")
    seen = set()
    privileged = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        job = e.get("job_id")
        if not isinstance(job, str) or not job.strip():
            errors.append(p + "_job_id_invalid")
        trigger = e.get("trigger")
        if trigger not in TRIGGERS:
            errors.append(p + "_trigger_invalid")
        elif trigger in PRIVILEGED:
            privileged += 1
        head_kind = e.get("head_repo_kind")
        if head_kind not in HEAD_KINDS:
            errors.append(p + "_head_repo_kind_invalid")
        checkout = e.get("checkout_ref_kind")
        if checkout not in CHECKOUT_KINDS:
            errors.append(p + "_checkout_ref_kind_invalid")
        elif checkout == "unknown":
            pending.append(p + "_checkout_ref_unknown_unaudited")
        for flag in BOOL_FLAGS:
            if not isinstance(e.get(flag), bool):
                errors.append(p + "_" + flag + "_not_bool")
        runs = e.get("runs_pr_code") is True
        secrets = e.get("secrets_available") is True
        write = e.get("write_token") is True
        gate = e.get("approval_gate") is True
        assoc = e.get("author_association_checked") is True
        # pwn request: privileged context checking out + running fork code
        if trigger == "pull_request_target" and runs and \
                checkout in ("head", "head_sha"):
            errors.append(p + "_pwn_request_target_runs_fork_code")
        if trigger in PRIVILEGED and runs and (secrets or write) and \
                head_kind == "fork":
            errors.append(p + "_privileged_context_runs_fork_code_with_keys")
        if trigger == "workflow_run" and runs and not (secrets or write):
            pending.append(p + "_workflow_run_executes_pr_artifact_unaudited")
        if trigger == "issue_comment" and not assoc:
            pending.append(p + "_chatops_without_author_association_check")
        if trigger in PRIVILEGED and runs and head_kind == "unknown":
            pending.append(p + "_privileged_runs_code_head_origin_unknown")
        if trigger in PRIVILEGED and runs and not gate and \
                head_kind == "fork" and not (secrets or write):
            pending.append(p + "_privileged_fork_code_without_approval_gate")
        # fork pull_request never receives secrets / write token;
        # claiming otherwise means the audit itself is wrong
        if trigger == "pull_request" and head_kind == "fork" and secrets:
            errors.append(p + "_fork_pr_secrets_claimed_impossible")
        if trigger == "pull_request" and head_kind == "fork" and write:
            errors.append(p + "_fork_pr_write_token_claimed_impossible")
        key = (job, trigger)
        if key in seen:
            errors.append(p + "_duplicate_fork_entry")
        seen.add(key)
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_privileged_count")) or \
            receipt.get("declared_privileged_count") != privileged:
        errors.append("declared_privileged_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), privileged_count=privileged)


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
