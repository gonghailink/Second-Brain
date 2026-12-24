#!/usr/bin/env python3
"""Junshi owners history check: validate a series of OWNERS registries.

军师盲测 v2 阶段责任登记册历史一道闸: owner_check 管单册 OWNERS
(11 阶段有主有备/钉死席位/认领回执/移交链), 本件专管多册排成的
历史——册号与声明时刻只进不退, 认领不许消失或改口, 移交链只许
追加不许删改, 有效主人变更必须有新移交记录解释. 只校验, 永不
认领/移交/推进/点灯/翻真数: VALID_OWNERS_HISTORY != 已开工,
真数恒报 0/31 (现况无登记实件 -> HOLD_NOT_RECORDED), price 恒 null.

输入形态: {"set_id": "junshi-blind-v2",
  "registries": [<owner_check 的 OWNERS 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
"""
import argparse, json, re, sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc
import owner_check as oc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-owners-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}


def _effective_owner(assign):
    transfers = assign.get("transfers") or []
    return transfers[-1].get("to_seat") if transfers else assign.get("owner")


def validate(payload, as_of=None):
    """VALID_OWNERS_HISTORY / PENDING / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no owners history (not recorded)"]}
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
        now = oc.parse_ts(now)
    prev_num, prev_declared, prev_assign = None, None, {}
    latest_pending = []
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            continue
        res = oc.check_owner(reg, as_of=now)
        if res["status"] == "invalid":
            errors.append(f"registry[{i}] invalid: {res['errors']}")
            continue
        # 旧册的 stale/unacked 是历史常态, 只最新册 pending 才算现况待补
        latest_pending = res.get("pending") or []
        m = REG_NUM_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        declared = oc.parse_ts(reg.get("declared_at"))
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {a["stage"]: a for a in reg.get("assignments") or []
               if isinstance(a, dict) and a.get("stage")}
        for stage, old in prev_assign.items():
            new = cur.get(stage)
            if new is None:
                continue  # 单册校验已保证 11 阶段齐全
            if old.get("acked_at"):
                if not new.get("acked_at"):
                    errors.append(f"{stage}: ack disappeared in "
                                  f"registry[{i}] (ack never un-happens)")
                elif (new.get("acked_at") != old.get("acked_at")
                        or new.get("ack_hash") != old.get("ack_hash")):
                    errors.append(f"{stage}: ack changed across registries")
            old_tr = old.get("transfers") or []
            new_tr = new.get("transfers") or []
            if new_tr[:len(old_tr)] != old_tr:
                errors.append(f"{stage}: transfers rewritten in "
                              f"registry[{i}] (append-only)")
            old_eff, new_eff = _effective_owner(old), _effective_owner(new)
            if new_eff != old_eff and len(new_tr) <= len(old_tr):
                errors.append(f"{stage}: effective owner {old_eff} -> "
                              f"{new_eff} without new transfer record")
            if new.get("owner") != old.get("owner"):
                errors.append(f"{stage}: base owner changed across "
                              "registries (change owner via transfers only)")
        prev_assign = cur
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last = regs[-1]
    acked = sum(1 for a in last.get("assignments") or []
                if isinstance(a, dict) and a.get("acked_at"))
    status = "PENDING_OWNERS_HISTORY" if latest_pending \
        else "VALID_OWNERS_HISTORY"
    return {**base, "status": status, "registries": len(regs),
            "stages": len(prev_assign), "acked": acked,
            "pending": latest_pending, "errors": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "OWNERS-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_OWNERS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
