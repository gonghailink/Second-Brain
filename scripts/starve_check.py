#!/usr/bin/env python3
"""CI 纵向饥饿校验（图纸行:CI，只本地）。

与 wait_check（单个 run 等了多久）、queue_check（一份队列快照
自洽）、alarm_check（排队年龄报警分档）分工：本件专管同一
队列的多次观测快照序列——某个 run 是否跨快照持续排队越过
饥饿线仍未开跑、队首是否跨观测长期不推进（head blocked）、
run 消失后又以同 attempt 复活、声明的饥饿 run 集/队首阻塞/
快照数/观测跨度与派生对版。单份快照不足以判纵向饥饿，
明标 pending 不冒充已观测。无饥饿 != CI 全绿 != 已授权
cancel != 已处置，永不联网、永不 cancel。合成永不计，
凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区, "workflow": "ci.yml",
  "snapshots": [{"observed_at": ISO,
    "entries": [{"run_id": int, "run_attempt": int(可选,默认1),
                 "created_at": ISO, "head_branch": str,
                 "head_sha": "40hex小写", "group": str(可选),
                 "status": "queued|waiting|pending|requested"}]}],
  "declared_starved_run_ids": [int],      // 可选须对版
  "declared_head_blocked": bool,          // 可选须对版
  "declared_snapshot_count": int,         // 可选须对版
  "declared_span_minutes": int,           // 可选须对版(±1)
  "synthetic": false, "price": null}
退出 0 无纵向饥饿 / 1 饥饿·久等·待补·不过 / 2 读不了。
price=null。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

QUEUED_STATES = {"queued", "waiting", "pending", "requested"}
STARVE_MINUTES = 180   # 与 alarm ALERT / wait starved 同口径
WAIT_MINUTES = 60      # 与 alarm WARN 同口径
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
    errors = []
    pending = []
    if receipt.get("workflow") != "ci.yml":
        errors.append("workflow_must_be_ci_yml")
    checked = _time(receipt.get("checked_at"))
    if checked is None:
        errors.append("checked_at_missing_or_no_timezone")
    snaps = receipt.get("snapshots")
    if not isinstance(snaps, list) or not snaps:
        return dict(base, verdict="invalid",
                    errors=errors + ["snapshots_missing"])
    parsed = []
    prev_obs = None
    for si, snap in enumerate(snaps):
        if not isinstance(snap, dict):
            errors.append(f"snapshot_{si}_not_object")
            continue
        obs = _time(snap.get("observed_at"))
        if obs is None:
            errors.append(f"snapshot_{si}_observed_at_bad")
            continue
        if checked is not None and obs > checked:
            errors.append(f"snapshot_{si}_observed_after_checked")
        if prev_obs is not None and obs <= prev_obs:
            errors.append("snapshots_not_strictly_increasing")
        prev_obs = obs
        entries = snap.get("entries")
        if not isinstance(entries, list):
            errors.append(f"snapshot_{si}_entries_missing")
            entries = []
        seen = set()
        rows = []
        for ei, e in enumerate(entries):
            if not isinstance(e, dict):
                errors.append(f"snapshot_{si}_entry_{ei}_not_object")
                continue
            rid = e.get("run_id")
            attempt = e.get("run_attempt", 1)
            if not isinstance(rid, int) or isinstance(rid, bool) or rid <= 0:
                errors.append(f"snapshot_{si}_entry_{ei}_run_id_bad")
                continue
            if (not isinstance(attempt, int) or isinstance(attempt, bool)
                    or attempt < 1):
                errors.append(f"snapshot_{si}_entry_{ei}_attempt_bad")
                continue
            key = (rid, attempt)
            if key in seen:
                errors.append(f"snapshot_{si}_duplicate_run")
            seen.add(key)
            if e.get("status") not in QUEUED_STATES:
                errors.append(f"snapshot_{si}_entry_{ei}_not_queued")
            created = _time(e.get("created_at"))
            if created is None:
                errors.append(f"snapshot_{si}_entry_{ei}_created_bad")
                continue
            if created > obs:
                errors.append(f"snapshot_{si}_entry_{ei}_created_after_observed")
            sha = e.get("head_sha")
            if not isinstance(sha, str) or not SHA_RE.match(sha):
                errors.append(f"snapshot_{si}_entry_{ei}_sha_bad")
            rows.append({"key": key, "run_id": rid, "attempt": attempt,
                         "created": created,
                         "group": e.get("group") or "global",
                         "branch": e.get("head_branch")})
        parsed.append({"observed": obs, "rows": rows})
    if errors:
        return dict(base, verdict="invalid", errors=sorted(set(errors)))
    if len(parsed) < 2:
        pending.append("single_snapshot_no_longitudinal_evidence")
    # per-run longitudinal tracking
    track = {}
    for si, snap in enumerate(parsed):
        present = {r["key"] for r in snap["rows"]}
        for key, t in track.items():
            if key not in present and t["last_index"] == si - 1:
                t["gone_at"] = si
        for r in snap["rows"]:
            t = track.get(r["key"])
            if t is None:
                track[r["key"]] = {"run_id": r["run_id"],
                                   "created": r["created"],
                                   "group": r["group"],
                                   "first_index": si, "last_index": si,
                                   "appearances": 1, "gone_at": None}
            else:
                if t["gone_at"] is not None:
                    errors.append(f"run_{r['run_id']}_resurrected_same_attempt")
                if t["created"] != r["created"]:
                    errors.append(f"run_{r['run_id']}_created_drift")
                if t["group"] != r["group"]:
                    errors.append(f"run_{r['run_id']}_group_drift")
                t["last_index"] = si
                t["appearances"] += 1
    if errors:
        return dict(base, verdict="invalid", errors=sorted(set(errors)))
    last = parsed[-1]
    last_obs = last["observed"]
    span_minutes = int((last_obs - parsed[0]["observed"]).total_seconds() // 60)
    starved = []
    warned = []
    for r in last["rows"]:
        age = int((last_obs - r["created"]).total_seconds() // 60)
        t = track[r["key"]]
        # 纵向饥饿须跨快照持续在场，不只看单点年龄
        persistent = t["appearances"] >= 2
        if age > STARVE_MINUTES and persistent:
            starved.append(r["run_id"])
        elif age > WAIT_MINUTES:
            warned.append(r["run_id"])
            if age > STARVE_MINUTES and not persistent:
                pending.append(f"run_{r['run_id']}_old_but_single_observation")
    # head blocked: same head (earliest created, tie run_id) in every
    # snapshot, span beyond starve line, at least 3 observations
    heads = []
    for snap in parsed:
        if snap["rows"]:
            head = min(snap["rows"], key=lambda r: (r["created"], r["run_id"]))
            heads.append(head["key"])
        else:
            heads.append(None)
    head_blocked = bool(
        len(parsed) >= 3 and heads[0] is not None
        and all(h == heads[0] for h in heads)
        and span_minutes > STARVE_MINUTES)
    if (len(parsed) >= 2 and heads[0] is not None
            and all(h == heads[0] for h in heads)
            and WAIT_MINUTES < span_minutes <= STARVE_MINUTES):
        pending.append("head_not_advancing_warn")
    declared_starved = receipt.get("declared_starved_run_ids")
    if declared_starved is not None:
        if (not isinstance(declared_starved, list)
                or sorted(declared_starved) != sorted(starved)):
            errors.append("declared_starved_run_ids_mismatch")
    if "declared_head_blocked" in receipt:
        if receipt["declared_head_blocked"] is not head_blocked:
            errors.append("declared_head_blocked_mismatch")
    if "declared_snapshot_count" in receipt:
        if receipt["declared_snapshot_count"] != len(parsed):
            errors.append("declared_snapshot_count_mismatch")
    if "declared_span_minutes" in receipt:
        declared = receipt["declared_span_minutes"]
        if not isinstance(declared, int) or abs(declared - span_minutes) > 1:
            errors.append("declared_span_minutes_mismatch")
    out = dict(base, snapshot_count=len(parsed), span_minutes=span_minutes,
               starved_run_ids=sorted(starved),
               warned_run_ids=sorted(warned),
               head_blocked=head_blocked,
               head_run_id=(heads[-1][0] if heads and heads[-1] else None))
    if errors:
        return dict(out, verdict="invalid", errors=sorted(set(errors)))
    if starved or head_blocked:
        return dict(out, verdict="starved", errors=pending)
    if warned or pending:
        return dict(out, verdict="pending", errors=pending)
    return dict(out, verdict="ok", errors=[])


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    args = ap.parse_args(argv)
    if not args.path:
        print(json.dumps({"verdict": "dry-run-no-network",
                          "ci_green": False, "cancel_authorized": False,
                          "price": None}))
        return 0
    try:
        receipt = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        print(json.dumps({"verdict": "unreadable", "ci_green": False,
                          "cancel_authorized": False, "price": None}))
        return 2
    result = check(receipt)
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    return 0 if result["verdict"] == "ok" else 1


if __name__ == "__main__":
    sys.exit(main())
