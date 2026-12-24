#!/usr/bin/env python3
"""Junshi snapshot check: validate one current-state snapshot.

军师盲测 v2 当前快照一道闸: history_check 管历次观测快照排成的
历史链, ledger_check 管真数入账账本, registry_check 管总登记册;
本件专管单张当前快照本身 (SNAPSHOT.json): 某一时点观测到的阶段/
已点亮格/真数自洽, 观测时刻不超未来且不过期 (过期明报 STALE
不冒充现况), 点灯前阶段不许宣称已亮格, 亮格须经账本互证
(无账本不许凭快照宣称亮格). 给了历史实件再与史尾互证: 快照
不得早于史尾、阶段不倒退、亮格不回退, 同时刻须与史尾逐字
一致. 只校验, 永不记快照/点灯/入账/翻真数: VALID_SNAPSHOT
!= 已翻数, 真数恒报 0/31 (现况无快照实件 -> HOLD_NOT_RECORDED),
price 恒 null. 31 格宇宙复用 ledger_check 防口径漂移 (入仓同
目录; 仓内备份线已有 scripts/snapshot_check.py, 本件须改名如
scripts/junshi_snapshot_check.py 防撞名).

SNAPSHOT 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "snapshot_id": "junshi-blind-v2-current-snapshot-<n>",
  "observed_at": "ISO时间带时区, 不超未来容差, 不过期",
  "observed_by": "deeprhys-chair",
  "stage": "<11 阶段之一或 null (未起步)>",
  "lit_cells": ["P1", ...],  # 累计已点亮格, 按 31 格宇宙序;
                              # 非空须账本互证且 stage=lights
  "declared_true_number": "<len(lit_cells)>/31",
  "source_hash": "64位小写 (本次观测证据哈希)",
  "rationale": "<非占位观测理由>",
  "snapshot_hash": "本件去 snapshot_hash 规范 JSON sha256",
  "true_number": "0/31", "price": null, "supersedes": null
}
"""
import argparse, hashlib, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ledger_check as lc

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CELLS = lc.CELLS
CELL_SET = lc.CELL_SET
CELL_ORDER = {c: i for i, c in enumerate(CELLS)}
HASH_RE = lc.HASH_RE
STAGES = ["roles", "capability", "authoring_order", "questions", "seal",
          "dispatch", "submit", "unseal", "scores", "judgement", "lights"]
