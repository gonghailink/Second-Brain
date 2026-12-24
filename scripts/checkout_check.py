#!/usr/bin/env python3
"""CI checkout 声明校验（图纸行:CI，只本地）。

与 pin_check（版本钉版面）、permissions_check（GITHUB_TOKEN
权限面）、attestation_check（构建证明面）分工：本件专管
actions/checkout 声明面——pull_request_target 不许检出 PR
head（pwn request）、persist-credentials 留令牌在 .git/config
与制品上传同现判错、fetch-depth/submodules/clean/path 声明
对版。checkout 声明对版 != 检出内容可信 != CI 全绿
!= 已授权 cancel，永不联网。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job_id": "test", "trigger": "pull_request",
               "fork_pr": false, "ref_kind": "default",
               "persist_credentials": false, "fetch_depth": 1,
               "submodules": "none", "lfs": false, "clean": true,
               "path": ".", "token_kind": "default",
               "uploads_artifact": false}],
  "declared_entry_count": int, "declared_persist_count": int,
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
                     "checkout_token", "pat_value", "authorization",
                     "access_key", "session_token", "private_key"}
TRIGGERS = {"push", "pull_request", "pull_request_target",
            "workflow_dispatch", "release", "schedule", "reusable"}
REF_KINDS = {"default", "head_sha", "head_ref", "base_ref",
             "branch", "tag", "expression"}
UNTRUSTED_REFS = {"head_sha", "head_ref", "expression"}
SUBMODULES = {"none", "true", "recursive"}
TOKEN_KINDS = {"default", "custom_pat", "app_token", "none"}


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
            "entry_count": None, "persist_count": None}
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
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        errors.append("entries_not_list")
        entries = []
    if not entries:
        pending.append("no_checkout_entries_recorded")
    seen_paths = set()
    persist_count = 0
    for i, e in enumerate(entries):
        tag = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag}_not_object")
            continue
        job = e.get("job_id")
        if not isinstance(job, str) or not job.strip():
            errors.append(f"{tag}_job_id_missing")
            job = ""
        trigger = e.get("trigger")
        if trigger not in TRIGGERS:
            errors.append(f"{tag}_trigger_invalid")
        fork = e.get("fork_pr")
        if not isinstance(fork, bool):
            errors.append(f"{tag}_fork_pr_not_bool")
            fork = False
        ref_kind = e.get("ref_kind")
        if ref_kind not in REF_KINDS:
            errors.append(f"{tag}_ref_kind_invalid")
        if trigger == "pull_request_target" \
                and ref_kind in UNTRUSTED_REFS:
            errors.append(f"{tag}_prt_untrusted_head_checkout")
        if ref_kind == "expression" \
                and trigger != "pull_request_target":
            pending.append(f"{tag}_ref_expression_unaudited")
        persist = e.get("persist_credentials")
        if not isinstance(persist, bool):
            errors.append(f"{tag}_persist_credentials_not_bool")
            persist = False
        if persist:
            persist_count += 1
            pending.append(f"{tag}_persist_credentials_token_left")
        uploads = e.get("uploads_artifact")
        if not isinstance(uploads, bool):
            errors.append(f"{tag}_uploads_artifact_not_bool")
            uploads = False
        if persist and uploads:
            errors.append(f"{tag}_persist_credentials_artifact_leak")
        depth = e.get("fetch_depth")
        if not _int(depth) or depth < 0:
            errors.append(f"{tag}_fetch_depth_invalid")
        elif depth == 0:
            pending.append(f"{tag}_fetch_depth_full_history")
        submodules = e.get("submodules")
        if submodules not in SUBMODULES:
            errors.append(f"{tag}_submodules_invalid")
        elif submodules == "recursive":
            pending.append(f"{tag}_submodules_recursive_surface")
        for field in ("lfs", "clean"):
            if not isinstance(e.get(field), bool):
                errors.append(f"{tag}_{field}_not_bool")
        if e.get("clean") is False:
            pending.append(f"{tag}_clean_false_dirty_carryover")
        path = e.get("path")
        if not isinstance(path, str) or not path.strip():
            errors.append(f"{tag}_path_missing")
        elif path.startswith(("/", "~")) or ".." in path.split("/"):
            errors.append(f"{tag}_path_escapes_workspace")
        else:
            key = (job, path)
            if key in seen_paths:
                errors.append(f"{tag}_duplicate_checkout_path")
            else:
                seen_paths.add(key)
        token_kind = e.get("token_kind")
        if token_kind not in TOKEN_KINDS:
            errors.append(f"{tag}_token_kind_invalid")
        if token_kind == "custom_pat" and fork:
            errors.append(f"{tag}_custom_pat_fork_pr")
        elif token_kind == "custom_pat":
            pending.append(f"{tag}_custom_pat_broad")
        if token_kind == "none" and persist:
            errors.append(f"{tag}_persist_without_token")
    for field, derived in (("declared_entry_count", len(entries)),
                           ("declared_persist_count", persist_count)):
        value = receipt.get(field)
        if not _int(value):
            errors.append(f"{field}_not_int")
        elif value != derived:
            errors.append(f"{field}_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), persist_count=persist_count)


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
