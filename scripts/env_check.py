#!/usr/bin/env python3
"""CI workflow env 声明校验（图纸行:CI，只本地）。

与 permissions_check（权限面）、pin_check（uses 钉版）、
container_check（容器凭证引用）分工：本件专管一个 workflow 全部
`env:` 声明面——敏感名（TOKEN/SECRET/KEY 等）只许 secrets.* 引用、
字面值不许长得像真凭证、GITHUB_ 保留前缀不许冒充、作用域
（workflow/job/step）遮蔽要明报不藏。env 对版 != CI 全绿 !=
已授权 cancel，永不联网，字面值永不回显。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "envs": [{"name": "NODE_ENV", "scope": "workflow",
            "source": "literal", "value": "test"},
           {"name": "DEPLOY_TOKEN", "scope": "job", "job_id": "deploy",
            "source": "secret_ref", "ref": "secrets.DEPLOY_TOKEN"}],
  "declared_env_count": int, "declared_secret_ref_count": int,
  "synthetic": false, "price": null}
source: literal|secret_ref|var_ref|expression。
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

NAME_RE = re.compile(r"^[A-Z_][A-Z0-9_]*$")
SENSITIVE_RE = re.compile(
    r"(TOKEN|SECRET|PASSWORD|PASSWD|PRIVATE|CREDENTIAL|API_KEY|ACCESS_KEY|AUTH)")
SECRET_LIKE_RE = re.compile(
    r"(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}"
    r"|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----"
    r"|xox[baprs]-[A-Za-z0-9-]{10,})")
SECRET_REF_RE = re.compile(r"^secrets\.[A-Za-z_][A-Za-z0-9_]*$")
VAR_REF_RE = re.compile(r"^vars\.[A-Za-z_][A-Za-z0-9_]*$")
SCOPES = {"workflow", "job", "step"}
SOURCES = {"literal", "secret_ref", "var_ref", "expression"}
RESERVED_EXACT = {"CI"}
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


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
            "env_count": None, "secret_ref_count": None, "shadowed": None}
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

    envs = receipt.get("envs")
    if not isinstance(envs, list):
        errors.append("envs_missing")
        envs = []
    elif not envs:
        pending.append("envs_empty_not_evidence")

    secret_refs = 0
    seen = {}
    scopes_by_name = {}
    for entry in envs:
        if not isinstance(entry, dict):
            errors.append("env_entry_not_object")
            continue
        name = entry.get("name")
        if not isinstance(name, str) or not NAME_RE.match(name or ""):
            errors.append("env_name_invalid:%s" % name)
            continue
        if name.startswith("GITHUB_") or name in RESERVED_EXACT:
            errors.append("env_name_reserved:" + name)
        scope = entry.get("scope")
        if scope not in SCOPES:
            errors.append("env_scope_invalid:" + name)
            continue
        job_id, step_id = entry.get("job_id"), entry.get("step_id")
        if scope == "workflow" and (job_id or step_id):
            errors.append("workflow_scope_with_job_or_step:" + name)
        if scope in ("job", "step") and not (
                isinstance(job_id, str) and job_id.strip()):
            errors.append("job_id_missing:" + name)
        if scope == "step" and not (
                isinstance(step_id, str) and step_id.strip()):
            errors.append("step_id_missing:" + name)
        if scope == "job" and step_id:
            errors.append("job_scope_with_step:" + name)

        key = (name, scope, job_id or "", step_id or "")
        if key in seen:
            errors.append("env_duplicate_same_scope:" + name)
        seen[key] = True
        scopes_by_name.setdefault(name, set()).add(scope)

        source = entry.get("source")
        if source not in SOURCES:
            errors.append("env_source_invalid:" + name)
            continue
        sensitive = bool(SENSITIVE_RE.search(name))
        value, ref = entry.get("value"), entry.get("ref")
        if source == "secret_ref":
            secret_refs += 1
            if not isinstance(ref, str) or not SECRET_REF_RE.match(ref):
                errors.append("secret_ref_invalid:" + name)
            if value is not None:
                errors.append("secret_ref_must_not_carry_value:" + name)
        elif source == "var_ref":
            if sensitive:
                errors.append("sensitive_env_must_use_secret_ref:" + name)
            if not isinstance(ref, str) or not VAR_REF_RE.match(ref):
                errors.append("var_ref_invalid:" + name)
            if value is not None:
                errors.append("var_ref_must_not_carry_value:" + name)
        elif source == "literal":
            if sensitive:
                errors.append("sensitive_env_literal_forbidden:" + name)
            if ref is not None:
                errors.append("literal_must_not_carry_ref:" + name)
            if not isinstance(value, str):
                errors.append("literal_value_missing:" + name)
            elif value == "":
                pending.append("literal_value_empty:" + name)
            elif SECRET_LIKE_RE.search(value):
                errors.append("literal_looks_like_credential:" + name)
        else:  # expression
            if ref is not None:
                errors.append("expression_must_not_carry_ref:" + name)
            if not isinstance(value, str) or "${{" not in value \
                    or "}}" not in value:
                errors.append("expression_invalid:" + name)
            elif SECRET_LIKE_RE.search(value):
                errors.append("expression_looks_like_credential:" + name)
            elif sensitive and "secrets." not in value:
                errors.append("sensitive_expression_without_secret:" + name)

    shadowed = sorted(n for n, s in scopes_by_name.items() if len(s) > 1)
    for name in shadowed:
        pending.append("env_shadowed_across_scopes:" + name)

    base.update(env_count=len(envs), secret_ref_count=secret_refs,
                shadowed=shadowed)
    declared = receipt.get("declared_env_count")
    if declared is not None and (not _int(declared)
                                 or declared != len(envs)):
        errors.append("declared_env_count_mismatch")
    declared_secret = receipt.get("declared_secret_ref_count")
    if declared_secret is not None and (
            not _int(declared_secret) or declared_secret != secret_refs):
        errors.append("declared_secret_ref_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI env 声明校验（只本地）")
    ap.add_argument("--fixture", help="env 回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="env 回执 JSON 路径")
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
