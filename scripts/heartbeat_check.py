#!/usr/bin/env python3
"""CI 长 job 心跳/静默停摆声明校验（图纸行:CI，只本地）。

与 timeout_check（job 超时上限面）、queue_check（run 排队面）、
starve_check（饥饿面）分工：本件专管运行中长 job 的心跳面——
job 跑着却长时间无任何输出/心跳，是卡死还是在干活分不清，
静默越久越像烂尾；心跳间隔必须快于静默告警阈值，
心跳必须带进度内容（空心跳等于假活），静默必须有人被告警。
心跳声明对版 != job 真在推进 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "entries": [{"job": "build", "status": "running",
               "heartbeat_enabled": true,
               "heartbeat_interval_minutes": 5,
               "silence_threshold_minutes": 15,
               "last_heartbeat_at": ISO带时区,
               "expected_duration_minutes": 60,
               "emits_progress": true,
               "alert_on_silence": true}],
  "declared_entry_count": int, "declared_silent_count": int,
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
                     "heartbeat_token", "authorization",
                     "access_key", "session_token", "private_key"}
STATUSES = {"running", "queued", "completed", "failed"}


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
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "silent_count": None}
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
    checked_at = _time(receipt.get("checked_at"))
    if checked_at is None:
        errors.append("checked_at_invalid")
    wf = receipt.get("workflow")
    if not isinstance(wf, str) or not wf.endswith((".yml", ".yaml")):
        errors.append("workflow_invalid")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_heartbeat_entries")
    seen = set()
    silent = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        job = e.get("job")
        if not isinstance(job, str) or not job.strip():
            errors.append(p + "_job_invalid")
        elif job in seen:
            errors.append(p + "_duplicate_job_heartbeat")
        seen.add(job)
        status = e.get("status")
        if status not in STATUSES:
            errors.append(p + "_status_invalid")
        for flag in ("heartbeat_enabled", "emits_progress",
                     "alert_on_silence"):
            if not isinstance(e.get(flag), bool):
                errors.append(p + "_" + flag + "_not_bool")
        expected = e.get("expected_duration_minutes")
        if not _int(expected) or expected < 1:
            errors.append(p + "_expected_duration_invalid")
        elif expected > 360:
            pending.append(p + "_expected_exceeds_six_hour_job_cap")
        if e.get("heartbeat_enabled") is False:
            if _int(expected) and expected > 30:
                pending.append(p + "_long_job_without_heartbeat")
            else:
                pending.append(p + "_heartbeat_disabled_not_evidence")
        interval = e.get("heartbeat_interval_minutes")
        threshold = e.get("silence_threshold_minutes")
        if not _int(interval) or interval < 1 or interval > 60:
            errors.append(p + "_heartbeat_interval_invalid")
        elif interval > 15:
            pending.append(p + "_heartbeat_interval_too_coarse")
        if not _int(threshold) or threshold < 1 or threshold > 240:
            errors.append(p + "_silence_threshold_invalid")
        elif threshold < 5:
            pending.append(p + "_silence_threshold_false_alarm_risk")
        elif threshold > 60:
            pending.append(p + "_silence_detection_too_slow")
        if _int(interval) and _int(threshold) and interval >= threshold:
            errors.append(p + "_heartbeat_slower_than_silence_alarm")
        if e.get("emits_progress") is False:
            pending.append(p + "_heartbeat_without_progress_content")
        if e.get("alert_on_silence") is False:
            pending.append(p + "_silence_without_alert")
        last_raw = e.get("last_heartbeat_at")
        last = _time(last_raw)
        if status == "running":
            if last is None:
                errors.append(p + "_running_without_last_heartbeat")
            elif checked_at is not None:
                if last > checked_at:
                    errors.append(p + "_last_heartbeat_in_future")
                elif _int(threshold):
                    age_minutes = (checked_at - last).total_seconds() / 60
                    if age_minutes > threshold:
                        silent += 1
                        pending.append(p + "_silent_job_stalled_suspect")
                        if age_minutes > 2 * threshold:
                            pending.append(
                                p + "_silent_beyond_double_threshold")
        elif status == "queued":
            if last_raw is not None:
                errors.append(p + "_queued_job_claims_heartbeat")
        elif status in ("completed", "failed"):
            if last_raw is not None and last is None:
                errors.append(p + "_last_heartbeat_invalid")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_silent_count")) or \
            receipt.get("declared_silent_count") != silent:
        errors.append("declared_silent_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), silent_count=silent)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending", "mode": "dry-run-no-network",
                          "ci_green": False, "cancel_authorized": False,
                          "price": None, "pending": ["no_receipt"]}))
        return 1
    try:
        receipt = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "invalid", "ci_green": False,
                          "cancel_authorized": False, "price": None,
                          "errors": ["unreadable"], "pending": []}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
