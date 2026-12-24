#!/usr/bin/env python3
"""CI 排队作业过期回执校验（图纸行:CI，只本地）。

与 queue_check（队列快照自洽）、wait_check（等多久才开跑）、
carry_check（窗口结转，含 expired 件数对版）、starve_check
（同批饿死）分工：本件专管过期（expire）本身——每件作业
queued_at + ttl_minutes 派生 expires_at 须与声明逐字对版；
outcome=expired 须 expired_at>=expires_at（提前过期判错）、
未曾 started_at、带合法 reason；outcome=started 须
started_at<expires_at（到期后才开跑判错）；outcome=
still_queued 而 checked_at 已过 expires_at 判 pending
overdue 并点名（该过期未过期，不冒充已处置）。过期率/
过期件数超声明上限、过期检出滞后（expired_at-expires_at）
超声明上限判 pending 点名。过期对版 != CI 全绿 != 已授权
cancel != 已授权扩容 != 已清仓，永不联网、永不 cancel、
永不真过期任何作业。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "jobs": [{"id": str, "queued_at": ISO带时区,
            "ttl_minutes": int>0, "expires_at": ISO带时区,
            "outcome": "expired"|"started"|"still_queued",
            "expired_at": ISO带时区|null,
            "started_at": ISO带时区|null,
            "reason": "ttl_elapsed"|"queue_timeout"|null}],
  "maximum_expired_ratio_pct": float,    // 可选
  "maximum_expired_count": int,          // 可选
  "maximum_expiry_lag_minutes": float,   // 可选
  "declared_total_count": int, "declared_expired_count": int,
  "declared_started_count": int,
  "declared_still_queued_count": int,
  "declared_expired_ratio_pct": float,
  "synthetic": false, "price": null}
退出 0 过期对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime, timedelta
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
OUTCOMES = {"expired", "started", "still_queued"}
REASONS = {"ttl_elapsed", "queue_timeout"}
MAX_TTL_MINUTES = 43200  # 30 天硬顶，超此判 ttl 无效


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
           "total_count": 0, "expired_count": 0, "started_count": 0,
           "still_queued_count": 0, "expired_ratio_pct": 0.0,
           "expired_ids": [], "overdue_ids": [],
           "max_expiry_lag_minutes": None,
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
    max_ratio = receipt.get("maximum_expired_ratio_pct")
    if max_ratio is not None and (not _num(max_ratio)
                                  or not 0 <= max_ratio <= 100):
        errors.append("maximum_expired_ratio_pct_invalid")
        max_ratio = None
    max_count = receipt.get("maximum_expired_count")
    if max_count is not None and (not _int(max_count) or max_count < 0):
        errors.append("maximum_expired_count_invalid")
        max_count = None
    max_lag = receipt.get("maximum_expiry_lag_minutes")
    if max_lag is not None and (not _num(max_lag) or max_lag < 0):
        errors.append("maximum_expiry_lag_minutes_invalid")
        max_lag = None
    jobs_raw = receipt.get("jobs")
    if not isinstance(jobs_raw, list):
        errors.append("jobs_not_list")
        jobs_raw = []
    if not jobs_raw:
        pending.append("no_jobs_in_receipt")
    ids, expired_ids, overdue_ids, lags = [], [], [], []
    counts = {"expired": 0, "started": 0, "still_queued": 0}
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
        queued = _time(job.get("queued_at"))
        if queued is None:
            errors.append(tag + "_queued_at_invalid")
        elif checked is not None and queued > checked:
            errors.append(tag + "_queued_in_future")
        ttl = job.get("ttl_minutes")
        if not _int(ttl) or not 1 <= ttl <= MAX_TTL_MINUTES:
            errors.append(tag + "_ttl_minutes_invalid")
            ttl = None
        expires = _time(job.get("expires_at"))
        if expires is None:
            errors.append(tag + "_expires_at_invalid")
        elif queued is not None and ttl is not None:
            derived = queued + timedelta(minutes=ttl)
            if abs((expires - derived).total_seconds()) > 1:
                errors.append(tag + "_expires_at_mismatch")
        outcome = job.get("outcome")
        if outcome not in OUTCOMES:
            errors.append(tag + "_outcome_invalid")
            continue
        counts[outcome] += 1
        started = _time(job.get("started_at")) \
            if job.get("started_at") is not None else None
        if job.get("started_at") is not None and started is None:
            errors.append(tag + "_started_at_invalid")
        expired_at = _time(job.get("expired_at")) \
            if job.get("expired_at") is not None else None
        if job.get("expired_at") is not None and expired_at is None:
            errors.append(tag + "_expired_at_invalid")
        reason = job.get("reason")
        if outcome == "expired":
            expired_ids.append(jid)
            if started is not None:
                errors.append(tag + "_expired_but_started")
            if expired_at is None:
                if job.get("expired_at") is None:
                    errors.append(tag + "_expired_at_missing")
            else:
                if expires is not None and expired_at < expires:
                    errors.append(tag + "_premature_expiry")
                if checked is not None and expired_at > checked:
                    errors.append(tag + "_expired_in_future")
                if expires is not None and expired_at >= expires:
                    lags.append(
                        (expired_at - expires).total_seconds() / 60.0)
            if reason not in REASONS:
                errors.append(tag + "_reason_invalid")
        elif outcome == "started":
            if expired_at is not None:
                errors.append(tag + "_started_but_expired_at")
            if reason is not None:
                errors.append(tag + "_started_but_reason")
            if started is None:
                if job.get("started_at") is None:
                    errors.append(tag + "_started_at_missing")
            else:
                if queued is not None and started < queued:
                    errors.append(tag + "_started_before_queued")
                if expires is not None and started >= expires:
                    errors.append(tag + "_started_after_expiry")
                if checked is not None and started > checked:
                    errors.append(tag + "_started_in_future")
        else:  # still_queued
            if started is not None:
                errors.append(tag + "_still_queued_but_started")
            if expired_at is not None:
                errors.append(tag + "_still_queued_but_expired_at")
            if reason is not None:
                errors.append(tag + "_still_queued_but_reason")
            if (expires is not None and checked is not None
                    and checked >= expires):
                overdue_ids.append(jid)
    if len(ids) != len(set(ids)):
        errors.append("duplicate_job_ids")
    total = len(set(ids))
    ratio = round(counts["expired"] / total * 100.0, 3) if total else 0.0
    out["total_count"] = total
    out["expired_count"] = counts["expired"]
    out["started_count"] = counts["started"]
    out["still_queued_count"] = counts["still_queued"]
    out["expired_ratio_pct"] = ratio
    out["expired_ids"] = sorted(expired_ids)
    out["overdue_ids"] = sorted(overdue_ids)
    out["max_expiry_lag_minutes"] = round(max(lags), 3) if lags else None
    if overdue_ids:
        pending.append("overdue_still_queued_not_expired")
    if max_ratio is not None and ratio > max_ratio:
        pending.append("expired_ratio_above_maximum")
    if max_count is not None and counts["expired"] > max_count:
        pending.append("expired_count_above_maximum")
    if (max_lag is not None and lags and max(lags) > max_lag):
        pending.append("expiry_lag_above_maximum")
    declared = [("declared_total_count", total),
                ("declared_expired_count", counts["expired"]),
                ("declared_started_count", counts["started"]),
                ("declared_still_queued_count", counts["still_queued"]),
                ("declared_expired_ratio_pct", ratio)]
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
