#!/usr/bin/env python3
"""CI 分支保护规则集 ruleset 配置声明校验（图纸行:CI，只本地）。

与 branch_check（分支面）、merge_queue_check（合并队列面）、
permissions_check（权限面）分工：本件专管 ruleset 面——
CI 红了却能合入、强推/删分支没拦、评审不 dismiss 过期批准、
bypass 角色太多，红灯就只是摆设。
ruleset 声明对版 != 规则真生效 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "entries": [
  {"branch_pattern": "main", "enforcement": "active",
   "required_status_checks": ["test", "lint"],
   "strict_up_to_date": true, "required_reviews": 1,
   "dismiss_stale_reviews": true, "require_code_owner_review": true,
   "block_force_push": true, "block_deletion": true,
   "require_signed_commits": false, "bypass_actors_count": 0,
   "admin_bypass": false}],
  "declared_entry_count": int, "declared_active_count": int,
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
                     "ruleset_token", "authorization", "access_key",
                     "session_token", "private_key"}
ENFORCEMENTS = {"active", "evaluate", "disabled"}
MAIN_PATTERNS = {"main", "~DEFAULT_BRANCH", "master"}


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


def check(payload):
    errors, pending = [], []
    if not isinstance(payload, dict):
        return {"verdict": "fail", "errors": ["payload_not_object"],
                "pending": [], "ci_green": False,
                "cancel_authorized": False, "price": None}
    if _has_credential(payload):
        errors.append("credential_field_present")
    if payload.get("synthetic") is True:
        errors.append("synthetic_never_counts")
    if payload.get("price") is not None:
        errors.append("price_must_be_null")
    if payload.get("ci_green") is True:
        errors.append("ci_green_claim_rejected")
    if payload.get("cancel_authorized") is True:
        errors.append("cancel_claim_rejected")
    if _time(payload.get("checked_at")) is None:
        errors.append("checked_at_missing_or_naive")
    entries = payload.get("entries")
    if not isinstance(entries, list) or not entries:
        pending.append("no_ruleset_entries_not_evidence")
        entries = entries if isinstance(entries, list) else []
    seen, active = set(), 0
    for e in entries:
        if not isinstance(e, dict):
            errors.append("entry_not_object")
            continue
        pat = e.get("branch_pattern")
        if not isinstance(pat, str) or not pat.strip():
            errors.append("branch_pattern_missing")
            continue
        pat = pat.strip()
        if pat in seen:
            errors.append("duplicate_branch_pattern:" + pat)
        seen.add(pat)
        enf = e.get("enforcement")
        if enf not in ENFORCEMENTS:
            errors.append("enforcement_unknown:" + pat)
            continue
        if enf == "disabled":
            pending.append("ruleset_disabled_not_protecting:" + pat)
            continue
        if enf == "evaluate":
            pending.append("ruleset_evaluate_only_not_enforced:" + pat)
            continue
        active += 1
        checks = e.get("required_status_checks")
        if not isinstance(checks, list) or any(
                not isinstance(c, str) or not c.strip() for c in checks or []):
            errors.append("required_status_checks_invalid:" + pat)
            checks = []
        if len(set(checks)) != len(checks):
            errors.append("duplicate_required_check:" + pat)
        if pat in MAIN_PATTERNS and not checks:
            pending.append("main_without_required_checks_red_can_merge:" + pat)
        if checks and e.get("strict_up_to_date") is not True:
            pending.append("not_strict_up_to_date_stale_merge:" + pat)
        reviews = e.get("required_reviews")
        if not _int(reviews) or reviews < 0 or reviews > 6:
            errors.append("required_reviews_invalid:" + pat)
        elif reviews == 0 and pat in MAIN_PATTERNS:
            pending.append("main_without_required_reviews:" + pat)
        elif reviews > 0 and e.get("dismiss_stale_reviews") is not True:
            pending.append("stale_approval_not_dismissed:" + pat)
        if e.get("block_force_push") is not True:
            errors.append("force_push_not_blocked:" + pat)
        if e.get("block_deletion") is not True:
            errors.append("branch_deletion_not_blocked:" + pat)
        bypass = e.get("bypass_actors_count")
        if not _int(bypass) or bypass < 0:
            errors.append("bypass_actors_count_invalid:" + pat)
        elif bypass > 0:
            pending.append("bypass_actors_can_skip_ruleset:" + pat)
        if e.get("admin_bypass") is True:
            pending.append("admin_bypass_enabled:" + pat)
    if payload.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if payload.get("declared_active_count") != active:
        errors.append("declared_active_count_mismatch")
    verdict = "fail" if errors else ("pending" if pending else "pass")
    return {"verdict": verdict, "errors": errors, "pending": pending,
            "entry_count": len(entries), "active_count": active,
            "ci_green": False, "cancel_authorized": False, "price": None}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "pending": ["dry-run-no-network"],
                          "ci_green": False, "cancel_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 1
    try:
        payload = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "fail", "errors": ["unreadable"],
                          "ci_green": False, "cancel_authorized": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check(payload)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    sys.exit(main())
