#!/usr/bin/env python3
"""CI 最新 main 一轮本身校验（图纸行:CI，只本地）。

承 CONCURRENCY-EFFICACY 判定 5「最新 main 有 CI」与 NEXT-STEP
「优先取 main 最新一轮 CI run」：最新 main 永远有 CI、被取代的
中间提交丢 CI 证据是已定口径，故最新一轮须能从 main 近轮窗口
确定性派生、与声明 id/head_sha 对版、且未被取消。与
concurrency_check（六项疗效总判）、candidate_check（逐轮分类
资格）、keep_check（保留集连续性）分工：本件专管最新 main
这一轮本身——派生不靠列表首元素猜、状态与 conclusion 一致、
同 ref 多轮同时 active 判取代未生效、最新提交无对应 run 判
失败、最新轮 failure 只标 needs_red_step 不冒充回执无效。
最新轮识别过 != CI 全绿 != 已授权 cancel != 已处置，本件永不
判全绿、永不联网、永不 cancel。合成永不计，凭证字段整单
拒绝且不回显值。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "latest_main_id": int,               // 可选，声明须与派生一致
  "expected_head_sha": "40位小写hex",   // 可选，main 最新提交
  "candidate_ids": [int],              // 可选，最新轮不得在内
  "keep_latest_main": int|[int],       // 可选，须恰为最新轮
  "window_total": int,                 // 可选，窗口声明总数
  "main_runs": [{"id": int, "head_branch": "main",
                 "head_sha": "40位小写hex", "status": str,
                 "conclusion": str|null, "event": str,
                 "created_at": ISO带时区,
                 "updated_at": ISO带时区}],  // 新->旧
  "synthetic": false, "price": null}
退出 0 最新轮已识别且受保护 / 1 不过·失败·待补 / 2 读不了。
price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
SHA = re.compile(r"^[0-9a-f]{40}$")
ACTIVE = {"queued", "in_progress", "waiting", "pending", "requested"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}
RED = {"failure", "timed_out", "action_required"}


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


def _id_list(value, name, errors):
    if value is None:
        return None
    if not isinstance(value, list) or not all(_int(v) for v in value):
        errors.append(name + "_must_be_int_list")
        return []
    if len(set(value)) != len(value):
        errors.append(name + "_duplicate_ids")
    return list(value)


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "latest_protected": False, "needs_red_step": False,
            "latest_main_id": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_main"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending, failures = [], [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        pending.append("checked_at_missing_or_naive")
    if receipt.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_must_be_ci_yml")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorization_out_of_scope")
    rows = receipt.get("main_runs")
    if not isinstance(rows, list) or not rows:
        pending.append("main_runs_missing_or_empty")
        rows = []
    window_total = receipt.get("window_total")
    if window_total is not None:
        if not _int(window_total) or window_total < len(rows):
            errors.append("window_total_bad")
    seen, parsed = set(), []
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
        branch = row.get("head_branch", row.get("branch"))
        if branch != "main":
            errors.append("non_main_in_window")
        sha = row.get("head_sha")
        if sha is None:
            pending.append("head_sha_missing")
        elif not isinstance(sha, str) or not SHA.match(sha):
            errors.append("head_sha_bad")
        if not str(row.get("event") or "").strip():
            pending.append("event_missing")
        status = row.get("status")
        conclusion = row.get("conclusion")
        if status in ACTIVE:
            if conclusion is not None:
                errors.append("active_run_with_conclusion")
        elif status == "completed":
            if conclusion not in CONCLUSIONS:
                errors.append("completed_conclusion_bad")
        else:
            errors.append("status_bad")
        created = _time(row.get("created_at"))
        if created is None:
            pending.append("created_at_missing_or_naive")
        elif checked_at is not None and created > checked_at:
            errors.append("created_after_checked_at")
        if row.get("updated_at") is not None:
            updated = _time(row.get("updated_at"))
            if updated is None:
                pending.append("updated_at_naive")
            elif created is not None and updated < created:
                errors.append("updated_before_created")
            elif checked_at is not None and updated > checked_at:
                errors.append("updated_after_checked_at")
        parsed.append({"id": rid, "sha": sha, "status": status,
                       "conclusion": conclusion, "created": created})
    timed = [p for p in parsed if p["created"] is not None]
    latest = None
    if parsed and len(timed) == len(parsed):
        order = [(p["created"], p["id"]) for p in parsed]
        if order != sorted(order, reverse=True):
            errors.append("rows_not_newest_first")
        latest = max(parsed, key=lambda p: (p["created"], p["id"]))
    elif parsed:
        pending.append("latest_not_derivable_without_times")
    active_ids = [p["id"] for p in parsed if p["status"] in ACTIVE]
    older_cancelled = 0
    age_minutes = None
    if latest is not None:
        base["latest_main_id"] = latest["id"]
        base["latest_status"] = latest["status"]
        base["latest_conclusion"] = latest["conclusion"]
        base["latest_head_sha"] = latest["sha"]
        older_cancelled = sum(
            1 for p in parsed
            if p["id"] != latest["id"] and p["conclusion"] == "cancelled")
        if checked_at is not None and latest["created"] is not None:
            age_minutes = int(
                (checked_at - latest["created"]).total_seconds() // 60)
        declared = receipt.get("latest_main_id")
        if declared is not None and declared != latest["id"]:
            errors.append("latest_main_id_mismatch_derived")
        expected_sha = receipt.get("expected_head_sha")
        if expected_sha is not None:
            if not isinstance(expected_sha, str) \
                    or not SHA.match(expected_sha):
                errors.append("expected_head_sha_bad")
            elif latest["sha"] is not None \
                    and expected_sha != latest["sha"]:
                failures.append("latest_commit_no_ci_run")
        candidates = _id_list(receipt.get("candidate_ids"),
                              "candidate_ids", errors)
        if candidates is not None and latest["id"] in candidates:
            errors.append("latest_main_in_candidates")
        raw_keep = receipt.get("keep_latest_main")
        if raw_keep is not None:
            keep = [raw_keep] if _int(raw_keep) else _id_list(
                raw_keep, "keep_latest_main", errors)
            if keep != [latest["id"]]:
                errors.append("keep_latest_main_mismatch_derived")
        if latest["conclusion"] == "cancelled":
            failures.append("latest_main_cancelled_no_newer")
        elif latest["status"] in ACTIVE:
            pending.append("latest_main_unsettled")
            if age_minutes is not None and age_minutes > 180:
                pending.append("latest_main_active_over_180_minutes")
        base["needs_red_step"] = latest["conclusion"] in RED
        base["latest_protected"] = (
            latest["conclusion"] != "cancelled"
            and "latest_main_in_candidates" not in errors
            and "keep_latest_main_mismatch_derived" not in errors)
    if len(active_ids) > 1:
        failures.append("multiple_active_main_runs")
    errors = sorted(set(errors))
    pending = sorted(set(pending))
    failures = sorted(set(failures))
    if errors:
        verdict = "invalid"
    elif failures:
        verdict = "fail"
    elif pending:
        verdict = "pending"
    else:
        verdict = "identified"
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                failures=failures, listed=len(rows),
                active_ids=sorted(active_ids),
                older_cancelled_count=older_cancelled,
                latest_age_minutes=age_minutes)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI latest main run check")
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
    return 0 if result["verdict"] == "identified" else 1


if __name__ == "__main__":
    raise SystemExit(main())