STAGE_RANK = {s: i for i, s in enumerate(STAGES)}
ID_RE = re.compile(r"^junshi-blind-v2-current-snapshot-[1-9][0-9]*$")
PLACEHOLDER_RE = re.compile(
    r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
TOP_KEYS = {"set_id", "snapshot_id", "observed_at", "observed_by",
            "stage", "lit_cells", "declared_true_number", "source_hash",
            "rationale", "snapshot_hash", "true_number", "price",
            "supersedes", "synthetic", "flips_true_number"}
FUTURE_TOLERANCE = timedelta(minutes=5)
DEFAULT_MAX_AGE_DAYS = 7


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


def _rank(stage):
    return -1 if stage is None else STAGE_RANK.get(stage, -99)


def validate(snapshot, history=None, ledger=None, as_of=None,
             max_age_days=DEFAULT_MAX_AGE_DAYS):
    """VALID_SNAPSHOT / HOLD_NOT_RECORDED / STALE_SNAPSHOT / INVALID.

    Never records, lights, or flips. as_of injectable for tests;
    max_age_days bounds freshness (stale is reported, not hidden).
    """
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "recorded": False}
    if snapshot is None:
        return {**base, "status": "HOLD_NOT_RECORDED", "missing": 3,
                "errors": ["no SNAPSHOT registration (not recorded)"]}
    if not isinstance(snapshot, dict):
        return {**base, "status": "INVALID",
                "errors": ["snapshot not object"]}
    if (not isinstance(max_age_days, (int, float))
            or isinstance(max_age_days, bool) or max_age_days <= 0):
        return {**base, "status": "INVALID",
                "errors": ["max_age_days must be positive"]}
    errors = []
    cred = lc._cred_keys(snapshot)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(snapshot) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    missing = TOP_KEYS - {"synthetic", "flips_true_number"} - set(snapshot)
    if missing:
        errors.append(f"missing fields: {sorted(missing)}")
    if snapshot.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not ID_RE.match(str(snapshot.get("snapshot_id") or "")):
        errors.append(
            "snapshot_id must be junshi-blind-v2-current-snapshot-<n>")
    if snapshot.get("observed_by") != "deeprhys-chair":
        errors.append("observed_by must be deeprhys-chair (chair only)")
    if snapshot.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (checker never flips)")
    if snapshot.get("price") is not None:
        errors.append("price must be null")
    if snapshot.get("supersedes") is not None:
        errors.append("supersedes must be null (no silent replacement)")
    if snapshot.get("synthetic") is True:
        errors.append("synthetic snapshot never counts")
    if snapshot.get("flips_true_number") is True:
        errors.append("snapshot must not claim flips_true_number")
    rationale = snapshot.get("rationale")
    if (not isinstance(rationale, str) or len(rationale.strip()) < 8
            or PLACEHOLDER_RE.match(rationale.strip())):
        errors.append("rationale must be a real non-placeholder reason")
    stage = snapshot.get("stage")
    if stage is not None and stage not in STAGE_RANK:
        errors.append(f"stage must be one of {STAGES} or null")
    cells = snapshot.get("lit_cells")
    if not isinstance(cells, list) or not all(
            isinstance(c, str) for c in cells or []):
        errors.append("lit_cells must be a list of cell names")
        cells = []
    unknown = [c for c in cells if c not in CELL_SET]
    if unknown:
        errors.append(f"unknown cells: {sorted(set(unknown))}")
    if len(cells) != len(set(cells)):
        errors.append("lit_cells must not repeat")
    if cells != sorted(cells, key=lambda c: CELL_ORDER.get(c, 99)):
        errors.append("lit_cells must follow 31-cell universe order")
    want_declared = f"{len(set(cells) & CELL_SET)}/31"
    if snapshot.get("declared_true_number") != want_declared:
        errors.append(f"declared_true_number must be {want_declared}")
    if cells and stage != "lights":
        errors.append("lit_cells non-empty only at stage lights "
                      "(no lit claim before lights)")
    if not HASH_RE.match(str(snapshot.get("source_hash") or "")):
        errors.append("source_hash must be 64-char lowercase")
    sh = str(snapshot.get("snapshot_hash") or "")
    if not HASH_RE.match(sh):
        errors.append("snapshot_hash must be 64-char lowercase")
    elif sh != snapshot_digest(snapshot):
        errors.append("snapshot_hash does not recompute (tampered)")
    obs_dt = _dt(snapshot.get("observed_at"))
    if obs_dt is None:
        errors.append("observed_at must be ISO with timezone")
    now = as_of if isinstance(as_of, datetime) else datetime.now(
        timezone.utc)
    if now.tzinfo is None:
        errors.append("as_of must carry timezone")
        now = now.replace(tzinfo=timezone.utc)
    stale = False
    age_days = None
    if obs_dt is not None:
        if obs_dt > now + FUTURE_TOLERANCE:
            errors.append("observed_at in the future (beyond 5min)")
        age_days = (now - obs_dt).total_seconds() / 86400
        stale = age_days > max_age_days
    # Ledger cross-check: lit claim must be exactly recorded cells.
    if cells and ledger is None:
        errors.append("lit_cells claim requires ledger cross-check "
                      "(snapshot alone never proves lit)")
    if ledger is not None:
        lrep = lc.validate(ledger)
        if lrep["status"] not in ("VALID_LEDGER", "HOLD_EMPTY"):
            errors.append(f"ledger cross-check failed: {lrep['status']}")
        else:
            recorded = set()
            for e in ledger.get("entries") or []:
                if isinstance(e, dict):
                    recorded |= set(e.get("lit_cells") or [])
            if set(cells) != recorded:
                errors.append(
                    "lit_cells must equal ledger recorded cells "
                    f"(snapshot {sorted(set(cells))} vs ledger "
                    f"{sorted(recorded)})")
    # History cross-check: never behind / regressing vs history tail.
    if history is not None:
        import history_check as hc
        hrep = hc.validate(history)
        if hrep["status"] != "VALID_HISTORY":
            errors.append(f"history cross-check failed: {hrep['status']}")
        else:
            tail = (history.get("snapshots") or [])[-1]
            tail_dt = _dt(tail.get("observed_at"))
            if obs_dt is not None and tail_dt is not None:
                if obs_dt < tail_dt:
                    errors.append("snapshot earlier than history tail")
                elif obs_dt == tail_dt and (
                        stage != tail.get("stage")
                        or list(cells) != list(tail.get("lit_cells") or [])
                        or snapshot.get("source_hash")
                        != tail.get("source_hash")):
                    errors.append("same-time snapshot must match "
                                  "history tail exactly")
            if _rank(stage) < _rank(tail.get("stage")):
                errors.append("stage regresses vs history tail")
            if not set(tail.get("lit_cells") or []) <= set(cells):
                errors.append("lit_cells regress vs history tail")
    out = {**base, "stage": stage, "lit_count": len(set(cells) & CELL_SET),
           "declared_true_number": want_declared,
           "age_days": round(age_days, 3) if age_days is not None else None,
           "max_age_days": max_age_days, "stale": stale}
    if errors:
        return {**out, "status": "INVALID", "errors": errors}
    if stale:
        return {**out, "status": "STALE_SNAPSHOT",
                "errors": [f"snapshot stale: age {out['age_days']}d "
                           f"> max {max_age_days}d (not current)"]}
    return {**out, "status": "VALID_SNAPSHOT", "errors": []}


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
    ap.add_argument("--snapshot", default=str(ROOT / "SNAPSHOT.json"))
    ap.add_argument("--history", default=str(ROOT / "HISTORY.json"))
    ap.add_argument("--ledger", default=str(ROOT / "LEDGER.json"))
    ap.add_argument("--as-of", default=None)
    ap.add_argument("--max-age-days", type=float,
                    default=DEFAULT_MAX_AGE_DAYS)
    args = ap.parse_args(argv)
    snap, err = _load(args.snapshot)
    if err:
        print(json.dumps({"status": "UNREADABLE", "error": err,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    if snap is None:
        print(json.dumps(validate(None), ensure_ascii=False))
        return 1
    history, herr = _load(args.history)
    ledger, lerr = _load(args.ledger)
    if herr or lerr:
        print(json.dumps({"status": "UNREADABLE",
                          "error": herr or lerr,
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    as_of = _dt(args.as_of) if args.as_of else None
    if args.as_of and as_of is None:
        print(json.dumps({"status": "UNREADABLE",
                          "error": "as-of must be ISO with timezone",
                          "true_number": "0/31", "price": None},
                         ensure_ascii=False))
        return 2
    out = validate(snap, history=history, ledger=ledger, as_of=as_of,
                   max_age_days=args.max_age_days)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["status"] == "VALID_SNAPSHOT" else 1


if __name__ == "__main__":
    sys.exit(main())
