#!/usr/bin/env python3
"""CI 触发（trigger）回执校验（图纸行:CI，只本地）。

与 schedule_check（定时节律）、throttle_check（触发限流）、
concurrency_check（并发组）分工：本件专管每件 run「该不该被触发」
本身——按事件类型与变更路径派生 should_trigger，与声明对版：
push 变更全在 mesh/**（协同信，paths-ignore）或全为 *.md 文档
时不该触发全套 CI，触发了判 pending waste 点名（纯信推仓烧
runner）；push 含代码路径该触发却 skipped 判错 missed_trigger
（该跑没跑不冒充省流）；pull_request/workflow_dispatch/
schedule/release 该触发。workflow_dispatch 须有 actor（手动触发
留痕），schedule actor 须为 system 类（不冒充人工），release
ref 须为 tag。同一 event+ref+sha 重复 triggered 判 pending
duplicate 点名（重复触发烧额度，靠 concurrency 取消不算没触发）。
waste 率/件数超声明上限判 pending。
触发对版 != CI 全绿 != 已授权 cancel != 已授权扩容 != 已清仓，
永不联网、永不 cancel。合成永不计，凭证字段整单拒绝不回显。

输入 JSON：{"checked_at": ISO带时区,
  "runs": [{"id": str,
            "event": "push"|"pull_request"|"workflow_dispatch"|
                     "schedule"|"release",
            "ref": str, "sha": 40位hex, "actor": str|null,
            "triggered_at": ISO带时区,
            "changed_paths": [str],
            "declared_should_trigger": bool,
            "outcome": "triggered"|"skipped"}],
  "maximum_waste_ratio_pct": float,       // 可选
  "maximum_waste_count": int,             // 可选
  "declared_total_count": int, "declared_triggered_count": int,
  "declared_skipped_count": int, "declared_waste_count": int,
  "declared_waste_ratio_pct": float,
  "synthetic": false, "price": null}
退出 0 触发对版且在限内 / 1 不过·待补 / 2 读不了。price=null。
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
EVENTS = {"push", "pull_request", "workflow_dispatch", "schedule",
          "release"}
OUTCOMES = {"triggered", "skipped"}
SYSTEM_ACTORS = {"system", "github-actions", "github-actions[bot]"}
SHA_RE = re.compile(r"^[0-9a-f]{40}$")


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


def _ignored_path(path):
    return path.startswith("mesh/") or path.endswith(".md")


def _should_trigger(event, paths):
    if event == "push":
        return any(not _ignored_path(p) for p in paths)
    return event in EVENTS


def check(receipt):
    errors, pending = [], []
    out = {"verdict": "fail", "errors": errors, "pending": pending,
           "total_count": 0, "triggered_count": 0, "skipped_count": 0,
           "waste_count": 0, "waste_ratio_pct": 0.0,
           "waste_ids": [], "duplicate_ids": [],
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
    max_ratio = receipt.get("maximum_waste_ratio_pct")
    if max_ratio is not None and (not _num(max_ratio)
                                  or not 0 <= max_ratio <= 100):
        errors.append("maximum_waste_ratio_pct_invalid")
        max_ratio = None
    max_count = receipt.get("maximum_waste_count")
    if max_count is not None and (not _int(max_count) or max_count < 0):
        errors.append("maximum_waste_count_invalid")
        max_count = None
    runs_raw = receipt.get("runs")
    if not isinstance(runs_raw, list):
        errors.append("runs_not_list")
        runs_raw = []
    if not runs_raw:
        pending.append("no_runs_in_receipt")
    ids, waste_ids, dup_ids = [], [], []
    counts = {"triggered": 0, "skipped": 0}
    seen_keys = {}
    for i, run in enumerate(runs_raw):
        tag = "run_%d" % i
        if not isinstance(run, dict):
            errors.append(tag + "_not_object")
            continue
        rid = run.get("id")
        if not isinstance(rid, str) or not rid.strip():
            errors.append(tag + "_id_invalid")
            continue
        tag = "run_" + rid
        ids.append(rid)
        event = run.get("event")
        if event not in EVENTS:
            errors.append(tag + "_event_invalid")
            event = None
        ref = run.get("ref")
        if not isinstance(ref, str) or not ref.strip():
            errors.append(tag + "_ref_invalid")
            ref = None
        sha = run.get("sha")
        if not isinstance(sha, str) or not SHA_RE.match(sha):
            errors.append(tag + "_sha_invalid")
            sha = None
        actor = run.get("actor")
        if actor is not None and (not isinstance(actor, str)
                                  or not actor.strip()):
            errors.append(tag + "_actor_invalid")
            actor = None
        if event == "workflow_dispatch" and actor is None:
            errors.append(tag + "_dispatch_actor_missing")
        if event == "schedule" and actor not in SYSTEM_ACTORS:
            errors.append(tag + "_schedule_actor_not_system")
        if event == "release" and ref is not None \
                and not ref.startswith("refs/tags/"):
            errors.append(tag + "_release_ref_not_tag")
        triggered = _time(run.get("triggered_at"))
        if triggered is None:
            errors.append(tag + "_triggered_at_invalid")
        elif checked is not None and triggered > checked:
            errors.append(tag + "_triggered_in_future")
        paths = run.get("changed_paths")
        if not isinstance(paths, list) or any(
                not isinstance(p, str) or not p.strip() for p in paths):
            errors.append(tag + "_changed_paths_invalid")
            paths = []
        if event == "push" and not paths:
            errors.append(tag + "_push_paths_empty")
        outcome = run.get("outcome")
        if outcome not in OUTCOMES:
            errors.append(tag + "_outcome_invalid")
            continue
        counts[outcome] += 1
        if event is not None:
            should = _should_trigger(event, paths)
            declared = run.get("declared_should_trigger")
            if not isinstance(declared, bool):
                errors.append(tag + "_declared_should_trigger_invalid")
            elif declared is not should:
                errors.append(tag + "_should_trigger_mismatch")
            if outcome == "triggered" and not should:
                waste_ids.append(rid)
            if outcome == "skipped" and should:
                errors.append(tag + "_missed_trigger")
        if outcome == "triggered" and event and ref and sha:
            key = (event, ref, sha)
            if key in seen_keys:
                dup_ids.append(rid)
            else:
                seen_keys[key] = rid
    if len(ids) != len(set(ids)):
        errors.append("duplicate_run_ids")
    total = len(set(ids))
    ratio = round(len(waste_ids) / total * 100.0, 3) if total else 0.0
    out["total_count"] = total
    out["triggered_count"] = counts["triggered"]
    out["skipped_count"] = counts["skipped"]
    out["waste_count"] = len(waste_ids)
    out["waste_ratio_pct"] = ratio
    out["waste_ids"] = sorted(waste_ids)
    out["duplicate_ids"] = sorted(dup_ids)
    if waste_ids:
        pending.append("waste_trigger_ignored_paths_only")
    if dup_ids:
        pending.append("duplicate_trigger_same_event_ref_sha")
    if max_ratio is not None and ratio > max_ratio:
        pending.append("waste_ratio_above_maximum")
    if max_count is not None and len(waste_ids) > max_count:
        pending.append("waste_count_above_maximum")
    declared = [("declared_total_count", total),
                ("declared_triggered_count", counts["triggered"]),
                ("declared_skipped_count", counts["skipped"]),
                ("declared_waste_count", len(waste_ids)),
                ("declared_waste_ratio_pct", ratio)]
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
