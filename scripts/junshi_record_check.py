#!/usr/bin/env python3
"""Junshi record check: validate one proposed ledger entry pre-append.

军师盲测 v2 单条入账记录一道闸: lights_check 管一次点灯点哪几格,
ledger_check 管已入账 append-only 账本整链, advance_check 管阶段
推进账; 本件专管拟追加进 LEDGER 的那一条记录 (RECORD.json) 追加前
对现有账本尾的衔接: seq 恰为条数+1, prev_entry_hash 链到链尾,
claimed_before 恰为账本已入账累计, 新格与已入账格不重, 同一次
点灯不重复入账, 入账时刻严格晚于点灯与链尾. 只校验, 永不追加/
入账/点灯/翻真数: VALID_RECORD != 已入账, 追加须主席亲手落真实
账本后再经 ledger_check 整链复验. 真数恒报 0/31, price 恒 null.
无拟追加记录实件 (现况) -> HOLD_NOT_PROPOSED; 无现有账本实件
(现况亦然) -> HOLD_NO_LEDGER, 不在未知链尾上追加. 31 格宇宙与
entry_digest 复用 ledger_check 防口径漂移 (入仓两件同目录).

RECORD 形态 (主席亲签拟追加实件):
{
  "set_id": "junshi-blind-v2",
  "record_id": "junshi-blind-v2-record-<seq>",
  "entry": {
    "seq": 1, "lights_hash": "64位小写 (点灯实件哈希)",
    "lit_cells": ["P1", ...],  # 本条新点亮格, 按 31 格宇宙序
    "claimed_before": "0/31", "claimed_after": "<累计格数>/31",
    "recorded_by": "deeprhys-chair",
    "recorded_at": "ISO时间带时区, 严格晚于点灯与链尾",
    "prev_entry_hash": "链尾 entry_hash, 空账本创世全零",
    "entry_hash": "本条去 entry_hash 规范 JSON sha256"
  },
  "lights_at": "ISO时间带时区 (点灯时刻)",
  "rationale": "<非占位入账理由>",
  "true_number": "0/31", "price": null, "supersedes": null
}
"""
import argparse, json, re, sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CELLS = lc.CELLS
CELL_SET = lc.CELL_SET
GENESIS = lc.GENESIS
HASH_RE = lc.HASH_RE
ID_RE = re.compile(r"^junshi-blind-v2-record-([1-9][0-9]*)$")
TRUE_RE = re.compile(r"^(0|[1-9][0-9]*)/31$")
PLACEHOLDER_RE = re.compile(
    r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
TOP_KEYS = {"set_id", "record_id", "entry", "lights_at", "rationale",
            "true_number", "price", "supersedes", "synthetic",
            "flips_true_number"}
ENTRY_KEYS = {"seq", "lights_hash", "lit_cells", "claimed_before",
              "claimed_after", "recorded_by", "recorded_at",
              "prev_entry_hash", "entry_hash"}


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


def validate(record, ledger=None):
    """VALID_RECORD / HOLD_NOT_PROPOSED / HOLD_NO_LEDGER /
    ALREADY_RECORDED / INVALID. Never appends, never flips."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "appended": False}
    if record is None:
        return {**base, "status": "HOLD_NOT_PROPOSED", "missing": 3,
                "errors": ["no RECORD proposed (not proposed)"]}
    errors = []
    if not isinstance(record, dict):
        return {**base, "status": "INVALID",
                "errors": ["record not object"]}
    cred = lc._cred_keys(record)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(record) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    if record.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if record.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (checker never flips)")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("supersedes") is not None:
        errors.append("supersedes must be null (no silent replacement)")
    if record.get("synthetic") is True:
        errors.append("synthetic record never counts")
    if record.get("flips_true_number") is True:
        errors.append("record must not claim flips_true_number")
    rationale = record.get("rationale")
    if (not isinstance(rationale, str) or len(rationale.strip()) < 8
            or PLACEHOLDER_RE.match(rationale.strip())):
        errors.append("rationale must be a real non-placeholder reason")
    lights_dt = _dt(record.get("lights_at"))
    if lights_dt is None:
        errors.append("lights_at must be ISO with timezone")
    entry = record.get("entry")
    if not isinstance(entry, dict):
        errors.append("entry must be an object")
        entry = {}
    eextra = set(entry) - ENTRY_KEYS
    if eextra:
        errors.append(f"unknown entry fields: {sorted(eextra)}")
    emissing = ENTRY_KEYS - set(entry)
    if emissing:
        errors.append(f"missing entry fields: {sorted(emissing)}")
    seq = entry.get("seq")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 1:
        errors.append("entry.seq must be a positive integer")
        seq = None
    idm = ID_RE.match(str(record.get("record_id") or ""))
    if not idm:
        errors.append("record_id must be junshi-blind-v2-record-<seq>")
    elif seq is not None and int(idm.group(1)) != seq:
        errors.append("record_id number must equal entry.seq")
    lh = str(entry.get("lights_hash") or "")
    if not HASH_RE.match(lh):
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
    before = _num(entry.get("claimed_before"))
    after = _num(entry.get("claimed_after"))
    if before is None or before > 31:
        errors.append("entry.claimed_before must be <n>/31, n<=31")
    if after is None or after > 31:
        errors.append("entry.claimed_after must be <n>/31, n<=31")
    if (before is not None and after is not None
            and after != before + len(set(cells))):
        errors.append(
            f"entry.claimed_after must be {before + len(set(cells))}/31")
    if entry.get("recorded_by") != "deeprhys-chair":
        errors.append("entry.recorded_by must be deeprhys-chair")
    rec_dt = _dt(entry.get("recorded_at"))
    if rec_dt is None:
        errors.append("entry.recorded_at must be ISO with timezone")
    elif lights_dt is not None and rec_dt <= lights_dt:
        errors.append("entry.recorded_at must be strictly after lights_at")
    prev = str(entry.get("prev_entry_hash") or "")
    if not HASH_RE.match(prev):
        errors.append("entry.prev_entry_hash must be 64-char lowercase")
    elif seq == 1 and prev != GENESIS:
        errors.append("seq 1 prev_entry_hash must be genesis")
    elif seq is not None and seq > 1 and prev == GENESIS:
        errors.append("seq>1 prev_entry_hash must chain the ledger tail")
    if seq == 1 and before not in (None, 0):
        errors.append("seq 1 claimed_before must be 0/31")
    eh = str(entry.get("entry_hash") or "")
    if not HASH_RE.match(eh):
        errors.append("entry.entry_hash must be 64-char lowercase")
    elif not eextra and not emissing and eh != lc.entry_digest(entry):
        errors.append("entry.entry_hash does not recompute (tampered)")
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    if ledger is None:
        return {**base, "status": "HOLD_NO_LEDGER", "missing": 1,
                "errors": ["no LEDGER to chain against (tail unknown)"],
                "would_be_after": entry["claimed_after"]}
    led = lc.validate(ledger)
    if led["status"] not in ("VALID_LEDGER", "HOLD_EMPTY"):
        return {**base, "status": "INVALID",
                "errors": [f"ledger not appendable: {led['status']}",
                           *led.get("errors", [])]}
    entries = ledger.get("entries") or []
    if any(e.get("entry_hash") == eh for e in entries):
        return {**base, "status": "ALREADY_RECORDED",
                "errors": ["entry already in ledger (do not re-append)"],
                "recorded_cells": led["recorded_cells"]}
    if seq != len(entries) + 1:
        errors.append(f"entry.seq must be {len(entries) + 1} (tail+1)")
    tail_hash = entries[-1]["entry_hash"] if entries else GENESIS
    if prev != tail_hash:
        errors.append("entry.prev_entry_hash must chain the ledger tail")
    if before != led["recorded_cells"]:
        errors.append(
            f"entry.claimed_before must be {led['recorded_cells']}/31")
    recorded = {c for e in entries for c in e.get("lit_cells", [])}
    overlap = recorded & set(cells)
    if overlap:
        errors.append(f"re-lights recorded cells {sorted(overlap)}")
    if any(e.get("lights_hash") == lh for e in entries):
        errors.append("lights_hash already recorded (same lights twice)")
    if entries and rec_dt <= _dt(entries[-1].get("recorded_at")):
        errors.append("entry.recorded_at must be strictly after tail")
    if errors:
        return {**base, "status": "INVALID", "errors": errors,
                "recorded_cells": led["recorded_cells"]}
    return {**base, "status": "VALID_RECORD", "errors": [],
            "recorded_cells": led["recorded_cells"],
            "would_be_after": entry["claimed_after"]}


def _load(path):
    p = Path(path)
    if not p.exists():
        return None, None
    try:
        return json.loads(p.read_text(encoding="utf-8")), None
    except (OSError, ValueError) as exc:
        return None, str(exc)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--record", default=str(ROOT / "RECORD.json"))
    ap.add_argument("--ledger", default=str(ROOT / "LEDGER.json"))
    args = ap.parse_args(argv)
    record, err = _load(args.record)
    if err:
        print(json.dumps({"status": "UNREADABLE", "error": err,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    ledger, err = _load(args.ledger)
    if err:
        print(json.dumps({"status": "UNREADABLE", "error": err,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    out = validate(record, ledger)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["status"] == "VALID_RECORD" else 1


if __name__ == "__main__":
    sys.exit(main())
