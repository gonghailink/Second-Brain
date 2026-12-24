#!/usr/bin/env python3
"""CI 同一 run 多次 attempt（重跑）链校验（图纸行:CI，只本地）。

与 run_check（单个 run 回执）、sha_check（提交链覆盖）、
main_check（最新 main 一轮）分工：本件专管同一 run_id 的
多次 attempt 是否自洽——attempt 编号 1..n 连续不重不缺、
各 attempt 同 run_id/head_sha/head_branch/workflow、时序
不重叠且后一次不早于前一次完成、重跑前一次须已完成
（active 时重跑判错）、最新 attempt 决定当前态、旧 attempt
红而新 attempt 绿明标 flaky 不冒充一次过、旧绿新红不得
拿旧绿冒充当前过。attempt 链完整 != CI 全绿 != 已授权
cancel != 已处置，永不联网、永不 cancel。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "run_id": int, "head_sha": "40hex小写",
  "attempts": [{"run_attempt": int, "status": str,
                "conclusion": str|null,
                "created_at": ISO, "run_started_at": ISO,
                "updated_at": ISO,
                "head_sha": "40hex",          // 可选须对版
                "head_branch": "main"}],      // 可选须一致
  "declared_latest_attempt": int,             // 可选须对版
  "declared_latest_conclusion": str,          // 可选须对版
  "synthetic": false, "price": null}
退出 0 最新 attempt success 且无 flaky / 1 不过·失败·待补
/ 2 读不了。price=null。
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
               "timed_out", "action_required", "neutral", "stale",
               "startup_failure"}
RED = {"failure", "timed_out", "startup_failure"}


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


def check(payload):
    errors, pending = [], []
    if not isinstance(payload, dict):
        return {"verdict": "invalid", "errors": ["payload_not_object"],
                "pending": [], "ci_green": False,
                "cancel_authorized": False}
    if _has_credential(payload):
        errors.append("credential_field_present")
    if payload.get("price") is not None:
        errors.append("price_not_null")
    if payload.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": errors, "pending": pending,
                "ci_green": False, "cancel_authorized": False}
    checked = _time(payload.get("checked_at"))
    if checked is None:
        errors.append("checked_at_missing_or_no_tz")
    if payload.get("workflow", "ci.yml") != "ci.yml":
        errors.append("workflow_not_ci_yml")
    run_id = payload.get("run_id")
    if not _int(run_id) or run_id <= 0:
        errors.append("run_id_bad")
    head_sha = payload.get("head_sha")
    if not isinstance(head_sha, str) or not SHA.match(head_sha):
        errors.append("head_sha_bad")
    attempts = payload.get("attempts")
    if not isinstance(attempts, list) or not attempts:
        errors.append("attempts_missing")
        attempts = []
    seen, rows = set(), []
    for a in attempts:
        if not isinstance(a, dict):
            errors.append("attempt_not_object")
            continue
        n = a.get("run_attempt")
        if not _int(n) or n <= 0:
            errors.append("attempt_number_bad")
            continue
        if n in seen:
            errors.append("attempt_duplicate:%d" % n)
        seen.add(n)
        if a.get("head_sha") is not None and a["head_sha"] != head_sha:
            errors.append("attempt_head_sha_mismatch:%d" % n)
        status, concl = a.get("status"), a.get("conclusion")
        if status in ACTIVE:
            if concl is not None:
                errors.append("attempt_active_with_conclusion:%d" % n)
        elif status == "completed":
            if concl not in CONCLUSIONS:
                errors.append("attempt_completed_bad_conclusion:%d" % n)
        else:
            errors.append("attempt_status_bad:%d" % n)
        created = _time(a.get("created_at"))
        started = _time(a.get("run_started_at"))
        updated = _time(a.get("updated_at"))
        for label, dt in (("created", created), ("started", started),
                          ("updated", updated)):
            if dt is None:
                errors.append("attempt_%s_time_bad:%d" % (label, n))
            elif checked is not None and dt > checked:
                errors.append("attempt_%s_after_checked:%d" % (label, n))
        if created and started and started < created:
            errors.append("attempt_started_before_created:%d" % n)
        if started and updated and updated < started:
            errors.append("attempt_updated_before_started:%d" % n)
        rows.append({"n": n, "status": status, "conclusion": concl,
                     "created": created, "started": started,
                     "updated": updated,
                     "branch": a.get("head_branch")})
    rows.sort(key=lambda r: r["n"])
    if rows:
        expect = list(range(1, rows[-1]["n"] + 1))
        if [r["n"] for r in rows] != expect:
            errors.append("attempt_sequence_gap")
        branches = {r["branch"] for r in rows if r["branch"]}
        if len(branches) > 1:
            errors.append("attempt_branch_mismatch")
        for prev, cur in zip(rows, rows[1:]):
            if prev["status"] in ACTIVE:
                errors.append("rerun_while_previous_active:%d" % cur["n"])
            if prev["updated"] and cur["created"] and \
                    cur["created"] < prev["updated"]:
                errors.append("attempt_overlap:%d" % cur["n"])
            if prev["conclusion"] == "success" and \
                    cur["conclusion"] in RED:
                pending.append("rerun_after_success_now_red:%d" % cur["n"])
    latest = rows[-1] if rows else None
    flaky = bool(latest and latest["conclusion"] == "success" and
                 any(r["conclusion"] in RED for r in rows[:-1]))
    if flaky:
        pending.append("flaky_red_then_green")
    if payload.get("declared_latest_attempt") is not None and latest:
        if payload["declared_latest_attempt"] != latest["n"]:
            errors.append("declared_latest_attempt_mismatch")
    if payload.get("declared_latest_conclusion") is not None and latest:
        if payload["declared_latest_conclusion"] != latest["conclusion"]:
            errors.append("declared_latest_conclusion_mismatch")
    if latest and latest["status"] in ACTIVE:
        pending.append("latest_attempt_active")
    if errors:
        verdict = "invalid"
    elif latest is None:
        verdict = "pending"
    elif latest["status"] in ACTIVE:
        verdict = "pending"
    elif latest["conclusion"] in RED or \
            latest["conclusion"] == "cancelled":
        verdict = "failed"
    elif flaky or pending:
        verdict = "pending"
    elif latest["conclusion"] == "success":
        verdict = "attempt_chain_ok"
    else:
        verdict = "pending"
    return {"verdict": verdict, "errors": errors, "pending": pending,
            "latest_attempt": latest["n"] if latest else None,
            "latest_conclusion": latest["conclusion"] if latest else None,
            "attempt_count": len(rows), "flaky": flaky,
            "ci_green": False, "cancel_authorized": False,
            "price": None}


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("input", nargs="?")
    args = p.parse_args(argv)
    if not args.input:
        print(json.dumps({"verdict": "dry-run-no-network",
                          "ci_green": False,
                          "cancel_authorized": False}))
        return 1
    try:
        payload = json.loads(Path(args.input).read_text())
    except Exception:
        print(json.dumps({"verdict": "unreadable"}))
        return 2
    result = check(payload)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "attempt_chain_ok" else 1


if __name__ == "__main__":
    sys.exit(main())
