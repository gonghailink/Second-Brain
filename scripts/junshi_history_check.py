#!/usr/bin/env python3
"""Junshi history check: validate the true-number snapshot history.

军师盲测 v2 观测快照史一道闸: ledger_check 管点灯后真数入账的
append-only 账本链, advance_check 管阶段推进账, registry_check 管
总登记册索引, stage_check 管单步推进; 本件专管历次观测快照排成的
历史本身 (HISTORY.json): 每个时点观测到的阶段/已点亮格/真数,
阶段只进不退, 已点亮格只增不减不重数, 真数分子与格数逐字对平,
哈希链防改史/删快照/重排, 声明最新值与尾快照对版. 只校验, 永不
记快照/点灯/入账/翻真数: VALID_HISTORY != 已翻数, 真数恒报 0/31
(现况无历史实件 -> HOLD_NOT_RECORDED), price 恒 null. 给了账本
实件才与之互证 (尾快照格集须等于账本已入账格集, 史不能先于入账
宣称已亮). 31 格宇宙复用 ledger_check 防口径漂移 (入仓同目录;
仓内语义线已有 scripts/history_check.py, 本件须改名如
scripts/junshi_history_check.py 防撞名).

HISTORY 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "history_id": "junshi-blind-v2-history-<n>",
  "recorded_by": "deeprhys-chair",
  "recorded_at": "ISO时间带时区, 不早于末快照",
  "snapshots": [{
    "seq": 1, "snapshot_id": "junshi-blind-v2-snapshot-1",
    "observed_at": "ISO时间带时区, 严格递增",
    "observed_by": "deeprhys-chair",
    "stage": "<11 阶段之一或 null (未起步)>",
    "lit_cells": ["P1", ...],  # 累计已点亮格, 按 31 格宇宙序
    "true_number": "<len(lit_cells)>/31",
    "source_hash": "64位小写 (本次观测证据哈希, 不重复)",
    "prev_snapshot_hash": "创世全零, 其后链上一条 snapshot_hash",
    "snapshot_hash": "本条去 snapshot_hash 规范 JSON sha256"
  }],
  "declared_latest_stage": "<末快照 stage>",
  "declared_latest_true_number": "<末快照 true_number>",
  "declared_snapshot_count": 1,
  "snapshots_hash": "snapshots 规范 JSON sha256",
  "true_number": "0/31", "price": null, "supersedes": null
}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CELLS = lc.CELLS
CELL_SET = lc.CELL_SET
CELL_ORDER = {c: i for i, c in enumerate(CELLS)}
GENESIS = lc.GENESIS
HASH_RE = lc.HASH_RE
STAGES = ["roles", "capability", "authoring_order", "questions", "seal",
          "dispatch", "submit", "unseal", "scores", "judgement", "lights"]
STAGE_RANK = {s: i for i, s in enumerate(STAGES)}
ID_RE = re.compile(r"^junshi-blind-v2-history-[1-9][0-9]*$")
SNAP_ID_RE = re.compile(r"^junshi-blind-v2-snapshot-([1-9][0-9]*)$")
TOP_KEYS = {"set_id", "history_id", "recorded_by", "recorded_at",
            "snapshots", "declared_latest_stage",
            "declared_latest_true_number", "declared_snapshot_count",
            "snapshots_hash", "true_number", "price", "supersedes",
            "synthetic", "flips_true_number"}
SNAP_KEYS = {"seq", "snapshot_id", "observed_at", "observed_by", "stage",
             "lit_cells", "true_number", "source_hash",
             "prev_snapshot_hash", "snapshot_hash"}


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


def snapshot_digest(snap):
    body = {k: v for k, v in snap.items() if k != "snapshot_hash"}
    return hashlib.sha256(_canon(body)).hexdigest()


def validate(history, ledger=None):
    """VALID_HISTORY / HOLD_NOT_RECORDED / HOLD_EMPTY / INVALID.
    Never records, never lights, never flips."""
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False,
            "latest_true_number": "0/31", "latest_stage": None,
            "snapshot_count": 0}
    if history is None:
        return {**base, "status": "HOLD_NOT_RECORDED", "missing": 3,
                "errors": ["no HISTORY registration (not recorded)"]}
    errors = []
    if not isinstance(history, dict):
        return {**base, "status": "INVALID",
                "errors": ["history not object"]}
    cred = lc._cred_keys(history)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    unknown_top = sorted(set(history) - TOP_KEYS)
    if unknown_top:
        errors.append(f"unknown top fields: {unknown_top}")
    if history.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not ID_RE.match(str(history.get("history_id") or "")):
        errors.append("history_id must be junshi-blind-v2-history-<n>")
    if history.get("recorded_by") != "deeprhys-chair":
        errors.append("recorded_by must be deeprhys-chair (chair only)")
    rec_dt = _dt(history.get("recorded_at"))
    if rec_dt is None:
        errors.append("recorded_at must be ISO with timezone")
    if history.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (checker never flips)")
    if history.get("price") is not None:
        errors.append("price must be null")
    if history.get("synthetic") is True:
        errors.append("synthetic history never counts")
    if history.get("flips_true_number") is True:
        errors.append("history must not claim flips_true_number")
    snaps = history.get("snapshots")
    if not isinstance(snaps, list):
        errors.append("snapshots must be a list")
        snaps = []
    if not snaps and not errors:
        return {**base, "status": "HOLD_EMPTY",
                "errors": ["history registered but zero snapshots"]}
    seen_cells, seen_source = set(), set()
    prev_hash, prev_dt, prev_rank = GENESIS, None, -1
    latest_stage, latest_true = None, "0/31"
    for i, s in enumerate(snaps):
        tag = f"snapshots[{i}]"
        if not isinstance(s, dict):
            errors.append(f"{tag} not object")
            continue
        unknown = sorted(set(s) - SNAP_KEYS)
        if unknown:
            errors.append(f"{tag} unknown fields: {unknown}")
        if s.get("seq") != i + 1:
            errors.append(f"{tag}.seq must be {i + 1} (no gap/reuse)")
        m = SNAP_ID_RE.match(str(s.get("snapshot_id") or ""))
        if not m or int(m.group(1)) != i + 1:
            errors.append(f"{tag}.snapshot_id must match its seq")
        if s.get("observed_by") != "deeprhys-chair":
            errors.append(f"{tag}.observed_by must be deeprhys-chair")
        odt = _dt(s.get("observed_at"))
        if odt is None:
            errors.append(f"{tag}.observed_at must be ISO with timezone")
        else:
            if prev_dt is not None and odt <= prev_dt:
                errors.append(f"{tag}.observed_at must strictly increase")
            if rec_dt is not None and odt > rec_dt:
                errors.append(f"{tag}.observed_at after history recorded_at")
            prev_dt = odt
        stage = s.get("stage")
        if stage is not None and stage not in STAGE_RANK:
            errors.append(f"{tag}.stage unknown: {stage!r}")
            rank = prev_rank
        else:
            rank = -1 if stage is None else STAGE_RANK[stage]
            if rank < prev_rank:
                errors.append(f"{tag}.stage goes backwards "
                              f"({stage!r} after rank {prev_rank})")
            prev_rank = max(prev_rank, rank)
        latest_stage = stage
        cells = s.get("lit_cells")
        if not isinstance(cells, list) or not all(
                isinstance(c, str) for c in cells or []):
            errors.append(f"{tag}.lit_cells must be a list")
            cells = []
        bad = [c for c in cells if c not in CELL_SET]
        if bad:
            errors.append(f"{tag} unknown cells: {sorted(set(bad))}")
        if len(cells) != len(set(cells)):
            errors.append(f"{tag}.lit_cells must not repeat")
        if cells != sorted(cells, key=lambda c: CELL_ORDER.get(c, 99)):
            errors.append(f"{tag}.lit_cells must follow cell-universe order")
        lost = seen_cells - set(cells)
        if lost:
            errors.append(f"{tag} loses lit cells {sorted(lost)} "
                          "(lit only grows, never un-lights)")
        seen_cells = set(cells) | seen_cells
        if cells and stage != "lights":
            errors.append(f"{tag} claims lit cells before lights stage")
        want_true = f"{len(set(cells))}/31"
        if s.get("true_number") != want_true:
            errors.append(f"{tag}.true_number must be {want_true}")
        latest_true = want_true
        sh = str(s.get("source_hash") or "")
        if not HASH_RE.match(sh):
            errors.append(f"{tag}.source_hash must be 64-char lowercase")
        elif sh in seen_source:
            errors.append(f"{tag}.source_hash repeats (same evidence twice)")
        seen_source.add(sh)
        if s.get("prev_snapshot_hash") != prev_hash:
            errors.append(f"{tag}.prev_snapshot_hash breaks the chain")
        hh = str(s.get("snapshot_hash") or "")
        if not HASH_RE.match(hh):
            errors.append(f"{tag}.snapshot_hash must be 64-char lowercase")
        elif hh != snapshot_digest(s):
            errors.append(f"{tag}.snapshot_hash does not recompute "
                          "(tampered)")
        prev_hash = hh
    if snaps:
        if history.get("declared_latest_stage") != latest_stage:
            errors.append("declared_latest_stage must match tail snapshot")
        if history.get("declared_latest_true_number") != latest_true:
            errors.append("declared_latest_true_number must be "
                          f"{latest_true}")
        if history.get("declared_snapshot_count") != len(snaps):
            errors.append("declared_snapshot_count must match snapshots")
        want_hash = hashlib.sha256(_canon(snaps)).hexdigest()
        if history.get("snapshots_hash") != want_hash:
            errors.append("snapshots_hash does not recompute (drift)")
    if ledger is not None:
        led = lc.validate(ledger)
        if led["status"] not in ("VALID_LEDGER", "HOLD_EMPTY"):
            errors.append(f"ledger cross-check fails: {led['status']}")
        else:
            led_cells = set()
            for e in ledger.get("entries") or []:
                if isinstance(e, dict):
                    led_cells |= set(e.get("lit_cells") or [])
            if led_cells != seen_cells:
                errors.append("tail lit cells must equal ledger recorded "
                              f"cells (history {sorted(seen_cells)} vs "
                              f"ledger {sorted(led_cells)})")
    out = {**base, "latest_true_number": latest_true,
           "latest_stage": latest_stage, "snapshot_count": len(snaps),
           "lit_cells": sorted(seen_cells,
                               key=lambda c: CELL_ORDER.get(c, 99))}
    if errors:
        return {**out, "status": "INVALID", "errors": errors}
    return {**out, "status": "VALID_HISTORY", "errors": []}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--history", default=str(ROOT / "HISTORY.json"))
    ap.add_argument("--ledger", default=None,
                    help="optional LEDGER.json to cross-check tail cells")
    args = ap.parse_args(argv)
    p = Path(args.history)
    if not p.exists():
        print(json.dumps(validate(None), ensure_ascii=False))
        return 1
    try:
        history = json.loads(p.read_text(encoding="utf-8"))
        ledger = None
        if args.ledger:
            ledger = json.loads(Path(args.ledger).read_text(
                encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"status": "UNREADABLE", "error": str(exc),
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    out = validate(history, ledger)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["status"] == "VALID_HISTORY" else 1


if __name__ == "__main__":
    sys.exit(main())
