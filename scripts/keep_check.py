#!/usr/bin/env python3
"""CI 保留集(keep set)连续性校验（图纸行:CI，只本地）。

承主席令 2026-12-24 17:08 与 REFETCH-RESULT-REVIEW-TEMPLATE 分类口径，
与 refetch_check（复取总量对平/呈核/cancel 令）、candidate_check
（逐轮分类资格）分工：本件专管保留集本身——最新 main 恰一轮且
对版、v* 全保留不漏、keep_other 逐轮写因并带复核时点、保留集
与候选集不重叠、跨快照保留不静默消失（上一快照保留且仍 queued
的轮次，本快照不在保留集须逐轮登记释放原因）。保留校验过 !=
候选已呈核 != 已授权 cancel != 已处置 != CI 全绿，本件永不判
全绿、永不联网、永不 cancel、永不释放任何轮次。合成永不计，
凭证字段整单拒绝且不回显值。

输入 JSON：{"checked_at": ISO带时区, "latest_main_id": int,
  "queued_ids": [int],
  "keep_latest_main": int|[int], "keep_v_star_ids": [int],
  "all_v_star_ids": [int],            // 可选，声明须全保留
  "keep_other": [{"id": int, "reason": str, "recheck_at": ISO带时区}],
  "candidate_ids": [int],
  "previous_keep_ids": [int],         // 可选，上一快照保留集
  "released": [{"id": int, "reason": str}],  // 可选，释放登记
  "declared_keep_count": int,         // 可选，声明须与派生一致
  "synthetic": false, "price": null}
退出 0 保留集就绪 / 1 不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}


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
        return []
    if not isinstance(value, list) or not all(_int(v) for v in value):
        errors.append(name + "_must_be_int_list")
        return []
    if len(set(value)) != len(value):
        errors.append(name + "_duplicate_ids")
    return list(value)


def check(receipt):
    base = {"ci_green": False, "price": None, "cancel_authorized": False,
            "keep_ready": False, "keep_count": 0}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_keep"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    errors, pending = [], []
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        pending.append("checked_at_missing_or_naive")
    queued = _id_list(receipt.get("queued_ids"), "queued_ids", errors)
    queued_set = set(queued)
    candidates = _id_list(receipt.get("candidate_ids"), "candidate_ids",
                          errors)
    # 最新 main：恰一轮且与 latest_main_id 对版
    raw_latest = receipt.get("keep_latest_main")
    if _int(raw_latest):
        keep_latest = [raw_latest]
    else:
        keep_latest = _id_list(raw_latest, "keep_latest_main", errors)
    latest_main_id = receipt.get("latest_main_id")
    if not _int(latest_main_id):
        pending.append("latest_main_id_missing")
    elif keep_latest != [latest_main_id]:
        errors.append("keep_latest_main_must_be_exactly_latest")
    # v* 全保留
    keep_v = _id_list(receipt.get("keep_v_star_ids"), "keep_v_star_ids",
                      errors)
    if receipt.get("all_v_star_ids") is not None:
        all_v = _id_list(receipt.get("all_v_star_ids"), "all_v_star_ids",
                         errors)
        if set(all_v) - set(keep_v):
            errors.append("v_star_not_fully_kept")
        if set(keep_v) - set(all_v):
            errors.append("keep_v_star_not_in_all_v_star")
    # keep_other 逐轮写因 + 复核时点未过期
    keep_other_ids = []
    raw_other = receipt.get("keep_other") or []
    if not isinstance(raw_other, list):
        errors.append("keep_other_must_be_list")
        raw_other = []
    for row in raw_other:
        if not isinstance(row, dict) or not _int(row.get("id")):
            errors.append("keep_other_row_bad")
            continue
        keep_other_ids.append(row["id"])
        if not isinstance(row.get("reason"), str) \
                or not row["reason"].strip():
            errors.append("keep_other_reason_missing:%d" % row["id"])
        recheck = _time(row.get("recheck_at"))
        if recheck is None:
            pending.append("keep_other_recheck_missing:%d" % row["id"])
        elif checked_at is not None and recheck <= checked_at:
            errors.append("keep_other_recheck_expired:%d" % row["id"])
    if len(set(keep_other_ids)) != len(keep_other_ids):
        errors.append("keep_other_duplicate_ids")
    keep_all = keep_latest + keep_v + keep_other_ids
    if len(set(keep_all)) != len(keep_all):
        errors.append("keep_groups_overlap")
    keep_set = set(keep_all)
    if keep_set & set(candidates):
        errors.append("keep_candidate_overlap")
    if queued_set and not keep_set <= queued_set:
        errors.append("keep_id_not_queued")
    declared = receipt.get("declared_keep_count")
    if declared is not None and declared != len(keep_set):
        errors.append("declared_keep_count_mismatch")
    # 跨快照连续性：旧保留仍 queued 却消失，须登记释放原因
    released_ids = []
    raw_released = receipt.get("released") or []
    if not isinstance(raw_released, list):
        errors.append("released_must_be_list")
        raw_released = []
    for row in raw_released:
        if not isinstance(row, dict) or not _int(row.get("id")):
            errors.append("released_row_bad")
            continue
        released_ids.append(row["id"])
        if not isinstance(row.get("reason"), str) \
                or not row["reason"].strip():
            errors.append("released_reason_missing:%d" % row["id"])
    if set(released_ids) & keep_set:
        errors.append("released_still_kept")
    if receipt.get("previous_keep_ids") is not None:
        previous = _id_list(receipt.get("previous_keep_ids"),
                            "previous_keep_ids", errors)
        silent = [i for i in previous
                  if i in queued_set and i not in keep_set
                  and i not in set(released_ids)]
        if silent:
            errors.append("previous_keep_silently_dropped:%s"
                          % ",".join(str(i) for i in sorted(silent)))
    base["keep_count"] = len(keep_set)
    if errors:
        return dict(base, verdict="invalid", errors=errors, pending=pending)
    if pending:
        return dict(base, verdict="pending", errors=[], pending=pending)
    return dict(base, verdict="keep_ready", keep_ready=True, errors=[],
                pending=[])


def main(argv=None):
    parser = argparse.ArgumentParser(description="CI keep set check")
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
    return 0 if result["verdict"] == "keep_ready" else 1


if __name__ == "__main__":
    sys.exit(main())
