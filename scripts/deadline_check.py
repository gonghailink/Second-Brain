#!/usr/bin/env python3
"""CI 作业完成截止（deadline）回执校验（图纸行:CI，只本地）。

与 expire_check（排队 TTL 到期未开跑）、wait_check（等多久开跑）、
runtime_check（运行时长）分工：本件专管完成截止本身——每件
submitted_at + deadline_minutes 派生 original_deadline_at 须与声明
对版；延期（extension）须在原截止前批准、带理由、有效截止=
原截止+延期分钟，事后补延期判错（不许改截止洗掉逾期）；
outcome=met 须 finished_at<=有效截止；missed 须 finished_at>有效
截止并算逾期滞后；unfinished 而 checked_at 已过有效截止判
pending overdue 点名（已逾期未申报，不冒充 met）；unfinished
未过截止判 pending in_progress（未到判定点，不冒充 met）。
missed 率/件数/最大逾期滞后超声明上限判 pending 点名。
截止对版 != CI 全绿 != 已授权 cancel != 已授权扩容 != 已清仓，
永不联网、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "jobs": [{"id": str, "submitted_at": ISO带时区,
            "deadline_minutes": int>0,
            "original_deadline_at": ISO带时区,
            "extension_minutes": int>=0,
            "extension_approved_at": ISO带时区|null,
            "extension_reason": str|null,
            "effective_deadline_at": ISO带时区,
            "outcome": "met"|"missed"|"unfinished",
            "finished_at": ISO带时区|null}],
  "maximum_missed_ratio_pct": float,      // 可选
  "maximum_missed_count": int,            // 可选
  "maximum_overdue_lag_minutes": float,   // 可选
  "declared_total_count": int, "declared_met_count": int,
  "declared_missed_count": int,
  "declared_unfinished_count": int,
  "declared_missed_ratio_pct": float,
  "synthetic": false, "price": null}
退出 0 截止对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
OUTCOMES = {"met", "missed", "unfinished"}
MAX_DEADLINE_MINUTES = 43200  # 30 天硬顶
MAX_EXTENSION_MINUTES = 10080  # 延期 7 天硬顶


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
            and not isinstance(value, bool)
            and math.isfinite(value))


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "total_count": 0, "met_count": 0, "missed_count": 0,
           "unfinished_count": 0, "missed_ratio_pct": 0.0,
           "missed_ids": [], "overdue_ids": [],
           "max_overdue_lag_minutes": None,
           "ci_green": False, "cancel_authorized": False,
           "scaling_authorized": False, "price": None}
    if not isinstance(receipt, dict):
        errors.append("receipt_not_object")
        return out
    if _has_credential(receipt):
        errors.append("credential_field_present")
        return out
    if receipt.get("price") is not None:
        errors.append("price_not_null")
    if receipt.get("cancel_authorized") is True:
        errors.append("cancel_claimed_authorized")
    if receipt.get("scaling_authorized") is True:
        errors.append("scaling_claimed_authorized")
    if receipt.get("synthetic") is True:
        errors.append("synthetic_not_counted")
    elif receipt.get("synthetic") is not False:
        errors.append("synthetic_not_declared_false")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_invalid")
    max_ratio = receipt.get("maximum_missed_ratio_pct")
    if max_ratio is not None and (not _num(max_ratio)
                                  or not 0 <= max_ratio <= 100):
        errors.append("maximum_missed_ratio_pct_invalid")
        max_ratio = None
    max_count = receipt.get("maximum_missed_count")
    if max_count is not None and (not _int(max_count) or max_count < 0):
        errors.append("maximum_missed_count_invalid")
        max_count = None
    max_lag = receipt.get("maximum_overdue_lag_minutes")
    if max_lag is not None and (not _num(max_lag) or max_lag < 0):
        errors.append("maximum_overdue_lag_minutes_invalid")
        max_lag = None
    jobs_raw = receipt.get("jobs")
    if not isinstance(jobs_raw, list):
        errors.append("jobs_not_list")
        jobs_raw = []
    if not jobs_raw:
        pending.append("no_jobs_in_receipt")
    ids, missed_ids, overdue_ids, lags = [], [], [], []
    counts = {"met": 0, "missed": 0, "unfinished": 0}
    in_progress = False
    for i, job in enumerate(jobs_raw):
        tag = "job_%d" % i
        if not isinstance(job, dict):
            errors.append(tag + "_not_object")
            continue
        jid = job.get("id")
        if not isinstance(jid, str) or not jid.strip():
            errors.append(tag + "_id_invalid")
            continue
        tag = "job_" + jid
        ids.append(jid)
        submitted = _time(job.get("submitted_at"))
        if submitted is None:
            errors.append(tag + "_submitted_at_invalid")
        elif checked is not None and submitted > checked:
            errors.append(tag + "_submitted_in_future")
        deadline_min = job.get("deadline_minutes")
        if not _int(deadline_min) or not 1 <= deadline_min <= MAX_DEADLINE_MINUTES:
            errors.append(tag + "_deadline_minutes_invalid")
            deadline_min = None
        original = _time(job.get("original_deadline_at"))
        if original is None:
            errors.append(tag + "_original_deadline_at_invalid")
        elif submitted is not None and deadline_min is not None:
            derived = submitted + timedelta(minutes=deadline_min)
            if abs((original - derived).total_seconds()) > 1:
                errors.append(tag + "_original_deadline_at_mismatch")
        ext = job.get("extension_minutes")
        if not _int(ext) or not 0 <= ext <= MAX_EXTENSION_MINUTES:
            errors.append(tag + "_extension_minutes_invalid")
            ext = None
        approved = _time(job.get("extension_approved_at")) \
            if job.get("extension_approved_at") is not None else None
        if job.get("extension_approved_at") is not None and approved is None:
            errors.append(tag + "_extension_approved_at_invalid")
        reason = job.get("extension_reason")
        if ext:
            if approved is None:
                if job.get("extension_approved_at") is None:
                    errors.append(tag + "_extension_approved_at_missing")
            elif original is not None and approved >= original:
                errors.append(tag + "_extension_approved_after_deadline")
            if not isinstance(reason, str) or not reason.strip():
                errors.append(tag + "_extension_reason_missing")
        elif ext == 0:
            if approved is not None:
                errors.append(tag + "_extension_approved_without_extension")
            if reason is not None:
                errors.append(tag + "_extension_reason_without_extension")
        effective = _time(job.get("effective_deadline_at"))
        if effective is None:
            errors.append(tag + "_effective_deadline_at_invalid")
        elif original is not None and ext is not None:
            derived_eff = original + timedelta(minutes=ext)
            if abs((effective - derived_eff).total_seconds()) > 1:
                errors.append(tag + "_effective_deadline_at_mismatch")
        outcome = job.get("outcome")
        if outcome not in OUTCOMES:
            errors.append(tag + "_outcome_invalid")
            continue
        counts[outcome] += 1
        finished = _time(job.get("finished_at")) \
            if job.get("finished_at") is not None else None
        if job.get("finished_at") is not None and finished is None:
            errors.append(tag + "_finished_at_invalid")
        if outcome in ("met", "missed"):
            if finished is None:
                if job.get("finished_at") is None:
                    errors.append(tag + "_finished_at_missing")
            else:
                if submitted is not None and finished < submitted:
                    errors.append(tag + "_finished_before_submitted")
                if checked is not None and finished > checked:
                    errors.append(tag + "_finished_in_future")
                if effective is not None:
                    if outcome == "met" and finished > effective:
                        errors.append(tag + "_met_but_finished_after_deadline")
                    if outcome == "missed":
                        missed_ids.append(jid)
                        if finished <= effective:
                            errors.append(tag + "_missed_but_finished_by_deadline")
                        else:
                            lags.append(
                                (finished - effective).total_seconds() / 60.0)
        else:  # unfinished
            if finished is not None:
                errors.append(tag + "_unfinished_but_finished_at")
            if effective is not None and checked is not None:
                if checked > effective:
                    overdue_ids.append(jid)
                    lags.append((checked - effective).total_seconds() / 60.0)
                else:
                    in_progress = True
    if len(ids) != len(set(ids)):
        errors.append("duplicate_job_ids")
    total = len(set(ids))
    ratio = round(counts["missed"] / total * 100.0, 3) if total else 0.0
    out["total_count"] = total
    out["met_count"] = counts["met"]
    out["missed_count"] = counts["missed"]
    out["unfinished_count"] = counts["unfinished"]
    out["missed_ratio_pct"] = ratio
    out["missed_ids"] = sorted(missed_ids)
    out["overdue_ids"] = sorted(overdue_ids)
    out["max_overdue_lag_minutes"] = round(max(lags), 3) if lags else None
    if overdue_ids:
        pending.append("overdue_unfinished_not_declared_missed")
    if in_progress:
        pending.append("unfinished_before_deadline")
    if max_ratio is not None and ratio > max_ratio:
        pending.append("missed_ratio_above_maximum")
    if max_count is not None and counts["missed"] > max_count:
        pending.append("missed_count_above_maximum")
    if max_lag is not None and lags and max(lags) > max_lag:
        pending.append("overdue_lag_above_maximum")
    declared = [("declared_total_count", total),
                ("declared_met_count", counts["met"]),
                ("declared_missed_count", counts["missed"]),
                ("declared_unfinished_count", counts["unfinished"]),
                ("declared_missed_ratio_pct", ratio)]
    for key, derived in declared:
        if key not in receipt:
            errors.append(key + "_missing")
            continue
        val = receipt[key]
        if not _num(val) or abs(float(val) - float(derived)) > 0.001:
            errors.append(key + "_mismatch")
    if errors:
        out["verdict"] = "fail"
    elif pending:
        out["verdict"] = "pending"
    else:
        out["verdict"] = "pass"
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False, "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.path).read_text())
    except Exception:
        print(json.dumps({"verdict": "unreadable", "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pass" else 1


if __name__ == "__main__":
    sys.exit(main())
