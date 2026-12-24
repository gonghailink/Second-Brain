#!/usr/bin/env python3
"""CI deployment 记录状态声明校验（图纸行:CI，只本地）。

与 environment_check（job 绑哪个环境/保护门）、release_check
（发布回执）分工：本件专管 deployment 记录状态面——部署落到
哪个环境、状态机走没走完、同环境是不是多条 success 同时活着、
success 有没有干净的环境 URL、failure 有没有日志可查。
deployment 声明对版 != 真部署成功 != 已上线
!= CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "deploy.yml",
  "entries": [{"deployment_id": 101, "environment": "production",
               "sha": "<40hex>", "ref": "main", "task": "deploy",
               "production": true, "transient_environment": false,
               "state": "success",
               "environment_url": "https://example.com",
               "log_url": "https://ci.example.com/runs/1",
               "description_present": true,
               "created_at": ISO带时区, "updated_at": ISO带时区}],
  "declared_entry_count": int, "declared_success_count": int,
  "declared_production_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "secret_value", "credential", "token", "jwt",
                     "deployment_token", "authorization",
                     "access_key", "session_token", "private_key"}
STATES = {"pending", "queued", "in_progress", "success",
          "failure", "error", "inactive"}
OPEN_STATES = {"pending", "queued", "in_progress"}
TASKS = {"deploy", "deploy:migrations"}
NON_PRODUCTION_ENVS = {"preview", "dev", "development",
                       "staging", "test", "qa"}
SHA_RE = re.compile(r"^[0-9a-f]{40}$")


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


def _clean_https(value):
    if not isinstance(value, str) or not value.strip():
        return False
    parsed = urlparse(value.strip())
    return (parsed.scheme == "https" and bool(parsed.netloc)
            and parsed.username is None and parsed.password is None)


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "success_count": None,
            "production_count": None}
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
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_deployment_entries")
    seen_ids = set()
    success_count = 0
    production_count = 0
    live_success_by_env = {}
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        dep_id = e.get("deployment_id")
        if not _int(dep_id) or dep_id < 1:
            errors.append(p + "_deployment_id_invalid")
        elif dep_id in seen_ids:
            errors.append(p + "_duplicate_deployment_id")
        else:
            seen_ids.add(dep_id)
        env = e.get("environment")
        if not isinstance(env, str) or not env.strip():
            errors.append(p + "_environment_invalid")
            env = None
        sha = e.get("sha")
        if not isinstance(sha, str) or not SHA_RE.match(sha):
            errors.append(p + "_sha_invalid")
        ref = e.get("ref")
        if not isinstance(ref, str) or not ref.strip():
            errors.append(p + "_ref_invalid")
        task = e.get("task")
        if task not in TASKS:
            pending.append(p + "_task_unknown_unaudited")
        production = e.get("production")
        if not isinstance(production, bool):
            errors.append(p + "_production_not_bool")
            production = None
        elif production:
            production_count += 1
            if env is not None and env.strip().lower() in NON_PRODUCTION_ENVS:
                pending.append(p + "_production_flag_on_non_production_env")
        transient = e.get("transient_environment")
        if not isinstance(transient, bool):
            errors.append(p + "_transient_environment_not_bool")
        elif transient and production:
            errors.append(p + "_transient_production_contradiction")
        state = e.get("state")
        if state not in STATES:
            errors.append(p + "_state_invalid")
        elif state == "success":
            success_count += 1
            if env is not None:
                live_success_by_env[env] = live_success_by_env.get(env, 0) + 1
            if not _clean_https(e.get("environment_url")):
                pending.append(p + "_success_without_clean_environment_url")
        elif state in ("failure", "error"):
            if not _clean_https(e.get("log_url")):
                pending.append(p + "_failed_without_clean_log_url")
            if e.get("description_present") is not True:
                pending.append(p + "_failed_without_description")
        elif state in OPEN_STATES:
            pending.append(p + "_deployment_not_terminal_" + state)
        for field in ("environment_url", "log_url"):
            value = e.get(field)
            if value is not None and not _clean_https(value):
                errors.append(p + "_" + field + "_not_clean_https")
        if not isinstance(e.get("description_present"), bool):
            errors.append(p + "_description_present_not_bool")
        created = _time(e.get("created_at"))
        updated = _time(e.get("updated_at"))
        if created is None:
            errors.append(p + "_created_at_invalid")
        if updated is None:
            errors.append(p + "_updated_at_invalid")
        if created is not None and updated is not None and updated < created:
            errors.append(p + "_updated_before_created")
        if checked_at is not None and updated is not None \
                and updated > checked_at:
            errors.append(p + "_updated_after_checked_at")
    for env, count in sorted(live_success_by_env.items()):
        if count > 1:
            pending.append(
                f"{env}_has_{count}_live_success_deployments"
                "_older_should_be_inactive")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_success_count")) or \
            receipt.get("declared_success_count") != success_count:
        errors.append("declared_success_count_mismatch")
    if not _int(receipt.get("declared_production_count")) or \
            receipt.get("declared_production_count") != production_count:
        errors.append("declared_production_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), success_count=success_count,
                production_count=production_count)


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
