#!/usr/bin/env python3
"""CI 触发限流回执校验（图纸行:CI，只本地）。

与 concurrency_check（并行槽位）、queue_check（排队）、
burst_check（突发峰值排空）、absorb_check（积压吸收）、
capacity_check（时点稳态供需）分工：本件专管触发入口的
令牌桶限流（throttle）——按 bucket_capacity、
refill_per_minute、initial_tokens 与事件时刻逐件递推
tokens=min(capacity, tokens+elapsed*refill)，tokens>=cost
才 admitted 并扣减，否则 throttled 且 tokens 不变，核每件
声明决定/事后令牌、限流率、被限流件的预计等待
(cost-tokens)/refill。限流率超声明上限、等待超声明上限、
单件 cost 超桶容量永不可入，判 pending 并点名，不冒充
已放行；声明决定/令牌与递推不对版、事件乱序/时刻未来、
声明总数与派生不对版判错。限流对版 != CI 全绿 != 已授权
cancel != 已授权扩容 != 已处置，永不联网、永不 cancel、
永不扩缩容、永不真限流。合成永不计，凭证字段整单拒绝
不回显。

输入 JSON：{"checked_at": ISO带时区,
  "bucket_started_at": ISO带时区, "bucket_capacity": float,
  "refill_per_minute": float, "initial_tokens": float,
  "maximum_throttle_pct": float,        // 可选
  "maximum_wait_minutes": float,        // 可选
  "events": [{"at": ISO带时区, "cost": float,
    "declared_decision": "admitted"|"throttled",
    "declared_tokens_after": float}],
  "declared_event_count": int, "declared_admitted_count": int,
  "declared_throttled_count": int, "declared_throttle_pct": float,
  "declared_final_tokens": float,
  "synthetic": false, "price": null}
退出 0 限流对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
"""
import argparse
import json
import math
import sys
from datetime import datetime
from pathlib import Path

CREDENTIAL_FIELDS = {"token_value", "api_key", "password", "secret",
                     "credential", "token", "authorization"}
EPS = 1e-9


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
           "event_count": 0, "admitted_count": 0,
           "throttled_count": 0, "throttle_pct": 0.0,
           "final_tokens": 0.0, "max_wait_minutes": None,
           "events": [], "ci_green": False,
           "cancel_authorized": False, "scaling_authorized": False,
           "price": None}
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
    started = _time(receipt.get("bucket_started_at"))
    if started is None:
        errors.append("bucket_started_at_invalid")
    if checked is not None and started is not None and started > checked:
        errors.append("bucket_started_in_future")
    capacity = receipt.get("bucket_capacity")
    if not _num(capacity) or capacity <= 0:
        errors.append("bucket_capacity_invalid")
        capacity = 0.0
    refill = receipt.get("refill_per_minute")
    if not _num(refill) or refill <= 0:
        errors.append("refill_per_minute_invalid")
        refill = 0.0
    tokens = receipt.get("initial_tokens")
    if not _num(tokens) or tokens < 0 or tokens > capacity:
        errors.append("initial_tokens_invalid")
        tokens = 0.0
    tokens = float(tokens)
    max_pct = receipt.get("maximum_throttle_pct")
    if max_pct is not None and (not _num(max_pct)
                                or not 0 <= max_pct <= 100):
        errors.append("maximum_throttle_pct_invalid")
        max_pct = None
    max_wait_limit = receipt.get("maximum_wait_minutes")
    if max_wait_limit is not None and (not _num(max_wait_limit)
                                       or max_wait_limit < 0):
        errors.append("maximum_wait_minutes_invalid")
        max_wait_limit = None
    events = receipt.get("events")
    if not isinstance(events, list):
        errors.append("events_not_list")
        events = []
    if not events:
        pending.append("no_events")
    admitted = throttled = 0
    max_wait = None
    prev_at = started
    prev_event_at = None
    for i, ev in enumerate(events):
        tag = "event_%d" % i
        if not isinstance(ev, dict):
            errors.append(tag + "_not_object")
            continue
        at = _time(ev.get("at"))
        cost = ev.get("cost")
        declared_decision = ev.get("declared_decision")
        declared_after = ev.get("declared_tokens_after")
        bad = False
        if at is None:
            errors.append(tag + "_at_invalid"); bad = True
        if not _num(cost) or cost <= 0:
            errors.append(tag + "_cost_invalid"); bad = True
        if declared_decision not in ("admitted", "throttled"):
            errors.append(tag + "_declared_decision_invalid"); bad = True
        if not _num(declared_after) or declared_after < 0:
            errors.append(tag + "_declared_tokens_after_invalid")
            bad = True
        if bad:
            continue
        if checked is not None and at > checked:
            errors.append(tag + "_in_future")
        if started is not None and at < started:
            errors.append(tag + "_before_bucket_start")
        if prev_event_at is not None and at < prev_event_at:
            errors.append(tag + "_out_of_order")
        if prev_at is not None and at > prev_at and refill > 0:
            elapsed = (at - prev_at).total_seconds() / 60.0
            tokens = min(float(capacity), tokens + elapsed * float(refill))
        if prev_at is None or at > prev_at:
            prev_at = at
        prev_event_at = at
        cost = float(cost)
        if cost > capacity:
            pending.append(tag + "_cost_exceeds_capacity")
        if tokens + EPS >= cost:
            decision = "admitted"
            tokens = max(0.0, tokens - cost)
            wait = 0.0
            admitted += 1
        else:
            decision = "throttled"
            wait = None
            if refill > 0 and cost <= capacity:
                wait = round((cost - tokens) / float(refill), 3)
                max_wait = wait if max_wait is None else max(max_wait, wait)
            throttled += 1
        tokens = round(tokens, 3)
        if declared_decision != decision:
            errors.append(tag + "_declared_decision_mismatch")
        if abs(float(declared_after) - tokens) > 0.001:
            errors.append(tag + "_declared_tokens_after_mismatch")
        out["events"].append({"index": i, "decision": decision,
                              "tokens_after": tokens,
                              "wait_minutes": wait})
    total = len(events)
    pct = round(throttled / total * 100.0, 3) if total else 0.0
    out["event_count"] = total
    out["admitted_count"] = admitted
    out["throttled_count"] = throttled
    out["throttle_pct"] = pct
    out["final_tokens"] = round(tokens, 3)
    out["max_wait_minutes"] = max_wait
    if max_pct is not None and pct > max_pct:
        pending.append("throttle_pct_above_maximum")
    if (max_wait_limit is not None and max_wait is not None
            and max_wait > max_wait_limit):
        pending.append("wait_minutes_above_maximum")
    declared = [("declared_event_count", total),
                ("declared_admitted_count", admitted),
                ("declared_throttled_count", throttled),
                ("declared_throttle_pct", pct),
                ("declared_final_tokens", out["final_tokens"])]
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
