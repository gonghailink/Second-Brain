#!/usr/bin/env python3
"""CI 队列快照校验（图纸行:CI，只本地）。

与 queued_patrol（取数巡检）、alarm_check（排队年龄报警）、
candidate_check/keep_check（处置分类/保留集）、concurrency_check
（疗效六项）分工：本件专管一份队列快照回执本身是否自洽——
位置 1..n 连续且与列表序一致、同 concurrency 组内 FIFO 不超车
（后到者排到先到者前面判错）、队列里只许排队态（in_progress/
completed 混入判错）、run 不重复、同 sha+branch 重复排队须靠
attempt 区分、total_count 与 listed/truncated 对平（截断明标
待补不冒充全量）、队首/最老排队分钟声明与派生对版。
队列快照自洽 != CI 全绿 != 已授权 cancel != 已处置，永不联网、
永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "total_count": int, "truncated": bool,
  "entries": [{"run_id": int, "position": int, "created_at": ISO,
               "head_branch": str, "head_sha": "40hex小写",
               "group": str,            // concurrency 组，可缺=全局组
               "status": "queued|waiting|pending|requested",
               "run_attempt": int}],    // 可选，默认 1
  "declared_total": int, "declared_head_run_id": int,   // 可选须对版
  "declared_oldest_minutes": int, "declared_group_count": int,
  "synthetic": false, "price": null}
退出 0 快照自洽且队首未久等 / 1 不过·久等·待补 / 2 读不了。
price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

QUEUED_STATES = {"queued", "waiting", "pending", "requested"}
ACTIVE_STATES = {"in_progress"}
DONE_STATES = {"completed"}
KNOWN_STATES = QUEUED_STATES | ACTIVE_STATES | DONE_STATES
STARVE_MINUTES = 180   # 与 alarm ALERT 同口径：队首久等超此判 fail
WAIT_MINUTES = 60      # 与 alarm WARN 同口径：超此判 pending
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
    # 回执不得自称全绿/已授权 cancel：本件恒 false，声称即判错
    if receipt.get("ci_green"):
        errors.append("ci_green_claim_rejected")
    if receipt.get("cancel_authorized"):
        errors.append("cancel_authorized_claim_rejected")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_missing_or_no_timezone")
    if receipt.get("workflow") != "ci.yml":
        errors.append("workflow_not_ci_yml")
    entries = receipt.get("entries")
    if not isinstance(entries, list):
        return dict(base, verdict="invalid",
                    errors=errors + ["entries_not_list"])
    total = receipt.get("total_count")
    truncated = receipt.get("truncated")
    if not isinstance(total, int) or isinstance(total, bool) or total < 0:
        errors.append("total_count_invalid")
        total = None
    if not isinstance(truncated, bool):
        errors.append("truncated_not_bool")
        truncated = None
    if total is not None:
        if total < len(entries):
            errors.append("total_count_less_than_listed")
        elif total > len(entries) and truncated is not True:
            errors.append("total_exceeds_listed_but_not_truncated")
        elif total == len(entries) and truncated is True:
            errors.append("truncated_but_total_equals_listed")
    if truncated is True:
        pending.append("queue_truncated_not_full_snapshot")

    seen_runs, seen_sha_branch = set(), {}
    positions, groups = [], {}
    parsed = []
    for i, e in enumerate(entries):
        if not isinstance(e, dict):
            errors.append(f"entry_{i}_not_object")
            continue
        run_id, pos = e.get("run_id"), e.get("position")
        if not isinstance(run_id, int) or isinstance(run_id, bool) \
                or run_id <= 0:
            errors.append(f"entry_{i}_run_id_invalid")
            run_id = None
        elif run_id in seen_runs:
            errors.append(f"duplicate_run_id_{run_id}")
        else:
            seen_runs.add(run_id)
        if not isinstance(pos, int) or isinstance(pos, bool) or pos <= 0:
            errors.append(f"entry_{i}_position_invalid")
            pos = None
        else:
            positions.append(pos)
            if pos != i + 1:
                errors.append(f"entry_{i}_position_not_list_order")
        status = e.get("status")
        if status not in KNOWN_STATES:
            errors.append(f"entry_{i}_status_unknown")
        elif status in ACTIVE_STATES:
            errors.append(f"entry_{i}_in_progress_not_queued")
        elif status in DONE_STATES:
            errors.append(f"entry_{i}_completed_not_queued")
        created = _time(e.get("created_at"))
        if created is None:
            errors.append(f"entry_{i}_created_at_missing_or_no_timezone")
        elif checked is not None and created > checked:
            errors.append(f"entry_{i}_created_after_checked_at")
        sha, branch = e.get("head_sha"), e.get("head_branch")
        if not (isinstance(sha, str) and SHA_RE.match(sha)):
            errors.append(f"entry_{i}_head_sha_not_40hex_lower")
            sha = None
        if not isinstance(branch, str) or not branch.strip():
            errors.append(f"entry_{i}_head_branch_missing")
            branch = None
        attempt = e.get("run_attempt", 1)
        if not isinstance(attempt, int) or isinstance(attempt, bool) \
                or attempt < 1:
            errors.append(f"entry_{i}_run_attempt_invalid")
            attempt = 1
        if sha and branch:
            key = (sha, branch, attempt)
            if key in seen_sha_branch:
                errors.append(f"duplicate_queued_sha_branch_attempt_{i}")
            seen_sha_branch[key] = i
        group = e.get("group", "__global__")
        if not isinstance(group, str) or not group.strip():
            errors.append(f"entry_{i}_group_invalid")
            group = "__global__"
        groups.setdefault(group, []).append((pos, created, run_id))
        parsed.append((pos, created, run_id, group))
    if sorted(positions) != list(range(1, len(entries) + 1)):
        errors.append("positions_not_1_to_n_continuous")

    # 同组 FIFO：位置靠前者 created 不得晚于位置靠后者（超车判错）
    overtakes = []
    for group, items in groups.items():
        ordered = sorted([x for x in items
                          if x[0] is not None and x[1] is not None])
        for (p1, c1, r1), (p2, c2, r2) in zip(ordered, ordered[1:]):
            if c1 > c2:
                overtakes.append({"group": group, "ahead_run_id": r1,
                                  "behind_run_id": r2})
                errors.append(f"fifo_overtake_{group}_{r1}_ahead_of_{r2}")

    head_run_id = entries[0].get("run_id") if entries else None
    oldest_minutes = None
    created_all = [c for _, c, _, _ in parsed if c is not None]
    if created_all and checked is not None:
        oldest_minutes = int((checked - min(created_all))
                             .total_seconds() // 60)
        if oldest_minutes < 0:
            oldest_minutes = 0
    def _declared_int(name, derived):
        declared = receipt.get(name)
        if declared is None:
            return
        if not isinstance(declared, int) \
                or isinstance(declared, bool) or declared != derived:
            errors.append(f"{name}_mismatch")

    _declared_int("declared_total", len(entries))
    _declared_int("declared_head_run_id", head_run_id)
    _declared_int("declared_group_count", len(groups))
    declared = receipt.get("declared_oldest_minutes")
    if declared is not None:
        if oldest_minutes is None or not isinstance(declared, int) \
                or isinstance(declared, bool) \
                or abs(declared - oldest_minutes) > 1:
            errors.append("declared_oldest_minutes_mismatch")

    result = dict(base, listed=len(entries), total_count=total,
                  truncated=truncated, head_run_id=head_run_id,
                  oldest_minutes=oldest_minutes,
                  group_count=len(groups), overtakes=overtakes,
                  errors=errors, pending=pending)
    if errors:
        result["verdict"] = "invalid"
    elif oldest_minutes is not None and oldest_minutes > STARVE_MINUTES:
        result["verdict"] = "starved"
    elif pending or (oldest_minutes is not None
                     and oldest_minutes > WAIT_MINUTES):
        result["verdict"] = "pending"
    else:
        result["verdict"] = "ok"
    return result


def main(argv=None):
    ap = argparse.ArgumentParser(description="CI 队列快照校验（只本地）")
    ap.add_argument("--fixture", help="队列快照回执 JSON 路径")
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
