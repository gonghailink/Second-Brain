#!/usr/bin/env python3
"""CI job 结论对账声明校验（图纸行:CI，只本地）。

与 run_check（运行面）、job_check（job 面）、
continue_on_error_check（失败继续面）分工：本件专管
conclusion 面——每个 job 的最终结论 success/failure/
cancelled/skipped 有没有全对上账，cancelled 有没有被藏
进「没跑完不算失败」，skipped 有没有冒充通过，成功率
是不是派生算的。conclusion 声明对版 != CI 真绿 !=
已授权 cancel，永不联网。合成永不计，凭证字段整单
拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "build",
               "jobs_total": 10, "success": 9, "failure": 1,
               "cancelled": 0, "skipped": 0,
               "declared_success_rate_pct": 90.0,
               "declared_cancelled_share_pct": 0.0,
               "max_cancelled": 0,
               "min_success_rate_pct": 90,
               "baseline_min_success_rate_pct": 90,
               "max_skipped_share_pct": 10,
               "conclusions_scanned": ["success", "failure",
                 "cancelled", "skipped"],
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
                     "conclusion_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}

# job 结论白名单：扫描声明只许报这些，报白名单外的结论
# 判错（编造覆盖），重复报也判错。
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "neutral", "timed_out", "action_required", "stale"}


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
        for name in ("jobs_total", "success", "failure",
                     "cancelled", "skipped"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["jobs_total"]
            success = counts["success"]
            failure = counts["failure"]
            cancelled = counts["cancelled"]
            skipped = counts["skipped"]
            # 一致性闸：四种结论必须加总等于 job 总数，
            # 藏一个 cancelled/skipped 判错；总数为零判错
            # （零 job 不许冒充全绿）。
            if total == 0:
                errors.append(p + "_jobs_total_zero")
            if success + failure + cancelled + skipped != total:
                errors.append(p + "_conclusion_accounting_mismatch")
            # 双派生复算：成功率与取消占比不许自己说了算，
            # 分母恒为 jobs_total（cancelled/skipped 不许
            # 从分母里剔除美化成功率）。
            success_rate = (success * 100.0 / total if total else 0.0)
            cancelled_share = (cancelled * 100.0 / total
                               if total else 0.0)
            skipped_share = (skipped * 100.0 / total if total else 0.0)
            declared = e.get("declared_success_rate_pct")
            if not _num(declared) or abs(declared - success_rate) > 0.01:
                errors.append(p + "_declared_success_rate_mismatch")
            declared_c = e.get("declared_cancelled_share_pct")
            if (not _num(declared_c)
                    or abs(declared_c - cancelled_share) > 0.01):
                errors.append(p + "_declared_cancelled_share_mismatch")
            # 取消零容忍闸（本面独有）：cancel 未授权，
            # 上限只许为零，放宽 pending 太松；cancelled
            # 超上限计 over 并点名。
            cap = e.get("max_cancelled")
            if not _int(cap) or cap < 0:
                errors.append(p + "_max_cancelled_invalid")
            else:
                if cap > 0:
                    pending.append(p + "_max_cancelled_too_lax")
                if cancelled > cap:
                    entry_over = True
                    pending.append(p + "_cancelled_over_cap")
            # 成功率下限闸：低于下限计 over，恰等于下限
            # 算过；下限 <90 pending 太松；较 baseline
            # 降低 pending 棘轮被破（下限只许调高）。
            floor = e.get("min_success_rate_pct")
            if not _num(floor) or floor < 0 or floor > 100:
                errors.append(p + "_min_success_rate_invalid")
            else:
                if floor < 90:
                    pending.append(p + "_min_success_rate_too_lax")
                if total and success_rate < floor:
                    entry_over = True
                    pending.append(p + "_success_rate_under_floor")
                baseline = e.get("baseline_min_success_rate_pct")
                if not _num(baseline) or baseline < 0 or baseline > 100:
                    errors.append(p + "_baseline_min_success_invalid")
                elif floor < baseline:
                    pending.append(p + "_success_ratchet_loosened")
            # skipped 占比上限闸（本面独有）：跳过不等于
            # 通过，占比超上限计 over；上限 >50 pending
            # 太松（跳过一半还声称覆盖不算门）。
            skip_cap = e.get("max_skipped_share_pct")
            if not _num(skip_cap) or skip_cap < 0 or skip_cap > 100:
                errors.append(p + "_max_skipped_share_invalid")
            else:
                if skip_cap > 50:
                    pending.append(p + "_max_skipped_share_too_lax")
                if total and skipped_share > skip_cap:
                    entry_over = True
                    pending.append(p + "_skipped_share_over_cap")
        # 扫描覆盖闸：声明扫过的结论只许白名单内、不许
        # 重复；空清单 pending 不冒充扫过。
        scanned = e.get("conclusions_scanned")
        if not isinstance(scanned, list):
            errors.append(p + "_conclusions_scanned_invalid")
        elif not scanned:
            pending.append(p + "_conclusions_scanned_empty")
        else:
            if len(set(scanned)) != len(scanned):
                errors.append(p + "_conclusions_scanned_duplicate")
            if any(s not in CONCLUSIONS for s in scanned):
                errors.append(p + "_conclusions_scanned_unknown")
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
