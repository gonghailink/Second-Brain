#!/usr/bin/env python3
"""CI cancel 候选逐轮分类校验（图纸行:CI，只本地）。

承主席令 2026-12-24 17:08、QUEUED809-REFETCH-DRYRUN 分类口径与
REFETCH-RESULT-REVIEW-TEMPLATE 候选附表，与 refetch_check 分工：
refetch 管复取总量对平与呈核/cancel 令，本件专管逐轮 run 行的
分类资格——候选须 queued、ci.yml、非最新 main、非 v*；最新 main
须为 main 分支最新一轮且保留；v* 逐轮保留写因；其他保留逐轮写因；
completed 等非 queued 不入列。候选校验过 != 候选已呈核 != 已授权
cancel != 已处置 != CI 全绿，本件永不判全绿、永不联网、永不
cancel，cancel 授权与处置痕迹不在本件范围、出现即判错防混账。
合成永不计，凭证字段整单拒绝且不回显值。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "latest_main_id": int,
  "rows": [{"id": int, "head_branch": str, "status": "queued",
            "event": str, "created_at": ISO带时区,
            "classification": "candidate|keep_latest_main|"
                              "keep_v_star|keep_other",
            "reason": str}],
  "candidate_ids": [int],           // 可选，声明须与逐轮派生一致
  "declared_counts": {分类: int},   // 可选，声明须与逐轮派生一致
  "cancel_authorized": false, "disposition_trace": false,
  "synthetic": false, "price": null}
退出 0 候选就绪呈核 / 1 不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CLASSIFICATIONS = ("candidate", "keep_latest_main", "keep_v_star",
                   "keep_other")
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
V_STAR = re.compile(r"^v[0-9]")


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
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "ready_to_present": False}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_candidates"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending = [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        pending.append("checked_at_missing_or_naive")
    if receipt.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_must_be_ci_yml")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorization_out_of_scope")
    if receipt.get("disposition_trace"):
        errors.append("disposition_out_of_scope")
    rows = receipt.get("rows")
    if not isinstance(rows, list) or not rows:
        pending.append("rows_missing_or_empty")
        rows = []
    seen, counts = set(), {name: 0 for name in CLASSIFICATIONS}
    candidate_ids, main_rows, candidate_times = [], [], []
    for row in rows:
        if not isinstance(row, dict):
            errors.append("row_not_object")
            continue
        rid = row.get("id")
        if not _int(rid) or rid <= 0:
            errors.append("row_id_bad")
            continue
        if rid in seen:
            errors.append("duplicate_run_id")
        seen.add(rid)
        if row.get("status") != "queued":
            errors.append("non_queued_in_list")
        branch = row.get("head_branch")
        if not isinstance(branch, str) or not branch.strip():
            pending.append("head_branch_missing")
            branch = ""
        if not str(row.get("event") or "").strip():
            pending.append("event_missing")
        created = _time(row.get("created_at"))
        if created is None:
            pending.append("created_at_missing_or_naive")
        elif checked_at is not None and created > checked_at:
            errors.append("created_after_checked_at")
        cls = row.get("classification")
        if cls not in CLASSIFICATIONS:
            errors.append("classification_bad")
            continue
        counts[cls] += 1
        is_v_star = bool(V_STAR.match(branch))
        if branch == "main":
            main_rows.append((created, rid, cls))
        if cls == "candidate":
            candidate_ids.append(rid)
            if created is not None:
                candidate_times.append((created, rid))
            if is_v_star:
                errors.append("v_star_in_candidates")
        elif cls == "keep_v_star":
            if not is_v_star:
                errors.append("keep_v_star_not_v_star")
            if not str(row.get("reason") or "").strip():
                errors.append("keep_v_star_without_reason")
        elif cls == "keep_other":
            if is_v_star:
                errors.append("v_star_must_keep_v_star")
            if not str(row.get("reason") or "").strip():
                errors.append("keep_other_without_reason")
        elif cls == "keep_latest_main":
            if branch != "main":
                errors.append("keep_latest_main_not_main")
    latest = receipt.get("latest_main_id")
    keep_latest = [rid for _, rid, cls in main_rows
                   if cls == "keep_latest_main"]
    # keep_latest_main 行可能 branch 非 main 已判错，另行全表计数核对
    if counts["keep_latest_main"] > 1:
        errors.append("keep_latest_main_not_unique")
    if main_rows:
        timed = [(c, rid) for c, rid, _ in main_rows if c is not None]
        if len(timed) == len(main_rows):
            newest_main = max(timed)[1]
            if latest != newest_main:
                errors.append("latest_main_id_not_newest_main")
            if keep_latest != [newest_main]:
                errors.append("newest_main_not_kept")
        if latest is not None and latest in candidate_ids:
            errors.append("latest_main_in_candidates")
    elif rows:
        pending.append("latest_main_absent")
    declared_ids = receipt.get("candidate_ids")
    if declared_ids is not None:
        if not isinstance(declared_ids, list) \
                or not all(_int(i) for i in declared_ids):
            errors.append("candidate_ids_bad")
        elif len(set(declared_ids)) != len(declared_ids):
            errors.append("duplicate_declared_candidate_id")
        elif set(declared_ids) != set(candidate_ids):
            errors.append("candidate_ids_mismatch_derived")
    declared_counts = receipt.get("declared_counts")
    if declared_counts is not None:
        if not isinstance(declared_counts, dict) \
                or set(declared_counts) - set(CLASSIFICATIONS):
            errors.append("declared_counts_bad")
        elif any(declared_counts.get(name, counts[name]) != counts[name]
                 for name in CLASSIFICATIONS):
            errors.append("declared_counts_mismatch_derived")
    buckets = {"le_60": 0, "61_180": 0, "gt_180": 0}
    max_queue = None
    if checked_at is not None and candidate_times:
        ages = [int((checked_at - c).total_seconds() // 60)
                for c, _ in candidate_times]
        max_queue = max(ages)
        for age in ages:
            buckets["le_60" if age <= 60 else
                    "61_180" if age <= 180 else "gt_180"] += 1
    errors = sorted(set(errors))
    pending = sorted(set(pending))
    verdict = "invalid" if errors else ("pending" if pending else "pass")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                listed=len(rows), counts=counts,
                candidate_ids=sorted(candidate_ids),
                candidate_count=len(candidate_ids),
                oldest_candidate_id=(min(candidate_times)[1]
                                     if candidate_times else None),
                newest_candidate_id=(max(candidate_times)[1]
                                     if candidate_times else None),
                candidate_age_buckets=buckets,
                max_candidate_queue_minutes=max_queue,
                ready_to_present=(verdict == "pass"))


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI candidate rows check")
    ap.add_argument("--fixture", help="receipt JSON path; omit = dry run")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print("unreadable: %s" % exc, file=sys.stderr)
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    raise SystemExit(main())
