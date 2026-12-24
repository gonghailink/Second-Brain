#!/usr/bin/env python3
"""Junshi backups history check: validate a series of BACKUPS registries.

军师盲测 v2 密封实件备份登记册历史一道闸: backup_check 管单册
BACKUPS 登记册本身 (副本哈希对平/异地异席/演练回执), 本件专管
多册排成的历史——册号/声明时刻只进不退, 已登记实件与副本不许
消失, 实件哈希/字节与副本备份时刻不许改口, 恢复演练回执不许
撤销或改写. 旧册 pending (副本不足/未演练) 是历史常态不判错,
只最新册 pending 才报 PENDING_BACKUPS_HISTORY. 只校验, 永不
备份/恢复/解密/点灯/翻真数: VALID_BACKUPS_HISTORY != 已恢复,
真数恒报 0/31 (现况无登记实件 -> HOLD_NOT_RECORDED), price 恒 null.

输入形态: {"set_id": "junshi-blind-v2",
  "registries": [<backup_check 的 BACKUPS 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REG_NUM_RE = re.compile(r"^junshi-blind-v2-backups-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "registries", "true_number", "price",
            "synthetic", "flips_true_number"}


def validate(payload, as_of=None):
    """VALID/PENDING_BACKUPS_HISTORY / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no backups history (not recorded)"]}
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
        now = bk.parse_ts(now)
    prev_num, prev_declared, seen = None, None, {}
    pending_by_reg = []
    for i, reg in enumerate(regs):
        if not isinstance(reg, dict):
            errors.append(f"registry[{i}] not object")
            pending_by_reg.append([])
            continue
        declared = bk.parse_ts(reg.get("declared_at"))
        if declared and now and declared > now + timedelta(minutes=5):
            errors.append(f"registry[{i}] declared_in_future")
        # 单册以其声明时刻为 as_of 校验: 旧册不因年代久远判 stale,
        # 但副本时刻晚于声明仍被单册闸抓住
        res = bk.check_backup(reg, as_of=declared or now)
        if res["status"] == "invalid":
            errors.append(f"registry[{i}] invalid: {res['errors']}")
        pending_by_reg.append(res.get("pending") or [])
        m = REG_NUM_RE.match(str(reg.get("registry_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"registry[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"registry[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {}
        for b in reg.get("backups") or []:
            if not isinstance(b, dict) or b.get("kind") not in bk.KINDS:
                continue
            copies = {}
            for c in b.get("copies") or []:
                if not isinstance(c, dict):
                    continue
                key = (c.get("store"), c.get("holder"))
                if key in copies:
                    errors.append(f"{b['kind']}: duplicate copy {key} "
                                  f"in registry[{i}]")
                copies[key] = c
            cur[b["kind"]] = {**b, "_copies": copies}
        for kind, old in seen.items():
            if kind not in cur:
                errors.append(f"{kind}: artifact disappeared in "
                              f"registry[{i}] (never delete a backup "
                              "registration)")
                continue
            new = cur[kind]
            for k in ("artifact_hash", "artifact_bytes"):
                if new.get(k) != old.get(k):
                    errors.append(f"{kind}: {k} changed across registries "
                                  "(sealed artifact never changes)")
            for key, oc in old["_copies"].items():
                nc = new["_copies"].get(key)
                if nc is None:
                    errors.append(f"{kind}: copy {key} disappeared in "
                                  f"registry[{i}]")
                    continue
                for k in ("copy_hash", "copy_bytes", "backed_up_at",
                          "encrypted"):
                    if nc.get(k) != oc.get(k):
                        errors.append(f"{kind}: copy {key} {k} changed "
                                      "across registries")
                if oc.get("restore_drill_at"):
                    if (nc.get("restore_drill_at") != oc.get("restore_drill_at")
                            or nc.get("restore_hash") != oc.get("restore_hash")):
                        errors.append(f"{kind}: copy {key} restore drill "
                                      "receipt revoked/changed")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last_pending = pending_by_reg[-1] if pending_by_reg else []
    last = regs[-1]
    copies = [c for b in last.get("backups") or []
              for c in (b.get("copies") or [])]
    out = {**base, "registries": len(regs),
           "artifacts_seen": len(seen),
           "artifacts": len(last.get("backups") or []),
           "copies": len(copies),
           "drilled_copies": sum(1 for c in copies
                                 if c.get("restore_drill_at")),
           "old_pending_registries": sum(1 for p in pending_by_reg[:-1] if p),
           "errors": []}
    if last_pending:
        return {**out, "status": "PENDING_BACKUPS_HISTORY",
                "pending": last_pending}
    return {**out, "status": "VALID_BACKUPS_HISTORY", "pending": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "BACKUPS-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_BACKUPS_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
