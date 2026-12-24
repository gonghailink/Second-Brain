#!/usr/bin/env python3
"""Junshi blockers history check: validate a series of BLOCKERS registries.

军师盲测 v2 卡点登记册历史一道闸: blocker_check 管单册登记册本身,
本件专管多册排成的历史——册号/声明时刻只进不退, 卡点不许消失,
已解/已豁免不许悄悄重开, 同一卡点的标题/类别/主人/所卡阶段/
开卡时刻不许改口. 只校验, 永不开关卡点/推进/点灯/翻真数:
VALID_BLOCKERS_HISTORY != 卡点已解, 真数恒报 0/31 (现况无登记
实件 -> HOLD_NOT_RECORDED), price 恒 null.

输入形态: {"set_id": "junshi-blind-v2",
  "registries": [<blocker_check 的 BLOCKERS 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
"""
import argparse, json, re, sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import blocker_check as bc
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-blockers-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}
IMMUTABLE = ("title", "category", "owner", "blocks_stage", "opened_at")
# status 只许向前: open -> resolved|waived; 终态不许回 open/互转
ALLOWED = {"open": {"open", "resolved", "waived"},
           "resolved": {"resolved"}, "waived": {"waived"}}


def _dt(x):
    return bc._dt(x)


def validate(payload, as_of=None):
    """VALID_BLOCKERS_HISTORY / HOLD_NOT_RECORDED / INVALID. Never flips."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no blockers history (not recorded)"]}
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
        res = bc.validate(reg, as_of=now)
        if res["status"] not in ("VALID_BLOCKERS", "HOLD_EMPTY"):
            errors.append(f"registry[{i}] invalid: {res['status']}")
            continue
        m = REG_NUM_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        declared = _dt(reg.get("declared_at"))
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {b["blocker_id"]: b for b in reg.get("blockers") or []}
        for bid, old in seen.items():
            if bid not in cur:
                errors.append(f"{bid}: blocker disappeared in registry[{i}] "
                              "(resolve/waive it, never delete)")
                continue
            new = cur[bid]
            for k in IMMUTABLE:
                if new.get(k) != old.get(k):
                    errors.append(f"{bid}: {k} changed across registries")
            if new.get("status") not in ALLOWED.get(old.get("status"), set()):
                errors.append(f"{bid}: status {old.get('status')} -> "
                              f"{new.get('status')} not allowed "
                              "(reopen needs a new blocker_id)")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last = regs[-1]
    open_b = [b for b in last.get("blockers") or []
              if b.get("status") == "open"]
    return {**base, "status": "VALID_BLOCKERS_HISTORY",
            "registries": len(regs), "blockers_seen": len(seen),
            "open": len(open_b),
            "critical_open": sum(b.get("severity") == "critical"
                                 for b in open_b),
            "errors": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "BLOCKERS-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_BLOCKERS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
