#!/usr/bin/env python3
"""CI 排队报警回执校验（图纸行:CI，只本地）。

承 QUEUED-FIRST-CHECK：排队 >60 分钟 WARN（::warning）、>180 分钟
ALERT（::error，文案带 run id + cancel 须主席令）；报警恒 exit 0，
ALERT 再多也只登记上报、处置归主席；连续三天有 ALERT 升乙呈核。
截断时 WARN/ALERT 只是下界，判待补不冒充全量。报警校验过
!= 已处置 != CI 全绿，本件永不判全绿。合成回执永不计。

输入 JSON：{"fetched_at": ISO, "queued_total": int, "truncated": bool,
  "warn_minutes": 60, "alert_minutes": 180, "exit_code": 0,
  "rows": [{"id": int, "branch": str, "sha": str, "minutes": int,
            "level": "ok|WARN|ALERT"}],
  "annotations": ["::warning title=CI queued::run <id> ...", ...],
  "alert_days_consecutive": int, "disposition_trace": false,
  "cancel_authorized": false, "synthetic": false}
退出 0 报警回执过 / 1 不过或待补 / 2 读不了。price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

WARN_MINUTES = 60
ALERT_MINUTES = 180
ESCALATE_DAYS = 3
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token"}
WARN_RE = re.compile(r"^::warning title=CI queued::run (\d+) \(.+\) queued (\d+)m$")
ALERT_RE = re.compile(r"^::error title=CI queued too long::run (\d+) \(.+\) queued (\d+)m")


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def level_for(minutes):
    if minutes > ALERT_MINUTES:
        return "ALERT"
    if minutes > WARN_MINUTES:
        return "WARN"
    return "ok"


def check(receipt):
    base = {"ci_green": False, "price": None, "escalate": False}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if CREDENTIAL_FIELDS & set(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted",
                    errors=["synthetic_receipt_not_alarm"])
    errors, pending = [], []
    if _time(receipt.get("fetched_at")) is None:
        pending.append("fetched_at_missing_or_naive")
    if receipt.get("warn_minutes", WARN_MINUTES) != WARN_MINUTES:
        errors.append("warn_threshold_drift")
    if receipt.get("alert_minutes", ALERT_MINUTES) != ALERT_MINUTES:
        errors.append("alert_threshold_drift")
    if receipt.get("exit_code", 0) != 0:
        errors.append("alarm_must_exit_zero")
    if receipt.get("disposition_trace") and not receipt.get("cancel_authorized"):
        errors.append("disposition_without_chair_order")
    rows = receipt.get("rows")
    if not isinstance(rows, list):
        pending.append("rows_missing")
        rows = []
    counts = {"ok": 0, "WARN": 0, "ALERT": 0}
    seen_ids = set()
    for row in rows:
        if not isinstance(row, dict):
            errors.append("row_not_object")
            continue
        rid, minutes = row.get("id"), row.get("minutes")
        if not isinstance(rid, int) or isinstance(rid, bool):
            errors.append("row_id_bad")
            continue
        if rid in seen_ids:
            errors.append("duplicate_run_%d" % rid)
        seen_ids.add(rid)
        if not isinstance(minutes, int) or isinstance(minutes, bool) or minutes < 0:
            errors.append("row_minutes_bad_%d" % rid)
            continue
        want = level_for(minutes)
        if row.get("level") != want:
            errors.append("level_mismatch_%d" % rid)
        counts[want] += 1
    total = receipt.get("queued_total")
    if not isinstance(total, int) or isinstance(total, bool) or total < 0:
        pending.append("queued_total_missing")
    elif total < len(rows):
        errors.append("total_less_than_rows")
    truncated = bool(receipt.get("truncated")) or (
        isinstance(total, int) and total > len(rows))
    if truncated:
        pending.append("truncated_counts_are_lower_bounds")
    annotations = receipt.get("annotations")
    if not isinstance(annotations, list):
        pending.append("annotations_missing")
        annotations = []
    warn_ids, alert_ids = set(), set()
    for text in annotations:
        if not isinstance(text, str):
            errors.append("annotation_not_text")
            continue
        m = WARN_RE.match(text)
        if m:
            warn_ids.add(int(m.group(1)))
            continue
        m = ALERT_RE.match(text)
        if m:
            alert_ids.add(int(m.group(1)))
            if "cancel" not in text or "主席" not in text:
                errors.append("alert_missing_cancel_chair_wording")
            continue
        errors.append("annotation_format_bad")
    row_warn = {r["id"] for r in rows if isinstance(r, dict)
                and isinstance(r.get("minutes"), int)
                and level_for(r["minutes"]) == "WARN"}
    row_alert = {r["id"] for r in rows if isinstance(r, dict)
                 and isinstance(r.get("minutes"), int)
                 and level_for(r["minutes"]) == "ALERT"}
    if not truncated:
        if warn_ids != row_warn:
            errors.append("warn_annotations_mismatch")
        if alert_ids != row_alert:
            errors.append("alert_annotations_mismatch")
    days = receipt.get("alert_days_consecutive")
    escalate = False
    if counts["ALERT"]:
        if not isinstance(days, int) or isinstance(days, bool) or days < 1:
            pending.append("alert_days_missing")
        elif days >= ESCALATE_DAYS:
            escalate = True
    verdict = "invalid" if errors else ("pending" if pending else "pass")
    return dict(base, verdict=verdict, counts=counts, escalate=escalate,
                errors=errors, pending=pending)


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI alarm receipt check")
    ap.add_argument("--fixture", help="receipt JSON path; omit = dry run")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network", "ci_green": False,
                          "warn_minutes": WARN_MINUTES,
                          "alert_minutes": ALERT_MINUTES, "price": None}))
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
