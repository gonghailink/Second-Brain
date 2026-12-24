#!/usr/bin/env python3
"""CI OIDC id-token 声明校验（图纸行:CI，只本地）。

与 permissions_check（GITHUB_TOKEN 权限面）、secrets_check
（静态密钥面）分工：本件专管云厂商 OIDC 联合身份面——
`id-token: write` 是换云凭证的钥匙：audience 须具体、
subject 须收窄到 ref/environment、fork PR 不许拿云凭证、
pull_request_target 带 write 判 pending 点名、audience 与
云厂商对不上判 pending。OIDC 对版 != 云侧信任策略已收窄
!= CI 全绿 != 已授权 cancel，永不联网。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "deploy.yml",
  "entries": [{"job_id": "deploy", "id_token": "write",
               "audience": "sts.amazonaws.com",
               "subject_scope": "repo_environment",
               "trigger": "push", "fork_pr": false,
               "cloud_provider": "aws",
               "role_scope": "single_role"}],
  "declared_entry_count": int, "declared_write_count": int,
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
                     "oidc_token", "id_token_value", "authorization",
                     "access_key", "session_token"}
ID_TOKEN = {"none", "read", "write"}
SUBJECT_SCOPES = {"repo_ref", "repo_environment", "repo_pull_request",
                  "repo_only", "wildcard", "none"}
TRIGGERS = {"push", "pull_request", "pull_request_target",
            "workflow_dispatch", "release", "schedule", "reusable"}
PROVIDERS = {"aws", "gcp", "azure", "none", "other"}
ROLE_SCOPES = {"single_role", "multi_role", "none"}
KNOWN_AUDIENCE = {"aws": {"sts.amazonaws.com"},
                  "azure": {"api://AzureADTokenExchange"}}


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
            "entry_count": None, "write_count": None,
            "providers": None}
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
        pending.append("no_oidc_entries_recorded")
    seen_jobs = set()
    write_count = 0
    providers = set()
    for i, e in enumerate(entries):
        tag = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag}_not_object")
            continue
        job = e.get("job_id")
        if not isinstance(job, str) or not job.strip():
            errors.append(f"{tag}_job_id_missing")
        elif job in seen_jobs:
            errors.append(f"{tag}_duplicate_job")
        else:
            seen_jobs.add(job)
        idt = e.get("id_token")
        if idt not in ID_TOKEN:
            errors.append(f"{tag}_id_token_invalid")
            continue
        scope = e.get("subject_scope")
        if scope not in SUBJECT_SCOPES:
            errors.append(f"{tag}_subject_scope_invalid")
        trigger = e.get("trigger")
        if trigger not in TRIGGERS:
            errors.append(f"{tag}_trigger_invalid")
        provider = e.get("cloud_provider")
        if provider not in PROVIDERS:
            errors.append(f"{tag}_cloud_provider_invalid")
        else:
            providers.add(provider)
        role = e.get("role_scope")
        if role not in ROLE_SCOPES:
            errors.append(f"{tag}_role_scope_invalid")
        fork = e.get("fork_pr")
        if not isinstance(fork, bool):
            errors.append(f"{tag}_fork_pr_not_bool")
            fork = False
        audience = e.get("audience")
        if idt == "write":
            write_count += 1
            if not isinstance(audience, str) or not audience.strip():
                errors.append(f"{tag}_write_without_audience")
            elif audience.strip() == "*":
                errors.append(f"{tag}_wildcard_audience")
            elif provider in KNOWN_AUDIENCE and \
                    audience.strip() not in KNOWN_AUDIENCE[provider]:
                pending.append(f"{tag}_audience_provider_mismatch")
            if scope == "wildcard":
                errors.append(f"{tag}_wildcard_subject")
            elif scope in ("repo_only", "none"):
                pending.append(f"{tag}_subject_too_broad")
            if fork:
                errors.append(f"{tag}_fork_pr_write")
            if trigger == "pull_request_target":
                pending.append(f"{tag}_prt_write_review")
            if provider == "none":
                pending.append(f"{tag}_write_without_provider")
            if role == "multi_role":
                pending.append(f"{tag}_multi_role_broad")
            if role == "none":
                pending.append(f"{tag}_write_without_role")
        else:
            if isinstance(audience, str) and audience.strip():
                errors.append(f"{tag}_audience_without_write")
            if scope not in ("none", None) and scope in SUBJECT_SCOPES:
                pending.append(f"{tag}_scope_without_write")
    for field, derived in (("declared_entry_count", len(entries)),
                           ("declared_write_count", write_count)):
        value = receipt.get(field)
        if not _int(value):
            errors.append(f"{field}_not_int")
        elif value != derived:
            errors.append(f"{field}_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), write_count=write_count,
                providers=sorted(providers))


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
