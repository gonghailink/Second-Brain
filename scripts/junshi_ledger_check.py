#!/usr/bin/env python3
"""Junshi ledger check: validate the append-only true-number ledger.

军师盲测 v2 真数入账账本一道闸: lights_check 管一次点灯点哪几格,
advance_check 管阶段推进账, registry_check 管总登记册索引; 本件专管
点灯之后真数怎么入账的 append-only 账本链本身 (LEDGER.json):
每条入账引用一次点灯实件哈希、新点亮格、入账前/后真数, 累计格
只增不减不重数, 哈希链防改史/删条/重排, 声明当前真数与派生对版.
只校验, 永不入账/点灯/翻真数: 校验 VALID_LEDGER != 本件已翻数,
真数恒报 0/31 (现况无账本实件 -> HOLD_NOT_RECORDED), price 恒 null.
入仓注意: 仓内已有语义线 scripts/semantic_ledger_check.py 与 CI 线
scripts/ledger_check.py, 本件须改名 (如 scripts/junshi_ledger_check.py)
防撞名.

LEDGER 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "ledger_id": "junshi-blind-v2-ledger-<n>",
  "recorded_by": "deeprhys-chair",
  "recorded_at": "ISO时间带时区",
  "entries": [{
    "seq": 1, "lights_hash": "64位小写 (点灯实件哈希)",
    "lit_cells": ["P1", ...],  # 本条新点亮格, 31 格宇宙子集
    "claimed_before": "0/31", "claimed_after": "<累计格数>/31",
    "recorded_by": "deeprhys-chair",
    "recorded_at": "ISO时间带时区, 严格递增",
    "prev_entry_hash": "创世全零, 其后链上一条 entry_hash",
    "entry_hash": "本条去 entry_hash 规范 JSON sha256"
  }],
  "declared_true_number": "<末条 claimed_after, 空账本 0/31>",
  "entries_hash": "entries 规范 JSON sha256",
  "true_number": "0/31", "price": null, "supersedes": null
}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CELLS = ([f"P{i}" for i in range(1, 8)] + [f"G{i}" for i in range(1, 8)]
         + [f"L{i}" for i in range(1, 9)] + [f"N{i}" for i in range(1, 7)]
         + [f"X{i}" for i in range(1, 4)])
CELL_SET = set(CELLS)
GENESIS = "0" * 64
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ID_RE = re.compile(r"^junshi-blind-v2-ledger-[1-9][0-9]*$")
TRUE_RE = re.compile(r"^([0-9]+)/31$")
CRED_KEYS = {"api_key", "apikey", "token", "secret", "password",
             "credential", "credentials", "private_key", "access_token",
             "refresh_token", "authorization", "cookie", "session"}


def _cred_keys(obj, path=""):
    found = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            kp = f"{path}.{k}" if path else str(k)
            if str(k).lower() in CRED_KEYS:
                found.append(kp)
            found += _cred_keys(v, kp)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            found += _cred_keys(v, f"{path}[{i}]")
    return found


def _dt(x):
    if not isinstance(x, str) or not x.strip():
        return None
    try:
        d = datetime.fromisoformat(x.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo is not None else None


def _canon(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False).encode("utf-8")


def entry_digest(entry):
    body = {k: v for k, v in entry.items() if k != "entry_hash"}
    return hashlib.sha256(_canon(body)).hexdigest()


def validate(ledger):
    """status: VALID_LEDGER / HOLD_NOT_RECORDED / HOLD_EMPTY / INVALID."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded_cells": 0}
    if ledger is None:
        return {**base, "status": "HOLD_NOT_RECORDED", "missing": 3,
                "errors": ["no LEDGER registration (not recorded)"]}
    errors = []
    if not isinstance(ledger, dict):
        return {**base, "status": "INVALID", "errors": ["ledger not object"]}
    cred = _cred_keys(ledger)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    if ledger.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not ID_RE.match(str(ledger.get("ledger_id") or "")):
        errors.append("ledger_id must be junshi-blind-v2-ledger-<n>")
    if ledger.get("recorded_by") != "deeprhys-chair":
        errors.append("recorded_by must be deeprhys-chair (chair only)")
    rec_dt = _dt(ledger.get("recorded_at"))
    if rec_dt is None:
        errors.append("recorded_at must be ISO with timezone")
    if ledger.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (checker never flips)")
    if ledger.get("price") is not None:
        errors.append("price must be null")
    if ledger.get("synthetic") is True:
        errors.append("synthetic ledger never counts")
    entries = ledger.get("entries")
    if not isinstance(entries, list):
        errors.append("entries must be a list")
        entries = []
    if not entries and not errors:
        return {**base, "status": "HOLD_EMPTY",
                "errors": ["ledger registered but zero entries"]}
    seen_cells, seen_lights = set(), set()
    prev_hash, prev_dt, prev_after = GENESIS, None, "0/31"
    for i, e in enumerate(entries):
        tag = f"entries[{i}]"
        if not isinstance(e, dict):
            errors.append(f"{tag} not object")
            continue
        if e.get("seq") != i + 1:
            errors.append(f"{tag}.seq must be {i + 1} (no gap/reuse)")
        lh = str(e.get("lights_hash") or "")
        if not HASH_RE.match(lh):
            errors.append(f"{tag}.lights_hash must be 64-char lowercase")
        elif lh in seen_lights:
            errors.append(f"{tag}.lights_hash repeats (same lights twice)")
        seen_lights.add(lh)
        cells = e.get("lit_cells")
        if not isinstance(cells, list) or not cells or not all(
                isinstance(c, str) for c in cells or []):
            errors.append(f"{tag}.lit_cells must be a non-empty list")
            cells = []
        unknown = [c for c in cells if c not in CELL_SET]
        if unknown:
            errors.append(f"{tag} unknown cells: {sorted(set(unknown))}")
        if len(cells) != len(set(cells)):
            errors.append(f"{tag}.lit_cells must not repeat")
        overlap = seen_cells & set(cells)
        if overlap:
            errors.append(f"{tag} re-lights recorded cells {sorted(overlap)}")
        seen_cells |= set(cells)
        if e.get("claimed_before") != prev_after:
            errors.append(f"{tag}.claimed_before must chain {prev_after}")
        want_after = f"{len(seen_cells)}/31"
        if e.get("claimed_after") != want_after:
            errors.append(f"{tag}.claimed_after must be {want_after}")
        prev_after = want_after
        if e.get("recorded_by") != "deeprhys-chair":
            errors.append(f"{tag}.recorded_by must be deeprhys-chair")
        edt = _dt(e.get("recorded_at"))
        if edt is None:
            errors.append(f"{tag}.recorded_at must be ISO with timezone")
        else:
            if prev_dt is not None and edt <= prev_dt:
                errors.append(f"{tag}.recorded_at must strictly increase")
            if rec_dt is not None and edt > rec_dt:
                errors.append(f"{tag}.recorded_at after ledger recorded_at")
            prev_dt = edt
        if e.get("prev_entry_hash") != prev_hash:
            errors.append(f"{tag}.prev_entry_hash breaks the chain")
        eh = str(e.get("entry_hash") or "")
        if not HASH_RE.match(eh):
            errors.append(f"{tag}.entry_hash must be 64-char lowercase")
        elif eh != entry_digest(e):
            errors.append(f"{tag}.entry_hash does not recompute (tampered)")
        prev_hash = eh
    if ledger.get("declared_true_number") != prev_after:
        errors.append(f"declared_true_number must be {prev_after}")
    eh_all = hashlib.sha256(_canon(entries)).hexdigest()
    if ledger.get("entries_hash") != eh_all:
        errors.append("entries_hash does not recompute (drift)")
    if errors:
        return {**base, "status": "INVALID", "errors": errors,
                "recorded_cells": len(seen_cells)}
    return {**base, "status": "VALID_LEDGER", "errors": [],
            "recorded_cells": len(seen_cells),
            "declared_true_number": prev_after}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--ledger", default=str(ROOT / "LEDGER.json"))
    args = ap.parse_args(argv)
    p = Path(args.ledger)
    if not p.exists():
        out = validate(None)
        print(json.dumps(out, ensure_ascii=False))
        return 1
    try:
        ledger = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "UNREADABLE", "error": str(exc),
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    out = validate(ledger)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["status"] == "VALID_LEDGER" else 1


if __name__ == "__main__":
    sys.exit(main())
