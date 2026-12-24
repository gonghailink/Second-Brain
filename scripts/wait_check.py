#!/usr/bin/env python3
"""CI 单轮等待时长校验（图纸行:CI，只本地）。

与 queue_check（队列快照多轮）、alarm_check（排队年龄报警）、
run_check（单个 run 回执）、job_check（单个 job 回执）分工：
本件专管单个 run「等了多久才开跑」这一段——created_at 到
run_started_at 的等待派生、仍在等时以 checked_at 为终点、
排队中被取消时以 updated_at 为终点且不冒充已开跑、首个 job
开跑时刻与 run 开跑互证、等待占总时长比例、声明等待分钟/
分档/仍在等与派生对版。分档与 alarm 同口径：>60min pending、
>180min starved。等待短 != CI 全绿 != 已授权 cancel != 已处置，
永不联网、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "run_id": int, "head_sha": "40hex小写",
  "status": "queued|waiting|pending|requested|in_progress|completed",
  "conclusion": null|str, "created_at": ISO,
  "run_started_at": ISO|null, "updated_at": ISO|null,
  "jobs": [{"name": str, "status": str,
            "started_at": ISO|null, "completed_at": ISO|null}],
  "declared_wait_minutes": int, "declared_wait_band":
    "normal|warn|starved", "declared_still_waiting": bool,
  "declared_first_job_wait_minutes": int,
  "declared_wait_share_percent": int,
  "synthetic": false, "price": null}
退出 0 已开跑且等待未久 / 1 不过·久等·待补 / 2 读不了。
price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

QUEUED_STATES = {"queued", "waiting", "pending", "requested"}
KNOWN_STATES = QUEUED_STATES | {"in_progress", "completed"}
STARVE_MINUTES = 180
WAIT_MINUTES = 60
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}


def _time(value):
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo is not None else None


def _has_credential(obj):
    if isinstance(obj, dict):
        if CREDENTIAL_FIELDS & set(obj):
            return True
        return any(_has_credential(v) for v in obj.values())
    if isinstance(obj, list):
        return any(_has_credential(v) for v in obj)
    return False


def _band(minutes):
    if minutes > STARVE_MINUTES:
        return "starved"
    if minutes > WAIT_MINUTES:
        return "warn"
    return "normal"


def check(receipt):
    base = {"ci_green": False, "cancel_authorized": False, "price": None}
    if not isinstance(receipt, dict):
        return dict(base, verdict="invalid", errors=["receipt_not_object"])
    if _has_credential(receipt):
        return dict(base, verdict="invalid",
                    errors=["credential_field_rejected"])
    if receipt.get("price") is not None:
        return dict(base, verdict="invalid", errors=["price_must_be_null"])
    if receipt.get("synthetic"):
        return dict(base, verdict="synthetic_not_counted", errors=[])
    errors, pending = [], []
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_missing_or_no_timezone")
    if receipt.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_not_ci_yml")
    run_id = receipt.get("run_id")
    if not isinstance(run_id, int) or isinstance(run_id, bool) \
            or run_id <= 0:
        errors.append("run_id_invalid")
    sha = receipt.get("head_sha")
    if sha is not None and not (isinstance(sha, str) and SHA_RE.match(sha)):
        errors.append("head_sha_not_40hex_lower")
    status = receipt.get("status")
    if status not in KNOWN_STATES:
        errors.append("status_unknown")
    conclusion = receipt.get("conclusion")
    created = _time(receipt.get("created_at"))
    if created is None:
        errors.append("created_at_missing_or_no_timezone")
    started_raw = receipt.get("run_started_at")
    started = _time(started_raw)
    if started_raw is not None and started is None:
        errors.append("run_started_at_no_timezone")
    updated_raw = receipt.get("updated_at")
    updated = _time(updated_raw)
    if updated_raw is not None and updated is None:
        errors.append("updated_at_no_timezone")
    for label, dt in (("created", created), ("started", started),
                      ("updated", updated)):
        if dt is not None and checked is not None and dt > checked:
            errors.append(f"{label}_after_checked_at")
    if created is not None and started is not None and started < created:
        errors.append("started_before_created")
    if started is not None and updated is not None and updated < started:
        errors.append("updated_before_started")
    if created is not None and updated is not None and updated < created:
        errors.append("updated_before_created")

    still_waiting = status in QUEUED_STATES
    cancelled_waiting = False
    wait_end = None
    if still_waiting:
        if started is not None:
            errors.append("queued_but_run_started_present")
        if conclusion is not None:
            errors.append("queued_but_conclusion_present")
        wait_end = checked
    elif status == "in_progress":
        if started is None:
            errors.append("in_progress_without_run_started_at")
        if conclusion is not None:
            errors.append("in_progress_but_conclusion_present")
        wait_end = started
    elif status == "completed":
        if conclusion is None:
            errors.append("completed_without_conclusion")
        if started is None:
            # 排队中被取消：等待终点是 updated，不冒充已开跑
            if conclusion == "cancelled" and updated is not None:
                cancelled_waiting = True
                wait_end = updated
            else:
                errors.append("completed_without_run_started_at")
        else:
            wait_end = started
    wait_minutes = None
    if created is not None and wait_end is not None:
        wait_minutes = int((wait_end - created).total_seconds() // 60)
        if wait_minutes < 0:
            errors.append("wait_negative")
            wait_minutes = None
    band = _band(wait_minutes) if wait_minutes is not None else None

    jobs = receipt.get("jobs") or []
    if not isinstance(jobs, list):
        errors.append("jobs_not_list")
        jobs = []
    seen_names, first_job_started = set(), None
    for i, job in enumerate(jobs):
        if not isinstance(job, dict):
            errors.append(f"job_{i}_not_object")
            continue
        name = job.get("name")
        if not isinstance(name, str) or not name.strip():
            errors.append(f"job_{i}_name_missing")
        elif name in seen_names:
            errors.append(f"duplicate_job_name_{name}")
        else:
            seen_names.add(name)
        jstarted_raw = job.get("started_at")
        jstarted = _time(jstarted_raw)
        if jstarted_raw is not None and jstarted is None:
            errors.append(f"job_{i}_started_at_no_timezone")
        if jstarted is not None:
            if created is not None and jstarted < created:
                errors.append(f"job_{i}_started_before_run_created")
            if still_waiting:
                errors.append(f"job_{i}_started_while_run_queued")
            if started is not None and jstarted < started:
                errors.append(f"job_{i}_started_before_run_started")
            if checked is not None and jstarted > checked:
                errors.append(f"job_{i}_started_after_checked_at")
            if first_job_started is None or jstarted < first_job_started:
                first_job_started = jstarted
    first_job_wait = None
    if created is not None and first_job_started is not None:
        first_job_wait = int((first_job_started - created)
                             .total_seconds() // 60)
        if wait_minutes is not None and first_job_wait < wait_minutes:
            errors.append("first_job_wait_less_than_run_wait")

    wait_share = None
    if status == "completed" and created is not None \
            and updated is not None and wait_minutes is not None:
        total_seconds = (updated - created).total_seconds()
        if total_seconds > 0:
            wait_share = round(wait_minutes * 60 / total_seconds * 100)

    declared = receipt.get("declared_wait_minutes")
    if declared is not None:
        if wait_minutes is None or not isinstance(declared, int) \
                or isinstance(declared, bool) \
                or abs(declared - wait_minutes) > 1:
            errors.append("declared_wait_minutes_mismatch")
    declared = receipt.get("declared_wait_band")
    if declared is not None and declared != band:
        errors.append("declared_wait_band_mismatch")
    declared = receipt.get("declared_still_waiting")
    if declared is not None and declared is not still_waiting:
        errors.append("declared_still_waiting_mismatch")
    declared = receipt.get("declared_first_job_wait_minutes")
    if declared is not None:
        if first_job_wait is None or not isinstance(declared, int) \
                or isinstance(declared, bool) \
                or abs(declared - first_job_wait) > 1:
            errors.append("declared_first_job_wait_minutes_mismatch")
    declared = receipt.get("declared_wait_share_percent")
    if declared is not None:
        if wait_share is None or not isinstance(declared, int) \
                or isinstance(declared, bool) \
                or abs(declared - wait_share) > 1:
            errors.append("declared_wait_share_percent_mismatch")

    if still_waiting:
        pending.append("still_waiting_not_started")
    result = dict(base, run_id=run_id, status=status,
                  still_waiting=still_waiting,
                  cancelled_waiting=cancelled_waiting,
                  wait_minutes=wait_minutes, wait_band=band,
                  first_job_wait_minutes=first_job_wait,
                  wait_share_percent=wait_share,
                  errors=errors, pending=pending)
    if errors:
        result["verdict"] = "invalid"
    elif cancelled_waiting:
        result["verdict"] = "cancelled_waiting"
    elif band == "starved":
        result["verdict"] = "starved"
    elif pending or band == "warn":
        result["verdict"] = "pending"
    else:
        result["verdict"] = "ok"
    return result


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 单轮等待时长校验（只本地）")
    ap.add_argument("--fixture", help="单轮等待回执 JSON 路径")
    args = ap.parse_args(argv)
    if not args.fixture:
        print(json.dumps({"mode": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False, "price": None},
                         ensure_ascii=False))
        return 0
    try:
        receipt = json.loads(Path(args.fixture).read_text())
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc),
                          "ci_green": False, "price": None},
                         ensure_ascii=False))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
