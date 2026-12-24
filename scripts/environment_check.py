#!/usr/bin/env python3
"""CI deployment environment 声明校验（图纸行:CI，只本地）。

与 permissions_check（令牌权限）、secrets_check（secrets 引用）、
release_check（发布回执）分工：本件专管一个 workflow 全部
`jobs.<id>.environment` 声明面——部署 job 绑了哪个环境、
有没有保护规则证据、环境 URL 是否干净。部署 job 不绑环境
等于没有审批门/环境级 secrets 隔离证据，判 pending 点名；
绑了环境但无保护规则声明同样 pending，不冒充有门；
url 只能出现在 environment 里、必须 https 且不许带
userinfo 凭证；表达式环境名/url 未经审计判 pending。
environment 对版 != CI 全绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "deploy.yml",
  "entries": [{"job_id": str, "environment": str|null,
               "url": str|null, "deploy": bool,
               "protection_rules_declared": bool}],
  "declared_entry_count": int, "declared_deploy_count": int,
  "declared_environment_count": int,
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
                     "credential", "token", "authorization"}
ENV_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]*$")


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
            "entry_count": None, "deploy_count": None,
            "environment_count": None, "environments": None}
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

    deploy_count = 0
    environments = {}
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("entry_not_object")
            continue
        job_id = entry.get("job_id")
        if not isinstance(job_id, str) or not job_id.strip():
            errors.append("job_id_missing")
            continue
        if job_id in seen:
            errors.append("entry_duplicate:" + job_id)
        seen.add(job_id)
        deploy = entry.get("deploy")
        if not isinstance(deploy, bool):
            errors.append("deploy_not_bool:" + job_id)
            deploy = False
        if deploy:
            deploy_count += 1
        protection = entry.get("protection_rules_declared")
        if not isinstance(protection, bool):
            errors.append("protection_rules_declared_not_bool:" + job_id)
            protection = False

        env = entry.get("environment")
        env_name = None
        if env is not None:
            if not isinstance(env, str) or not env.strip():
                errors.append("environment_empty:" + job_id)
            elif "${{" in env or "}}" in env:
                pending.append("expression_environment_unaudited:"
                               + job_id)
            elif not ENV_NAME_RE.match(env.strip()):
                errors.append("environment_name_invalid:" + job_id)
            else:
                env_name = env.strip()
                environments.setdefault(env_name, []).append(job_id)

        url = entry.get("url")
        if url is not None:
            if env is None:
                errors.append("url_without_environment:" + job_id)
            if not isinstance(url, str) or not url.strip():
                errors.append("url_empty:" + job_id)
            elif "${{" in url or "}}" in url:
                pending.append("expression_url_unaudited:" + job_id)
            else:
                parsed = urlparse(url.strip())
                if parsed.scheme != "https" or not parsed.netloc:
                    errors.append("url_not_https:" + job_id)
                if parsed.username or parsed.password:
                    errors.append("url_contains_userinfo:" + job_id)

        if deploy and env is None:
            pending.append("deploy_without_environment:" + job_id)
        if deploy and env_name is not None and not protection:
            pending.append("environment_without_protection_evidence:"
                           + job_id)
        if not deploy and env is not None:
            pending.append("environment_on_non_deploy_job:" + job_id)
        if protection and env is None:
            errors.append("protection_without_environment:" + job_id)

    base.update(entry_count=len(entries), deploy_count=deploy_count,
                environment_count=len(environments),
                environments={k: sorted(v)
                              for k, v in sorted(environments.items())})
    for field, actual in (
            ("declared_entry_count", len(entries)),
            ("declared_deploy_count", deploy_count),
            ("declared_environment_count", len(environments))):
        declared = receipt.get(field)
        if declared is not None and (not _int(declared)
                                     or declared != actual):
            errors.append(field + "_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI environment 校验（只本地）")
    ap.add_argument("--fixture", help="environment 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?",
                    help="environment 回执 JSON 路径")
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
