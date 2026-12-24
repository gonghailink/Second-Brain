#!/usr/bin/env python3
"""CI flaky 测试隔离（quarantine）登记校验（图纸行:CI，只本地）。

与 attempt_check（run 重跑尝试面）、rerun_check（重跑政策面）
分工：本件专管 flaky 测试隔离登记面——隔离本身合法，烂尾在
无主、无工单、无期限、隔离后根本不跑、甚至冒充通过计数，
真红就被藏进隔离区没人管。
quarantine 登记对版 != flaky 已治 != CI 全绿 != 已授权 cancel，
永不联网。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "total_test_count": int,
  "entries": [{"test_id": "test_login", "suite": "unit",
               "status": "quarantined|active|retired",
               "owner": "seat-name", "issue_ref": "#123",
               "reason": "flaky on macos runner",
               "quarantined_at": ISO带时区, "expires_at": ISO带时区,
               "runs_in_quarantine_lane": true,
               "counts_toward_pass": false,
               "failure_rate_pct": 12.5}],
  "declared_entry_count": int, "declared_quarantined_count": int,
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
                     "quarantine_token", "authorization",
                     "access_key", "session_token", "private_key"}
STATUSES = {"quarantined", "active", "retired"}
MAX_QUARANTINE_DAYS = 30
MAX_QUARANTINE_RATIO = 0.05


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


def _text(value):
    return isinstance(value, str) and bool(value.strip())


def _has_credential(obj):
    if isinstance(obj, dict):
        return bool(CREDENTIAL_FIELDS & set(obj)) or any(
            _has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None,
            "entry_count": None, "quarantined_count": None}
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
    total = receipt.get("total_test_count")
    if not _int(total) or total < 1:
        errors.append("total_test_count_invalid")
        total = None
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"], pending=pending)
    if not entries:
        pending.append("no_quarantine_entries")
    seen = set()
    quarantined = 0
    for i, e in enumerate(entries):
        p = f"entry[{i}]"
        if not isinstance(e, dict):
            errors.append(p + "_not_object")
            continue
        test_id = e.get("test_id")
        if not _text(test_id):
            errors.append(p + "_test_id_invalid")
        elif test_id in seen:
            errors.append(p + "_duplicate_test_id")
        else:
            seen.add(test_id)
        if not _text(e.get("suite")):
            errors.append(p + "_suite_invalid")
        status = e.get("status")
        if status not in STATUSES:
            errors.append(p + "_status_invalid")
        rate = e.get("failure_rate_pct")
        if rate is not None and (not _num(rate) or not 0 <= rate <= 100):
            errors.append(p + "_failure_rate_pct_invalid")
            rate = None
        if status == "quarantined":
            quarantined += 1
            # an isolated test counted as passing is fake green
            if e.get("counts_toward_pass") is not False:
                errors.append(p + "_quarantined_counts_toward_pass")
            if not _text(e.get("owner")):
                pending.append(p + "_quarantine_without_owner")
            if not _text(e.get("issue_ref")):
                pending.append(p + "_quarantine_without_issue_ref")
            if not _text(e.get("reason")):
                pending.append(p + "_quarantine_without_reason")
            # isolated and never run again: the red is simply hidden
            if e.get("runs_in_quarantine_lane") is not True:
                pending.append(p + "_quarantined_not_running_hidden")
            start = _time(e.get("quarantined_at"))
            expiry = _time(e.get("expires_at"))
            if start is None:
                pending.append(p + "_quarantined_at_missing_or_invalid")
            elif checked_at is not None and start > checked_at:
                errors.append(p + "_quarantined_at_in_future")
            if expiry is None:
                pending.append(p + "_quarantine_without_expiry")
            else:
                if start is not None and expiry <= start:
                    errors.append(p + "_expiry_not_after_quarantined_at")
                if checked_at is not None and expiry <= checked_at:
                    pending.append(p + "_quarantine_expired_still_isolated")
                if start is not None and (expiry - start).days \
                        > MAX_QUARANTINE_DAYS:
                    pending.append(p + "_quarantine_over_30d_long_tail")
            if rate is not None and rate == 0:
                pending.append(p + "_quarantined_but_zero_failure_stale")
            if rate is not None and rate > 50:
                pending.append(p + "_failure_rate_over_50pct_severe")
        elif status == "active":
            if not isinstance(e.get("counts_toward_pass"), bool):
                errors.append(p + "_counts_toward_pass_not_bool")
            if e.get("expires_at") is not None:
                pending.append(p + "_active_with_expiry_stale_record")
        elif status == "retired":
            if not _text(e.get("reason")):
                errors.append(p + "_retired_without_reason")
            if e.get("counts_toward_pass"):
                errors.append(p + "_retired_counts_toward_pass")
    if total is not None:
        if quarantined > total:
            errors.append("quarantined_exceeds_total_test_count")
        elif total and quarantined / total > MAX_QUARANTINE_RATIO:
            pending.append("quarantine_ratio_over_5pct_suite_rotting")
    if not _int(receipt.get("declared_entry_count")) or \
            receipt.get("declared_entry_count") != len(entries):
        errors.append("declared_entry_count_mismatch")
    if not _int(receipt.get("declared_quarantined_count")) or \
            receipt.get("declared_quarantined_count") != quarantined:
        errors.append("declared_quarantined_count_mismatch")
    verdict = "invalid" if errors else ("pending" if pending else "ok")
    return dict(base, verdict=verdict, errors=errors, pending=pending,
                entry_count=len(entries), quarantined_count=quarantined)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "pending",
                          "mode": "dry-run-no-network",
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
