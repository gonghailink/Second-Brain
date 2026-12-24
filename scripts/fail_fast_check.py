#!/usr/bin/env python3
"""CI matrix fail-fast 声明校验（图纸行:CI，只本地）。

与 matrix_check（矩阵展开）、continue_on_error_check（失败继续）、
concurrency_check（并发组）分工：本件专管 fail_fast 面——matrix
job 开了 fail-fast 后，一个组合失败就取消其余兄弟 job，失败全貌
被藏（只知道一个红、不知道还有几个红），取消占比有没有超上限、
上限有没有越棘越松、max-parallel 有没有形同虚设。fail_fast 声明
对版 != 失败全貌已知 != CI 真绿 != 已授权 cancel，永不联网。
合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"target": "test-matrix", "fail_fast": true,
               "jobs_total": 12, "jobs_completed": 12,
               "jobs_cancelled_by_fail_fast": 0, "jobs_failed": 1,
               "declared_completion_rate_pct": 100.0,
               "declared_cancelled_share_pct": 0.0,
               "max_cancelled_share_pct": 0,
               "baseline_max_cancelled_share_pct": 0,
               "max_parallel": 4,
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
                     "fail_fast_token", "authorization", "access_key",
                     "session_token", "private_key", "github_token"}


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
        fail_fast = e.get("fail_fast")
        if not isinstance(fail_fast, bool):
            errors.append(p + "_fail_fast_invalid")
        counts = {}
        counts_ok = True
        for name in ("jobs_total", "jobs_completed",
                     "jobs_cancelled_by_fail_fast", "jobs_failed"):
            val = e.get(name)
            counts[name] = val
            if not _int(val) or val < 0:
                errors.append(p + "_" + name + "_invalid")
                counts_ok = False
        if _int(counts["jobs_total"]) and counts["jobs_total"] == 0:
            errors.append(p + "_jobs_total_zero")
            counts_ok = False
        entry_over = False
        if counts_ok:
            total = counts["jobs_total"]
            completed = counts["jobs_completed"]
            cancelled = counts["jobs_cancelled_by_fail_fast"]
            failed = counts["jobs_failed"]
            # 一致性闸：完成+被 fail-fast 取消必须等于总数，
            # 藏 job 判错；失败数不许超完成数。
            if completed + cancelled != total:
                errors.append(p + "_job_accounting_mismatch")
            if failed > completed:
                errors.append(p + "_failed_exceeds_completed")
            # 关着 fail-fast 却有取消数，自相矛盾判错。
            if fail_fast is False and cancelled > 0:
                errors.append(p + "_cancelled_without_fail_fast")
            # 双派生复算：完成率与取消占比不许自己说了算。
            completion = completed * 100.0 / total
            declared = e.get("declared_completion_rate_pct")
            if not _num(declared) or abs(declared - completion) > 0.01:
                errors.append(p + "_declared_completion_rate_mismatch")
            share = cancelled * 100.0 / total
            declared_share = e.get("declared_cancelled_share_pct")
            if (not _num(declared_share)
                    or abs(declared_share - share) > 0.01):
                errors.append(p + "_declared_cancelled_share_mismatch")
            # 取消占比上限闸（本面独有）：被取消的兄弟 job 是
            # 没跑完的证据，占比超上限计 over 并点名；上限
            # >50 pending 太松（藏掉一半失败全貌不算门）。
            cap = e.get("max_cancelled_share_pct")
            if not _num(cap) or cap < 0:
                errors.append(p + "_max_cancelled_share_pct_invalid")
            else:
                if cap > 50:
                    pending.append(p + "_max_cancelled_share_too_lax")
                if share > cap:
                    entry_over = True
                    pending.append(p + "_cancelled_share_over_cap")
                # 棘轮闸：上限较 baseline 放宽 pending，只许收紧。
                baseline = e.get("baseline_max_cancelled_share_pct")
                if not _num(baseline) or baseline < 0:
                    errors.append(
                        p + "_baseline_max_cancelled_share_invalid")
                elif cap > baseline:
                    pending.append(p + "_cancelled_cap_ratchet_loosened")
            # max-parallel 闸：设了就须是正整数；>= 总数等于
            # 没设限 pending 点名；为 1 等于串行跑矩阵，
            # pending 点名（矩阵形同虚设）。null 合法未设。
            max_parallel = e.get("max_parallel")
            if max_parallel is not None:
                if not _int(max_parallel) or max_parallel < 1:
                    errors.append(p + "_max_parallel_invalid")
                elif max_parallel >= total and total > 1:
                    pending.append(p + "_max_parallel_no_limit")
                elif max_parallel == 1 and total > 1:
                    pending.append(p + "_max_parallel_serial")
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
