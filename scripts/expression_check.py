#!/usr/bin/env python3
"""CI 表达式注入声明校验（图纸行:CI，只本地）。

与 permissions_check（权限面）、secrets_check（密钥面）、
inputs_check（输入面）分工：本件专管 expression 面——不可信
上下文（issue/PR 标题正文、评论、分支名、提交信息等攻击者
可控文本）被 ${{ }} 直接插进 run: 脚本即脚本注入，攻击者
标题里一句 shell 就能在 runner 上执行；正路是经 env: 中间
变量传入再引用。专管：不可信表达式有没有直插 run、有没有
全走 env 中介、扫描覆盖了哪些不可信来源、零容忍上限有没有
被放宽。expression 声明对版 != 无注入漏洞 != CI 真绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "triage",
               "expressions_total": 10, "untrusted_total": 4,
               "untrusted_direct_in_run": 0,
               "untrusted_via_env": 4,
               "declared_direct_rate_pct": 0.0,
               "declared_env_mediation_rate_pct": 100.0,
               "max_direct_untrusted": 0,
               "min_env_mediation_rate_pct": 100,
               "baseline_min_env_mediation_rate_pct": 100,
               "untrusted_sources_scanned": ["issue_title",
                 "comment_body", "branch_name"],
               "observed_at": ISO带时区,
               "declared_age_hours": 2.0, "max_age_hours": 72}],
  "declared_entry_count": int, "declared_over_count": int,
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
                     "expression_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# 攻击者可控的不可信来源白名单：扫描声明只许报这些，
# 报白名单外的来源判错（编造覆盖），重复报也判错。
UNTRUSTED_SOURCES = {"issue_title", "issue_body", "comment_body",
                     "pr_title", "pr_body", "branch_name",
                     "commit_message", "discussion_title",
                     "discussion_body", "review_body"}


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


def _num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "over_count": None}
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
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("entries_empty_no_evidence")
    seen, over = set(), 0
    for i, e in enumerate(entries):
        p = "entry%d" % i
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        target = e.get("target")
        if not isinstance(target, str) or not target.strip():
            errors.append(p + "_target_invalid")
        elif target in seen:
            errors.append(p + "_target_duplicate")
        else:
            seen.add(target)
        counts = {}
        counts_ok = True
        for name in ("expressions_total", "untrusted_total",
                     "untrusted_direct_in_run", "untrusted_via_env"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["expressions_total"]
            untrusted = counts["untrusted_total"]
            direct = counts["untrusted_direct_in_run"]
            via_env = counts["untrusted_via_env"]
            # 一致性闸：直插+env 中介必须等于不可信总数，
            # 藏一处注入判错；不可信不许超表达式总数。
            if direct + via_env != untrusted:
                errors.append(p + "_untrusted_accounting_mismatch")
            if untrusted > total:
                errors.append(p + "_untrusted_exceeds_total")
            # 双派生复算：直插率与 env 中介率不许自己说了算；
            # 无不可信表达式时两率恒 0/100 不许编造分母。
            direct_rate = (direct * 100.0 / untrusted
                           if untrusted else 0.0)
            mediation = (via_env * 100.0 / untrusted
                         if untrusted else 100.0)
            declared = e.get("declared_direct_rate_pct")
            if not _num(declared) or abs(declared - direct_rate) > 0.01:
                errors.append(p + "_declared_direct_rate_mismatch")
            declared_med = e.get("declared_env_mediation_rate_pct")
            if (not _num(declared_med)
                    or abs(declared_med - mediation) > 0.01):
                errors.append(p + "_declared_mediation_rate_mismatch")
            # 直插零容忍闸（本面独有）：一处不可信直插 run
            # 就是一条注入链，上限只许为零，放宽 pending
            # 太松；直插超上限计 over 并点名。
            cap = e.get("max_direct_untrusted")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_direct_untrusted_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_direct_too_lax")
                if direct > cap:
                    entry_over = True
                    pending.append(p + "_direct_untrusted_over_cap")
            # env 中介率下限闸：低于下限计 over，恰等于
            # 下限算过；下限 <90 pending 太松；较 baseline
            # 降低 pending 棘轮被破（下限只许调高）。
            floor = e.get("min_env_mediation_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_mediation_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_mediation_too_lax")
                if untrusted and mediation < floor:
                    entry_over = True
                    pending.append(p + "_mediation_under_floor")
                baseline = e.get(
                    "baseline_min_env_mediation_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_mediation_invalid")
                elif floor < baseline:
                    pending.append(p + "_mediation_ratchet_loosened")
        # 扫描覆盖闸（本面独有）：声明扫过的不可信来源
        # 只许白名单内、不许重复；空清单 pending 不冒充
        # 扫过——没扫就声称无注入不算证据。
        sources = e.get("untrusted_sources_scanned")
        if not isinstance(sources, list):
            errors.append(p + "_sources_scanned_invalid")
        elif not sources:
            pending.append(p + "_sources_scanned_empty")
        else:
            if len(set(sources)) != len(sources):
                errors.append(p + "_sources_scanned_duplicate")
            if any(s not in UNTRUSTED_SOURCES for s in sources):
                errors.append(p + "_sources_scanned_unknown")
        if entry_over:
            over += 1
        observed = _time(e.get("observed_at"))
        max_age = e.get("max_age_hours")
        if observed is None:
            errors.append(p + "_observed_at_invalid")
        elif checked is not None:
            age = (checked - observed).total_seconds() / 3600.0
            if age < 0:
                errors.append(p + "_observed_in_future")
            declared_age = e.get("declared_age_hours")
            if not _num(declared_age) or abs(declared_age - age) > 0.01:
                errors.append(p + "_declared_age_mismatch")
            if not _num(max_age) or max_age < 1 or max_age > 720:
                errors.append(p + "_max_age_hours_invalid")
            elif age > max_age:
                pending.append(p + "_observation_stale")
    if receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if receipt.get("declared_over_count") != over:
        errors.append("declared_over_count_mismatch")
    if over:
        pending.append("over_threshold_entries_present")
    verdict = "invalid" if errors else ("pending" if pending else "valid")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), over_count=over)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("receipt", nargs="?")
    args = ap.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"verdict": "pending",
                          "note": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 1
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid",
                          "errors": ["receipt_unreadable"],
                          "ci_green": False,
                          "cancel_authorized": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "valid" else 1


if __name__ == "__main__":
    sys.exit(main())
