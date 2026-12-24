#!/usr/bin/env python3
"""CI v* 发布线保护样本校验（图纸行:CI，只本地）。

承 CONCURRENCY-EFFICACY 判定 3 与 CI-RULING-CHECKLIST R6：v* 发布
分支不取消，须以全分支近轮窗口内的 v* 样本为证；窗口内无 v*
样本判待补，永不冒充「已证受保护」，窗口外 v* 轮须主席另取。
与 concurrency_check（workflow 文本与六项疗效）、keep_check
（保留集连续性）、candidate_check（逐轮分类资格）分工：本件专管
发布线样本本身——v* 识别口径（^v[0-9]，version-notes 类不误伤）、
样本内 v* 轮无 cancelled、窗口截断不下全量结论、installer-v*
发布标签线单独计数不冒充 v* 样本。样本校验过 != 已部署 !=
已授权 cancel != CI 全绿，本件永不判全绿、永不联网、永不
cancel。合成永不计，凭证字段整单拒绝且不回显值。

输入 JSON：{"checked_at": ISO带时区,
  "window_total": int,                // 可选，窗口声明总数
  "runs": [{"id": int, "branch": str, "status": str,
            "conclusion": str|null, "created_at": ISO带时区}],
  "declared_v_star_ids": [int],       // 可选，声明须与派生一致
  "synthetic": false, "price": null}
退出 0 样本证保护 / 1 不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
V_STAR = re.compile(r"^v[0-9]")
INSTALLER = re.compile(r"^installer-v[0-9]")
STATUSES = {"queued", "in_progress", "completed", "waiting",
            "requested", "pending"}
CONCLUSIONS = {"success", "failure", "cancelled", "skipped",
               "timed_out", "action_required", "neutral", "stale"}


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
            "release_protected": False, "v_star_sample": 0,
            "v_star_cancelled": 0, "installer_sample": 0}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_release"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending = [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        pending.append("checked_at_missing_or_naive")
    runs = receipt.get("runs")
    if not isinstance(runs, list):
        return dict(base, verdict="invalid", errors=["runs_must_be_list"])
    seen, v_ids, installer_ids = set(), [], []
    v_cancelled = []
    for row in runs:
        if not isinstance(row, dict) or not _int(row.get("id")):
            errors.append("run_row_bad")
            continue
        rid = row["id"]
        if rid in seen:
            errors.append("duplicate_run_id:%d" % rid)
        seen.add(rid)
        branch = row.get("branch")
        if not isinstance(branch, str) or not branch.strip():
            pending.append("branch_missing:%d" % rid)
            branch = ""
        status, conclusion = row.get("status"), row.get("conclusion")
        if status not in STATUSES:
            errors.append("bad_status:%d" % rid)
        if conclusion is not None and conclusion not in CONCLUSIONS:
            errors.append("bad_conclusion:%d" % rid)
        if status == "completed" and conclusion is None:
            errors.append("completed_without_conclusion:%d" % rid)
        if status != "completed" and conclusion is not None:
            errors.append("unfinished_with_conclusion:%d" % rid)
        created = _time(row.get("created_at"))
        if created is None:
            pending.append("created_at_missing_or_naive:%d" % rid)
        elif checked_at is not None and created > checked_at:
            errors.append("created_after_checked:%d" % rid)
        if V_STAR.match(branch):
            v_ids.append(rid)
            if conclusion == "cancelled":
                v_cancelled.append(rid)
        elif INSTALLER.match(branch):
            installer_ids.append(rid)
            if conclusion == "cancelled":
                errors.append("installer_release_cancelled:%d" % rid)
    if v_cancelled:
        errors.append("v_star_cancelled:%s"
                      % ",".join(str(i) for i in sorted(v_cancelled)))
    declared = receipt.get("declared_v_star_ids")
    if declared is not None:
        if not isinstance(declared, list) \
                or not all(_int(v) for v in declared):
            errors.append("declared_v_star_ids_must_be_int_list")
        elif sorted(declared) != sorted(v_ids) \
                or len(set(declared)) != len(declared):
            errors.append("declared_v_star_ids_mismatch")
    total = receipt.get("window_total")
    if total is not None:
        if not _int(total) or total < 0:
            errors.append("window_total_bad")
        elif total < len(runs):
            errors.append("window_total_less_than_listed")
        elif total > len(runs):
            pending.append("window_truncated_sample_only")
    if not v_ids:
        pending.append("no_v_star_sample_in_window")
    base.update(v_star_sample=len(v_ids),
                v_star_cancelled=len(v_cancelled),
                installer_sample=len(installer_ids))
    if errors:
        return dict(base, verdict="invalid", errors=errors, pending=pending)
    if pending:
        return dict(base, verdict="pending", errors=[], pending=pending)
    return dict(base, verdict="release_protected",
                release_protected=True, errors=[], pending=[])


def main(argv=None):
    parser = argparse.ArgumentParser(description="CI release check")
    parser.add_argument("receipt", nargs="?", help="receipt JSON path")
    args = parser.parse_args(argv)
    if not args.receipt:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.receipt).read_text())
    except (OSError, ValueError):
        print(json.dumps({"verdict": "unreadable", "ci_green": False,
                          "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "release_protected" else 1


if __name__ == "__main__":
    sys.exit(main())
