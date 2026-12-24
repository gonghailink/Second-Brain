#!/usr/bin/env python3
"""Junshi append check: validate one ledger-append receipt.

军师盲测 v2 入账追加回执一道闸: record_check 管拟追加条目追加前对
链尾的衔接, ledger_check 管追加后 append-only 账本整链; 本件专管
追加操作本身的回执 (APPEND.json): before -> after 恰增一条, 历史
前缀逐字不改, 追加条目逐字为 after 尾条, before/after 摘要 (条数/
尾哈希/entries_hash/声明真数) 与实件对版, 同一条目/同一 append_id
不重复追加. 只校验, 永不追加/入账/点灯/翻真数: VALID_APPEND !=
本件已追加, 真数恒报 0/31, price 恒 null. 无回执实件 (现况) ->
HOLD_NOT_APPENDED. 格宇宙/entry_digest/条目键复用 ledger_check 与
record_check 防口径漂移 (入仓同目录). 入仓注意: 仓内已有语义线
scripts/append_check.py, 本件须改名 (如 scripts/junshi_append_check.py)
防撞名.

APPEND 形态 (主席亲签回执实件):
{
  "set_id": "junshi-blind-v2",
  "append_id": "junshi-blind-v2-append-<seq>",
  "appended_by": "deeprhys-chair",
  "appended_at": "ISO时间带时区, 严格晚于 entry.recorded_at",
  "entry": { 与 RECORD.entry 同形: seq/lights_hash/lit_cells/
             claimed_before/claimed_after/recorded_by/recorded_at/
             prev_entry_hash/entry_hash },
  "before": {"ledger_id": "...", "entries_count": 0,
             "tail_hash": "创世全零或链尾 entry_hash",
             "entries_hash": "before entries 规范 JSON sha256",
             "declared_true_number": "0/31"},
  "after":  {"ledger_id": "同 before", "entries_count": 1,
             "tail_hash": "恰为 entry.entry_hash",
             "entries_hash": "after entries 规范 JSON sha256",
             "declared_true_number": "恰为 entry.claimed_after"},
  "rationale": "<非占位追加理由>",
  "true_number": "0/31", "price": null, "supersedes": null
}
可选互证: --before/--after 给 LEDGER 实件逐项对版 (after 前缀须与
before 条目逐字相等, 改史停手; 只给 after 时由其前缀派生 before
摘要对版), --record 给 RECORD 实件须经 record_check 验为
VALID_RECORD (无 before 实件时 HOLD_NO_LEDGER) 且 entry 逐字相等.
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc
import record_check as rc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CELLS = lc.CELLS
CELL_SET = lc.CELL_SET
GENESIS = lc.GENESIS
HASH_RE = lc.HASH_RE
ID_RE = re.compile(r"^junshi-blind-v2-append-([1-9][0-9]*)$")
TRUE_RE = re.compile(r"^(0|[1-9][0-9]*)/31$")
TOP_KEYS = {"set_id", "append_id", "appended_by", "appended_at", "entry",
            "before", "after", "rationale", "true_number", "price",
            "supersedes", "synthetic", "template", "voided",
            "flips_true_number"}
SUMMARY_KEYS = {"ledger_id", "entries_count", "tail_hash",
                "entries_hash", "declared_true_number"}


def _dt(x):
    if not isinstance(x, str) or not x.strip():
        return None
    try:
        d = datetime.fromisoformat(x.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo is not None else None


def _num(x):
    m = TRUE_RE.match(x) if isinstance(x, str) else None
    return int(m.group(1)) if m else None


def _entries_hash(entries):
    return hashlib.sha256(lc._canon(entries)).hexdigest()


def _summary_errors(name, s):
    errors = []
    if not isinstance(s, dict):
        return [f"{name} must be an object"]
    extra = set(s) - SUMMARY_KEYS
    missing = SUMMARY_KEYS - set(s)
    if extra:
        errors.append(f"{name} unknown fields: {sorted(extra)}")
    if missing:
        errors.append(f"{name} missing fields: {sorted(missing)}")
    if not lc.ID_RE.match(str(s.get("ledger_id") or "")):
        errors.append(f"{name}.ledger_id shape invalid")
    n = s.get("entries_count")
    if not isinstance(n, int) or isinstance(n, bool) or n < 0:
        errors.append(f"{name}.entries_count must be a non-negative int")
    for k in ("tail_hash", "entries_hash"):
        if not HASH_RE.match(str(s.get(k) or "")):
            errors.append(f"{name}.{k} must be 64-char lowercase")
    d = _num(s.get("declared_true_number"))
    if d is None or d > 31:
        errors.append(f"{name}.declared_true_number must be <n>/31")
    return errors


def _ledger_summary(ledger):
    entries = ledger.get("entries") or []
    return {"ledger_id": ledger.get("ledger_id"),
            "entries_count": len(entries),
            "tail_hash": (entries[-1]["entry_hash"]
                          if entries else GENESIS),
            "entries_hash": _entries_hash(entries),
            "declared_true_number": ledger.get("declared_true_number")}


def validate(receipt, before_ledger=None, after_ledger=None,
             record=None, prior_appends=None):
    """VALID_APPEND / HOLD_NOT_APPENDED / ALREADY_APPENDED / INVALID.
    Never appends, never flips."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "appended": False}
    if receipt is None:
        return {**base, "status": "HOLD_NOT_APPENDED", "missing": 3,
                "errors": ["no APPEND receipt (not appended)"]}
    errors = []
    if not isinstance(receipt, dict):
        return {**base, "status": "INVALID",
                "errors": ["receipt not object"]}
    cred = lc._cred_keys(receipt)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(receipt) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    if receipt.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if receipt.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (checker never flips)")
    if receipt.get("price") is not None:
        errors.append("price must be null")
    if receipt.get("supersedes") is not None:
        errors.append("supersedes must be null (no silent replacement)")
    if receipt.get("synthetic") is True or receipt.get("template") is True:
        errors.append("synthetic/template receipt never counts")
    if receipt.get("voided") is True:
        errors.append("voided set must not append")
    if receipt.get("flips_true_number") is True:
        errors.append("receipt must not claim flips_true_number")
    if receipt.get("appended_by") != "deeprhys-chair":
        errors.append("appended_by must be deeprhys-chair (chair only)")
    rationale = receipt.get("rationale")
    if (not isinstance(rationale, str) or len(rationale.strip()) < 8
            or rc.PLACEHOLDER_RE.match(rationale.strip())):
        errors.append("rationale must be a real non-placeholder reason")
    appended_dt = _dt(receipt.get("appended_at"))
    if appended_dt is None:
        errors.append("appended_at must be ISO with timezone")

    entry = receipt.get("entry")
    if not isinstance(entry, dict):
        errors.append("entry must be an object")
        entry = {}
    eextra = set(entry) - rc.ENTRY_KEYS
    emissing = rc.ENTRY_KEYS - set(entry)
    if eextra:
        errors.append(f"unknown entry fields: {sorted(eextra)}")
    if emissing:
        errors.append(f"missing entry fields: {sorted(emissing)}")
    seq = entry.get("seq")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 1:
        errors.append("entry.seq must be a positive integer")
        seq = None
    idm = ID_RE.match(str(receipt.get("append_id") or ""))
    if not idm:
        errors.append("append_id must be junshi-blind-v2-append-<seq>")
    elif seq is not None and int(idm.group(1)) != seq:
        errors.append("append_id number must equal entry.seq")
    if not HASH_RE.match(str(entry.get("lights_hash") or "")):
        errors.append("entry.lights_hash must be 64-char lowercase")
    cells = entry.get("lit_cells")
    if (not isinstance(cells, list) or not cells
            or not all(isinstance(c, str) for c in cells or [])):
        errors.append("entry.lit_cells must be a non-empty list")
        cells = []
    unknown = [c for c in cells if c not in CELL_SET]
    if unknown:
        errors.append(f"unknown cells: {sorted(set(unknown))}")
    if len(cells) != len(set(cells)):
        errors.append("entry.lit_cells must not repeat")
    ordered = [c for c in CELLS if c in set(cells)]
    if cells and not unknown and cells != ordered:
        errors.append("entry.lit_cells must follow 31-cell universe order")
    before_num = _num(entry.get("claimed_before"))
    after_num = _num(entry.get("claimed_after"))
    if before_num is None or before_num > 31:
        errors.append("entry.claimed_before must be <n>/31, n<=31")
    if after_num is None or after_num > 31:
        errors.append("entry.claimed_after must be <n>/31, n<=31")
    if (before_num is not None and after_num is not None
            and after_num != before_num + len(set(cells))):
        errors.append(
            f"entry.claimed_after must be "
            f"{before_num + len(set(cells))}/31")
    if entry.get("recorded_by") != "deeprhys-chair":
        errors.append("entry.recorded_by must be deeprhys-chair")
    rec_dt = _dt(entry.get("recorded_at"))
    if rec_dt is None:
        errors.append("entry.recorded_at must be ISO with timezone")
    elif appended_dt is not None and appended_dt <= rec_dt:
        errors.append(
            "appended_at must be strictly after entry.recorded_at")
    prev = str(entry.get("prev_entry_hash") or "")
    if not HASH_RE.match(prev):
        errors.append("entry.prev_entry_hash must be 64-char lowercase")
    eh = str(entry.get("entry_hash") or "")
    if not HASH_RE.match(eh):
        errors.append("entry.entry_hash must be 64-char lowercase")
    elif not eextra and not emissing and eh != lc.entry_digest(entry):
        errors.append("entry.entry_hash does not recompute (tampered)")

    before, after = receipt.get("before"), receipt.get("after")
    errors += _summary_errors("before", before)
    errors += _summary_errors("after", after)
    if isinstance(before, dict) and isinstance(after, dict):
        bn, an = before.get("entries_count"), after.get("entries_count")
        if isinstance(bn, int) and isinstance(an, int) \
                and not isinstance(bn, bool) \
                and not isinstance(an, bool):
            if an != bn + 1:
                errors.append(
                    "after.entries_count must be before+1 (exactly one)")
            if seq is not None and seq != bn + 1:
                errors.append("entry.seq must be before.entries_count+1")
        if before.get("ledger_id") != after.get("ledger_id"):
            errors.append("before/after ledger_id must match")
        if before.get("tail_hash") != prev:
            errors.append("before.tail_hash must equal prev_entry_hash")
        if after.get("tail_hash") != eh:
            errors.append("after.tail_hash must equal entry.entry_hash")
        if before.get("entries_hash") == after.get("entries_hash"):
            errors.append("before/after entries_hash must differ")
        if before.get("declared_true_number") != \
                entry.get("claimed_before"):
            errors.append(
                "before.declared must equal entry.claimed_before")
        if after.get("declared_true_number") != \
                entry.get("claimed_after"):
            errors.append("after.declared must equal entry.claimed_after")
        if bn == 0 and before.get("tail_hash") != GENESIS:
            errors.append("empty before tail_hash must be genesis")
        if isinstance(bn, int) and bn > 0 \
                and before.get("tail_hash") == GENESIS:
            errors.append("non-empty before tail_hash must not be genesis")
    if errors:
        return {**base, "status": "INVALID", "errors": errors}

    # 幂等: 同 append_id+entry_hash 已登记不重复追加; 任一单撞判错
    for p in prior_appends or []:
        if not isinstance(p, dict):
            return {**base, "status": "INVALID",
                    "errors": ["prior_appends entries must be objects"]}
        same_id = p.get("append_id") == receipt.get("append_id")
        same_hash = p.get("entry_hash") == eh
        if same_id and same_hash:
            return {**base, "status": "ALREADY_APPENDED",
                    "errors": ["append already registered "
                               "(do not re-append)"]}
        if same_id or same_hash:
            return {**base, "status": "INVALID",
                    "errors": ["append_id/entry_hash reuse conflict"]}

    if before_ledger is not None:
        led = lc.validate(before_ledger)
        if led["status"] not in ("VALID_LEDGER", "HOLD_EMPTY"):
            errors.append(f"before ledger invalid: {led['status']}")
            errors += led.get("errors", [])
        else:
            entries = before_ledger.get("entries") or []
            if any(e.get("entry_hash") == eh for e in entries):
                return {**base, "status": "ALREADY_APPENDED",
                        "errors": ["entry already in before ledger"],
                        "recorded_cells": led["recorded_cells"]}
            if _ledger_summary(before_ledger) != before:
                errors.append("before summary drifts from before ledger")
            bdt = _dt(before_ledger.get("recorded_at"))
            if bdt is not None and appended_dt <= bdt:
                errors.append("appended_at must be after before "
                              "ledger recorded_at")
    if after_ledger is not None:
        led = lc.validate(after_ledger)
        if led["status"] != "VALID_LEDGER":
            errors.append(f"after ledger invalid: {led['status']}")
            errors += led.get("errors", [])
        else:
            entries = after_ledger.get("entries") or []
            if _ledger_summary(after_ledger) != after:
                errors.append("after summary drifts from after ledger")
            if not entries or entries[-1] != entry:
                errors.append(
                    "after tail entry must equal receipt entry verbatim")
            prefix = entries[:-1]
            if before_ledger is not None:
                if prefix != (before_ledger.get("entries") or []):
                    errors.append(
                        "after prefix must equal before entries "
                        "verbatim (history rewritten)")
            else:
                derived = {"ledger_id": after_ledger.get("ledger_id"),
                           "entries_count": len(prefix),
                           "tail_hash": (prefix[-1]["entry_hash"]
                                         if prefix else GENESIS),
                           "entries_hash": _entries_hash(prefix),
                           "declared_true_number":
                               entry.get("claimed_before")}
                if derived != before:
                    errors.append(
                        "before summary drifts from after prefix")
            adt = _dt(after_ledger.get("recorded_at"))
            if adt is not None and appended_dt > adt:
                errors.append("appended_at after after ledger "
                              "recorded_at")
    if record is not None:
        rec = rc.validate(record, before_ledger)
        if rec["status"] == "ALREADY_RECORDED":
            return {**base, "status": "ALREADY_APPENDED",
                    "errors": ["record already recorded in ledger"]}
        if rec["status"] not in ("VALID_RECORD", "HOLD_NO_LEDGER"):
            errors.append(f"record invalid: {rec['status']}")
            errors += rec.get("errors", [])
        elif record.get("entry") != entry:
            errors.append("record entry must equal receipt entry")
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    return {**base, "status": "VALID_APPEND", "errors": [],
            "appended_cells": len(set(cells)),
            "would_be_after": entry["claimed_after"]}


def _load(path, required=False):
    p = Path(path)
    if not p.exists():
        return None, ("missing: " + str(p)) if required else None
    try:
        return json.loads(p.read_text(encoding="utf-8")), None
    except (OSError, ValueError) as exc:
        return None, str(exc)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--append", default=str(ROOT / "APPEND.json"))
    ap.add_argument("--before", default=str(ROOT / "LEDGER.before.json"))
    ap.add_argument("--after", default=str(ROOT / "LEDGER.json"))
    ap.add_argument("--record", default=str(ROOT / "RECORD.json"))
    args = ap.parse_args(argv)
    receipt, err = _load(args.append)
    parts = {}
    if not err:
        for name in ("before", "after", "record"):
            parts[name], err = _load(getattr(args, name))
            if err:
                break
    if err:
        print(json.dumps({"status": "UNREADABLE", "error": err,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    out = validate(receipt, parts.get("before"), parts.get("after"),
                   parts.get("record"))
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["status"] == "VALID_APPEND" else 1


if __name__ == "__main__":
    sys.exit(main())
