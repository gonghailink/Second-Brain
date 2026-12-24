#!/usr/bin/env python3
"""Junshi incidents history check: validate a series of INCIDENTS registries.

军师盲测 v2 事故登记册历史一道闸: incident_check 管单册登记册本身,
本件专管多册排成的历史——册号/声明时刻只进不退, 事故不许消失,
身份字段(标题/类别/阶段/严重度/发生与报告时刻/报告人/主人/
作废标记/关联卡点)不许改口, 升级不许降级撤销, 状态只许向前
(reported->triaged->contained->resolved->closed, dismissed 为终态),
已写下的控制/结案回执(控制时刻/结案时刻与人/根因/纠正/结论/
证据哈希)不许改写。旧册有未结事故是历史常态, 只最新册未结才报
PENDING_INCIDENTS_HISTORY。只校验, 永不处置/结案/推进/点灯/翻真数:
VALID_INCIDENTS_HISTORY != 事故已处置, 真数恒报 0/31 (现况无登记
实件 -> HOLD_NOT_RECORDED), price 恒 null.

输入形态: {"set_id": "junshi-blind-v2",
  "registries": [<incident_check 的 INCIDENTS 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
"""
import argparse, json, re, sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import incident_check as ic
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-incidents-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
IMMUTABLE = ("title", "category", "affected_stage", "severity",
             "occurred_at", "reported_at", "reported_by", "owner",
             "invalidates_run", "linked_blocker_id")
# 一旦写下不许改写/抹掉的回执字段
RECEIPTS = ("contained_at", "resolved_at", "resolved_by", "root_cause",
            "corrective_action", "resolution", "evidence_hash",
            "dismissed_by")
ESCALATION_RANK = {None: 0, "deeprhys-chair": 1, "user-helmsman": 2}
ALLOWED = {
    "reported": {"reported", "triaged", "contained", "resolved",
                 "closed", "dismissed"},
    "triaged": {"triaged", "contained", "resolved", "closed",
                "dismissed"},
    "contained": {"contained", "resolved", "closed"},
    "resolved": {"resolved", "closed"},
    "closed": {"closed"},
    "dismissed": {"dismissed"},
}


def _dt(x):
    return bc._dt(x)


def validate(payload, as_of=None):
    """VALID/PENDING_INCIDENTS_HISTORY / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no incidents history (not recorded)"]}
    if not isinstance(payload, dict):
        return {**base, "status": "INVALID", "errors": ["payload not object"]}
    errors = []
    cred = lc._cred_keys(payload)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(payload) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    if payload.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if payload.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (history never flips)")
    if payload.get("price") is not None:
        errors.append("price must be null")
    if payload.get("synthetic"):
        errors.append("synthetic history never counts")
    if payload.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    regs = payload.get("registries")
    if not isinstance(regs, list) or not regs:
        errors.append("registries must be a non-empty list")
        regs = []
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now)
    prev_num, prev_declared, seen = None, None, {}
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            continue
        declared = _dt(reg.get("declared_at"))
        # 单册以其声明时刻为 as_of: 旧册不因年代久远判 stale/未来
        res = ic.validate(reg, as_of=declared or now)
        if res["status"] not in ("VALID_INCIDENTS", "HOLD_EMPTY"):
            errors.append(f"registry[{i}] invalid: {res['status']}")
            continue
        if declared is not None and now is not None \
                and declared > now + ic.FUTURE_TOLERANCE:
            errors.append(f"registry[{i}] declared_at in future")
        m = REG_NUM_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {b["incident_id"]: b for b in reg.get("incidents") or []}
        for iid, old in seen.items():
            if iid not in cur:
                errors.append(f"{iid}: incident disappeared in "
                              f"registry[{i}] (resolve/dismiss it, "
                              "never delete)")
                continue
            new = cur[iid]
            for k in IMMUTABLE:
                if new.get(k) != old.get(k):
                    errors.append(f"{iid}: {k} changed across registries")
            if ESCALATION_RANK.get(new.get("escalated_to"), -1) \
                    < ESCALATION_RANK.get(old.get("escalated_to"), -1):
                errors.append(f"{iid}: escalation downgraded "
                              f"{old.get('escalated_to')} -> "
                              f"{new.get('escalated_to')}")
            if new.get("status") not in ALLOWED.get(old.get("status"), set()):
                errors.append(f"{iid}: status {old.get('status')} -> "
                              f"{new.get('status')} not allowed "
                              "(reopen needs a new incident_id)")
            for k in RECEIPTS:
                if old.get(k) is not None and new.get(k) != old.get(k):
                    errors.append(f"{iid}: {k} receipt rewritten/erased")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last = regs[-1].get("incidents") or []
    open_i = [b for b in last if b.get("status") in ic.OPEN_STATUSES]
    out = {**base, "registries": len(regs),
           "incidents_seen": len(seen), "open": len(open_i),
           "critical_open": sum(b.get("severity") == "critical"
                                for b in open_i),
           "invalidating_open": sum(b.get("invalidates_run") is True
                                    for b in open_i),
           "pending": [b["incident_id"] for b in open_i], "errors": []}
    if open_i:
        return {**out, "status": "PENDING_INCIDENTS_HISTORY"}
    return {**out, "status": "VALID_INCIDENTS_HISTORY"}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "INCIDENTS-HISTORY.json"))
    ap.add_argument("--as-of")
    a = ap.parse_args(argv)
    try:
        payload = (json.loads(Path(a.history).read_text(encoding="utf-8"))
                   if Path(a.history).exists() else None)
        res = validate(payload, as_of=a.as_of)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_INCIDENTS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
