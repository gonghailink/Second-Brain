#!/usr/bin/env python3
"""Junshi restores history check: validate a series of RESTORES logs.

军师盲测 v2 真恢复事件日志历史一道闸: restore_check 管单册
RESTORES 日志本身 (主席授权/源副本可溯/恢复哈希对平/异席验证),
本件专管多册排成的历史——册号/声明时刻只进不退, 已登记恢复
事件不许消失, 事件身份字段 (kind/事故/授权/执行/源副本/原件
哈希/恢复时刻) 跨册不许改口, 终态 (verified/failed) 不许
撤销或互转, pending_verification 只许推进到 verified/failed
(重试须新 restore_id), 同一事故不许换 id 重放. 旧册 pending
(待验证/失败/无事件) 是历史常态不判错, 只最新册 pending 才报
PENDING_RESTORES_HISTORY. 只校验, 永不恢复/解密/点灯/翻真数:
VALID_RESTORES_HISTORY != 已点灯, 真数恒报 0/31 (现况无登记
日志 -> HOLD_NOT_RECORDED), price 恒 null.

输入形态: {"set_id": "junshi-blind-v2",
  "logs": [<restore_check 的 RESTORES 册>, ...] (按时间序),
  "true_number": "0/31", "price": null}
"""
import argparse, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_check as bk
import ledger_check as lc
import restore_check as rc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
LOG_NUM_RE = re.compile(r"^junshi-blind-v2-restores-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "logs", "true_number", "price",
            "synthetic", "flips_true_number"}
# 事件身份: 一经登记跨册逐字不变
IMMUTABLE = ("kind", "reason", "incident_at", "authorized_by",
             "executed_by", "source_store", "source_holder",
             "artifact_hash", "artifact_bytes", "restored_at",
             "encrypted_in_transit", "cleartext_exposed")
# 终态回执: verified/failed 后逐字不变
TERMINAL_FIELDS = ("verified_by", "verified_at", "restored_hash",
                   "restored_bytes", "failure_reason")
TERMINAL = {"verified", "failed"}


def validate(payload, as_of=None):
    """VALID/PENDING_RESTORES_HISTORY / HOLD_NOT_RECORDED / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if payload is None:
        return {**base, "status": "HOLD_NOT_RECORDED",
                "errors": ["no restores history (not recorded)"]}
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
    logs = payload.get("logs")
    if not isinstance(logs, list) or not logs:
        errors.append("logs must be a non-empty list")
        logs = []
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = bk.parse_ts(now)
    prev_num, prev_declared, seen, seen_events = None, None, {}, {}
    pending_by_log = []
    for i, log in enumerate(logs):
        if not isinstance(log, dict):
            errors.append(f"log[{i}] not object")
            pending_by_log.append([])
            continue
        declared = bk.parse_ts(log.get("declared_at"))
        if declared and now and declared > now + timedelta(minutes=5):
            errors.append(f"log[{i}] declared_in_future")
        # 单册以其声明时刻为 as_of 校验: 旧册不因年代久远判 stale,
        # 但恢复时刻晚于声明仍被单册闸抓住
        res = rc.check_restore(log, as_of=declared or now)
        if res["status"] == "invalid":
            errors.append(f"log[{i}] invalid: {res['errors']}")
        pending_by_log.append(res.get("pending") or [])
        m = LOG_NUM_RE.match(str(log.get("log_id") or ""))
        num = int(m.group(1)) if m else None
        if prev_num is not None and num is not None and num <= prev_num:
            errors.append(f"log[{i}] number not increasing")
        prev_num = num if num is not None else prev_num
        if (prev_declared is not None and declared is not None
                and declared <= prev_declared):
            errors.append(f"log[{i}] declared_at not increasing")
        prev_declared = declared or prev_declared
        cur = {}
        for r in log.get("restores") or []:
            if not isinstance(r, dict):
                continue
            rid = r.get("restore_id")
            if rid in cur:
                errors.append(f"{rid}: duplicate restore in log[{i}]")
            cur[rid] = r
            event = (r.get("kind"), r.get("incident_at"),
                     r.get("artifact_hash"))
            owner = seen_events.get(event)
            if owner is not None and owner != rid:
                errors.append(f"{rid}: incident replay of {owner} "
                              f"in log[{i}] (retry needs a new incident, "
                              "not a new id for the same one)")
            seen_events[event] = rid
        for rid, old in seen.items():
            new = cur.get(rid)
            if new is None:
                errors.append(f"{rid}: restore disappeared in log[{i}] "
                              "(never delete a restore event)")
                continue
            for k in IMMUTABLE:
                if new.get(k) != old.get(k):
                    errors.append(f"{rid}: {k} changed across logs "
                                  "(restore event identity never changes)")
            old_st, new_st = old.get("status"), new.get("status")
            if old_st in TERMINAL:
                if new_st != old_st:
                    errors.append(f"{rid}: terminal status {old_st} "
                                  f"changed to {new_st} in log[{i}] "
                                  "(terminal receipt never revoked; "
                                  "retry needs a new restore_id)")
                for k in TERMINAL_FIELDS:
                    if new.get(k) != old.get(k):
                        errors.append(f"{rid}: {k} changed after "
                                      f"{old_st} in log[{i}]")
            elif old_st == "pending_verification" and new_st not in (
                    "pending_verification", "verified", "failed"):
                errors.append(f"{rid}: status {old_st} -> {new_st} "
                              f"in log[{i}] not allowed")
            else:
                # pending 推进时, 已写下的恢复哈希/字节不许改口
                for k in ("restored_hash", "restored_bytes"):
                    if old.get(k) is not None and new.get(k) != old.get(k):
                        errors.append(f"{rid}: {k} changed across logs")
        seen.update(cur)
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    last_pending = pending_by_log[-1] if pending_by_log else []
    last = logs[-1]
    entries = last.get("restores") or []
    out = {**base, "logs": len(logs),
           "restores_seen": len(seen),
           "restores": len(entries),
           "verified": sum(1 for r in entries
                           if r.get("status") == "verified"),
           "failed": sum(1 for r in entries
                         if r.get("status") == "failed"),
           "pending_verification": sum(
               1 for r in entries
               if r.get("status") == "pending_verification"),
           "old_pending_logs": sum(1 for p in pending_by_log[:-1] if p),
           "errors": []}
    if last_pending:
        return {**out, "status": "PENDING_RESTORES_HISTORY",
                "pending": last_pending}
    return {**out, "status": "VALID_RESTORES_HISTORY", "pending": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--history", default=str(ROOT / "RESTORES-HISTORY.json"))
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
    return 0 if res["status"] == "VALID_RESTORES_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
