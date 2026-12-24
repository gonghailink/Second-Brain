#!/usr/bin/env python3
"""CI workflow 令牌权限校验（图纸行:CI，只本地）。

与 workflow_check（workflow 结构）、job_check（单 job）、
trigger_check（触发面）分工：本件专管 GITHUB_TOKEN 权限面
——顶层默认权限必须显式收紧（不写=默认宽松判 pending）、
write-all/read-all 全开判错、每 job 权限逐项核（未知 scope
判错、write 必须有实文理由）、id-token:write 须声明 OIDC
用途、pull_request_target 触发下任何 write 判错（fork 代码
+ 写令牌=投毒面）、contents:write 与 packages:write 不许
出现在 pull_request 触发、声明 job 数/write 数对版。
权限对版 != 已最小化到最优 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "top_level_permissions": "none|read-all|write-all" 或
    {"contents": "read", ...} 或 null（未声明）,
  "triggers": ["push", "pull_request", ...],
  "jobs": [{"id": "test",
    "permissions": {"contents": "read"} 或 null（继承顶层）,
    "write_reasons": {"contents": "推证据提交"},
    "oidc_purpose": "部署到云厂商"}],
  "declared_job_count": int, "declared_write_count": int,
  "synthetic": false, "price": null}
退出 0 对版 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

SCOPES = {"actions", "attestations", "checks", "contents",
          "deployments", "discussions", "id-token", "issues",
          "models", "packages", "pages", "pull-requests",
          "repository-projects", "security-events", "statuses"}
LEVELS = {"none", "read", "write"}
BLANKETS = {"read-all", "write-all"}
TRIGGERS = {"push", "pull_request", "pull_request_target",
            "schedule", "workflow_dispatch", "workflow_call",
            "release", "issues", "issue_comment"}
ID_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_-]*$")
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


def _perm_map(value, label, errors, pending):
    """Return dict scope->level, or None when undeclared/invalid."""
    if value is None:
        return None
    if isinstance(value, str):
        level = value.strip().lower()
        if level in BLANKETS:
            errors.append("blanket_permissions:%s:%s" % (label, level))
            return {}
        if level == "none":
            return {}
        errors.append("permissions_string_unknown:%s:%s" % (label, value))
        return {}
    if not isinstance(value, dict):
        errors.append("permissions_not_map:" + label)
        return {}
    out = {}
    for scope, level in value.items():
        if scope not in SCOPES:
            errors.append("scope_unknown:%s:%s" % (label, scope))
            continue
        if level not in LEVELS:
            errors.append("level_unknown:%s:%s:%s" % (label, scope, level))
            continue
        out[scope] = level
    return out


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False,
            "price": None, "job_count": None, "write_count": None,
            "write_jobs": None}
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
        return dict(base, verdict="synthetic_not_counted", errors=[],
                    pending=[])
    if receipt.get("ci_green") or receipt.get("cancel_authorized"):
        return dict(base, verdict="invalid",
                    errors=["claim_out_of_scope"], pending=[])

    errors, pending = [], []
    if _time(receipt.get("checked_at")) is None:
        errors.append("checked_at_missing_or_no_timezone")

    triggers = receipt.get("triggers")
    if not isinstance(triggers, list) or not triggers:
        pending.append("triggers_missing")
        triggers = []
    for trig in triggers:
        if trig not in TRIGGERS:
            errors.append("trigger_unknown:%s" % trig)
    trigger_set = set(t for t in triggers if isinstance(t, str))

    top = _perm_map(receipt.get("top_level_permissions"), "top",
                    errors, pending)
    if top is None:
        pending.append("top_level_permissions_undeclared_default_wide")
        top = {}
    top_writes = sorted(s for s, lv in top.items() if lv == "write")
    if top_writes:
        pending.append("top_level_write_broadens_all_jobs:"
                       + ",".join(top_writes))

    jobs = receipt.get("jobs")
    if not isinstance(jobs, list):
        errors.append("jobs_missing")
        jobs = []
    elif not jobs:
        pending.append("jobs_empty_not_evidence")

    seen_ids = set()
    write_count = 0
    write_jobs = []
    for job in jobs:
        if not isinstance(job, dict):
            errors.append("job_entry_not_object")
            continue
        jid = job.get("id")
        if not isinstance(jid, str) or not ID_RE.match(jid):
            errors.append("job_id_invalid:%s" % jid)
            continue
        if jid in seen_ids:
            errors.append("job_id_duplicate:" + jid)
        seen_ids.add(jid)

        own = _perm_map(job.get("permissions"), jid, errors, pending)
        effective = top if own is None else own
        writes = sorted(s for s, lv in effective.items()
                        if lv == "write")
        write_count += len(writes)
        if writes:
            write_jobs.append(jid)

        reasons = job.get("write_reasons")
        if reasons is not None and not isinstance(reasons, dict):
            errors.append("write_reasons_not_map:" + jid)
            reasons = None
        for scope in writes:
            reason = (reasons or {}).get(scope)
            if not isinstance(reason, str) or len(reason.strip()) < 4:
                errors.append("write_without_reason:%s:%s"
                              % (jid, scope))
        if "id-token" in writes:
            purpose = job.get("oidc_purpose")
            if not isinstance(purpose, str) or len(purpose.strip()) < 4:
                errors.append("id_token_write_without_oidc_purpose:"
                              + jid)
        if writes and "pull_request_target" in trigger_set:
            errors.append("write_under_pull_request_target:" + jid)
        if "pull_request" in trigger_set:
            for scope in ("contents", "packages"):
                if scope in writes:
                    errors.append(
                        "write_scope_under_pull_request:%s:%s"
                        % (jid, scope))

    base.update(job_count=len(seen_ids), write_count=write_count,
                write_jobs=sorted(write_jobs))
    declared_jobs = receipt.get("declared_job_count")
    if declared_jobs is not None and (not _int(declared_jobs)
                                      or declared_jobs != len(seen_ids)):
        errors.append("declared_job_count_mismatch")
    declared_writes = receipt.get("declared_write_count")
    if declared_writes is not None and (not _int(declared_writes)
                                        or declared_writes != write_count):
        errors.append("declared_write_count_mismatch")

    errors, pending = sorted(set(errors)), sorted(set(pending))
    verdict = "invalid" if errors else "pending" if pending else "ok"
    return dict(base, verdict=verdict, errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="CI workflow 令牌权限校验（只本地）")
    ap.add_argument("--fixture", help="权限回执 JSON 路径")
    ap.add_argument("receipt", nargs="?", help="权限回执 JSON 路径")
    args = ap.parse_args(argv)
    path = args.fixture or args.receipt
    if not path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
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
