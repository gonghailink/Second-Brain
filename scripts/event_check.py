#!/usr/bin/env python3
"""CI 事件（event）回执校验（图纸行:CI，只本地）。

与 trigger_check（该不该触发）、schedule_check（定时节律）、
ref_check（引用本身）分工：本件专管事件回执本身是否自洽——
事件类型与 action 必须配对（push/schedule/workflow_dispatch
无 action，pull_request 只认 opened/synchronize/reopened/
closed/ready_for_review，release 只认 published/created/
edited/deleted，workflow_run 只认 requested/in_progress/
completed），错配判错（事件被改写或登记串行）；ref 形态随
事件走（pull_request 须 refs/pull/N/head|merge，release 须
refs/tags/，push/dispatch/schedule/workflow_run 须 branch 或
tag），形态不对判错；schedule actor 须 system 类、dispatch
须人工 actor 留痕、其余 actor 不得为空；occurred_at 不得
晚于 received_at、received_at 不得晚于 checked_at（未来
事件判错），接收滞后超声明上限判 pending 点名（事件迟到，
据此下的结论可能已过期）；同一 delivery_id 重放判 pending
点名（webhook 重投不冒充新事件），同一
event+action+ref+sha 不同 delivery 重复判 pending 点名；
同 ref 事件 occurred_at 逆序到达判 pending 点名（乱序，
后到旧事件不得覆盖新状态）；声明的总数/逐类型计数/重复数/
最大滞后与派生逐字对版，漂移判错。无事件判 pending。
事件对版 != CI 全绿 != 已授权 cancel != 已授权扩容 != 已清仓，
永不联网、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "events": [{"id": str, "delivery_id": str,
              "event": "push"|"pull_request"|"workflow_dispatch"|
                       "schedule"|"release"|"workflow_run",
              "action": str|null, "ref": str, "sha": 40位hex,
              "actor": str|null,
              "occurred_at": ISO带时区,
              "received_at": ISO带时区}],
  "maximum_lag_seconds": float,           // 可选
  "declared_total_count": int,
  "declared_event_counts": {event: int},
  "declared_duplicate_count": int,
  "declared_max_lag_seconds": float,
  "synthetic": false, "price": null}
退出 0 事件对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import re
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
ACTIONS = {
    "push": {None},
    "pull_request": {"opened", "synchronize", "reopened", "closed",
                     "ready_for_review"},
    "workflow_dispatch": {None},
    "schedule": {None},
    "release": {"published", "created", "edited", "deleted"},
    "workflow_run": {"requested", "in_progress", "completed"},
}
SYSTEM_ACTORS = {"system", "github-actions", "github-actions[bot]"}
SHA_RE = re.compile(r"^[0-9a-f]{40}$")
PR_REF_RE = re.compile(r"^refs/pull/[1-9][0-9]*/(head|merge)$")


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


def _ref_ok(event, ref):
    if event == "pull_request":
        return bool(PR_REF_RE.match(ref))
    if event == "release":
        return ref.startswith("refs/tags/") and len(ref) > 10
    return (ref.startswith("refs/heads/") and len(ref) > 11) or \
        (ref.startswith("refs/tags/") and len(ref) > 10)


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "total_count": 0, "event_counts": {},
           "duplicate_count": 0, "duplicate_ids": [],
           "replay_ids": [], "out_of_order_ids": [],
           "lagging_ids": [], "max_lag_seconds": 0.0,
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
    max_lag = receipt.get("maximum_lag_seconds")
    if max_lag is not None and (not _num(max_lag) or max_lag < 0):
        errors.append("maximum_lag_seconds_invalid")
        max_lag = None
    events_raw = receipt.get("events")
    if not isinstance(events_raw, list):
        errors.append("events_not_list")
        events_raw = []
    if not events_raw:
        pending.append("no_events_in_receipt")
    ids, replay_ids, dup_ids = [], [], []
    ooo_ids, lagging_ids = [], []
    counts = {}
    seen_deliveries = {}
    seen_tuples = {}
    last_occurred_by_ref = {}
    max_lag_seen = 0.0
    for i, ev in enumerate(events_raw):
        tag = "event_%d" % i
        if not isinstance(ev, dict):
            errors.append(tag + "_not_object")
            continue
        eid = ev.get("id")
        if not isinstance(eid, str) or not eid.strip():
            errors.append(tag + "_id_invalid")
            continue
        tag = "event_" + eid
        ids.append(eid)
        delivery = ev.get("delivery_id")
        if not isinstance(delivery, str) or not delivery.strip():
            errors.append(tag + "_delivery_id_invalid")
            delivery = None
        elif delivery in seen_deliveries:
            replay_ids.append(eid)
        else:
            seen_deliveries[delivery] = eid
        event = ev.get("event")
        if event not in ACTIONS:
            errors.append(tag + "_event_invalid")
            event = None
        else:
            counts[event] = counts.get(event, 0) + 1
            action = ev.get("action")
            if action not in ACTIONS[event]:
                errors.append(tag + "_action_mismatch")
        action = ev.get("action")
        ref = ev.get("ref")
        if not isinstance(ref, str) or not ref.strip():
            errors.append(tag + "_ref_invalid")
            ref = None
        elif event is not None and not _ref_ok(event, ref):
            errors.append(tag + "_ref_shape_mismatch")
        sha = ev.get("sha")
        if not isinstance(sha, str) or not SHA_RE.match(sha):
            errors.append(tag + "_sha_invalid")
            sha = None
        actor = ev.get("actor")
        if actor is not None and (not isinstance(actor, str)
                                  or not actor.strip()):
            errors.append(tag + "_actor_invalid")
            actor = None
        if event == "schedule" and actor not in SYSTEM_ACTORS:
            errors.append(tag + "_schedule_actor_not_system")
        elif event == "workflow_dispatch" and actor is None:
            errors.append(tag + "_dispatch_actor_missing")
        elif event is not None and event != "schedule" \
                and actor is None:
            errors.append(tag + "_actor_missing")
        occurred = _time(ev.get("occurred_at"))
        received = _time(ev.get("received_at"))
        if occurred is None:
            errors.append(tag + "_occurred_at_invalid")
        if received is None:
            errors.append(tag + "_received_at_invalid")
        if occurred is not None and received is not None:
            if occurred > received:
                errors.append(tag + "_occurred_after_received")
            else:
                lag = (received - occurred).total_seconds()
                max_lag_seen = max(max_lag_seen, lag)
                if max_lag is not None and lag > max_lag:
                    lagging_ids.append(eid)
        if received is not None and checked is not None \
                and received > checked:
            errors.append(tag + "_received_in_future")
        if event and ref and sha and delivery \
                and eid not in replay_ids:
            key = (event, action, ref, sha)
            if key in seen_tuples:
                dup_ids.append(eid)
            else:
                seen_tuples[key] = eid
        if ref and occurred is not None:
            prev = last_occurred_by_ref.get(ref)
            if prev is not None and occurred < prev:
                ooo_ids.append(eid)
            else:
                last_occurred_by_ref[ref] = occurred
    if len(ids) != len(set(ids)):
        errors.append("duplicate_event_ids")
    total = len(set(ids))
    dup_count = len(replay_ids) + len(dup_ids)
    out["total_count"] = total
    out["event_counts"] = dict(sorted(counts.items()))
    out["duplicate_count"] = dup_count
    out["duplicate_ids"] = sorted(dup_ids)
    out["replay_ids"] = sorted(replay_ids)
    out["out_of_order_ids"] = sorted(ooo_ids)
    out["lagging_ids"] = sorted(lagging_ids)
    out["max_lag_seconds"] = round(max_lag_seen, 3)
    if replay_ids:
        pending.append("delivery_replay_same_delivery_id")
    if dup_ids:
        pending.append("duplicate_event_same_action_ref_sha")
    if ooo_ids:
        pending.append("out_of_order_event_same_ref")
    if lagging_ids:
        pending.append("event_lag_above_maximum")
    declared_counts = receipt.get("declared_event_counts")
    if not isinstance(declared_counts, dict):
        errors.append("declared_event_counts_missing")
    elif declared_counts != counts:
        errors.append("declared_event_counts_mismatch")
    declared = [("declared_total_count", total),
                ("declared_duplicate_count", dup_count),
                ("declared_max_lag_seconds", round(max_lag_seen, 3))]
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
