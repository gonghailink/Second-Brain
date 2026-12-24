#!/usr/bin/env python3
"""Junshi current check: validate one current-state declaration.

军师盲测 v2 现况声明一道闸: snapshot_check 管单张观测快照本身,
history_check 管历次观测史, registry_check 管全链实件索引,
stage/advance 管推进登记; 本件专管 CURRENT.json 现况声明本身——
当前阶段/已亮格/真数/缺闸数/卡点/下一闸六者互相对版, 声明不
过期 (过期明报 STALE 不冒充现况), 有卡点不许声称无缺闸, 下一闸
须恰为当前阶段的紧邻下一阶段 (不跳闸宣称), 亮格非空须账本互证.
给了 snapshot/registry 实件再逐字互证, 声明与实件漂移停手.
只校验, 永不声明/推进/点灯/入账/翻真数: VALID_CURRENT != 已翻数,
真数恒报 0/31 (现况无声明实件 -> HOLD_NOT_DECLARED), price 恒 null.
31 格宇宙复用 ledger_check 防口径漂移 (入仓同目录; 仓内语义线已有
scripts/current_check.py, 本件须改名如 scripts/junshi_current_check.py).

CURRENT 形态 (主席亲签实件):
{
  "set_id": "junshi-blind-v2",
  "current_id": "junshi-blind-v2-current-<n>",
  "declared_at": "ISO时间带时区, 不超未来容差, 不过期",
  "declared_by": "deeprhys-chair",
  "stage": "<11 阶段之一或 null (未起步)>",
  "lit_cells": ["P1", ...],   # 累计已点亮格, 宇宙序; 非空须账本互证
  "declared_true_number": "<len(lit_cells)>/31",
  "missing_gates": <非负整数, 尚缺闸数>,
  "blockers": ["<真实卡点>", ...],  # missing_gates>0 时非空
  "next_gate": "<紧邻下一阶段名, stage=lights 时 null>",
  "source_hash": "64位小写 (本次声明证据哈希)",
  "rationale": "<非占位声明理由>",
  "current_hash": "本件去 current_hash 规范 JSON sha256",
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
ID_RE = re.compile(r"^junshi-blind-v2-current-[1-9][0-9]*$")
PLACEHOLDER_RE = re.compile(
    r"^(todo|tbd|pending|待定|待补|占位|xxx+|\.+|-+)$", re.I)
TOP_KEYS = {"set_id", "current_id", "declared_at", "declared_by", "stage",
            "lit_cells", "declared_true_number", "missing_gates",
            "blockers", "next_gate", "source_hash", "rationale",
            "current_hash", "true_number", "price", "supersedes",
            "synthetic", "flips_true_number"}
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


def current_digest(cur):
    body = {k: v for k, v in cur.items() if k != "current_hash"}
    return hashlib.sha256(_canon(body)).hexdigest()


def _next_gate(stage):
    if stage is None:
        return STAGES[0]
    i = STAGE_RANK[stage]
    return STAGES[i + 1] if i + 1 < len(STAGES) else None


def validate(current, snapshot=None, registry=None, ledger=None,
             as_of=None, max_age_days=DEFAULT_MAX_AGE_DAYS):
    """VALID_CURRENT / HOLD_NOT_DECLARED / STALE_CURRENT / INVALID.

    Never declares, advances, lights, or flips.
    """
    base = {"true_number": "0/31", "price": None,
            "flips_true_number": False, "declared": False}
    if current is None:
        return {**base, "status": "HOLD_NOT_DECLARED", "missing": 3,
                "errors": ["no CURRENT declaration (not declared)"]}
    if not isinstance(current, dict):
        return {**base, "status": "INVALID",
                "errors": ["current not object"]}
    if (not isinstance(max_age_days, (int, float))
            or isinstance(max_age_days, bool) or max_age_days <= 0):
        return {**base, "status": "INVALID",
                "errors": ["max_age_days must be positive"]}
    errors = []
    cred = lc._cred_keys(current)
    if cred:
        errors.append(f"credential fields present: {sorted(cred)}")
    extra = set(current) - TOP_KEYS
    if extra:
        errors.append(f"unknown top fields: {sorted(extra)}")
    missing = TOP_KEYS - {"synthetic", "flips_true_number"} - set(current)
    if missing:
        errors.append(f"missing fields: {sorted(missing)}")
    if current.get("set_id") != "junshi-blind-v2":
        errors.append("set_id must be junshi-blind-v2")
    if not ID_RE.match(str(current.get("current_id") or "")):
        errors.append("current_id must be junshi-blind-v2-current-<n>")
    if current.get("declared_by") != "deeprhys-chair":
        errors.append("declared_by must be deeprhys-chair (chair only)")
    if current.get("true_number") != "0/31":
        errors.append("true_number must stay 0/31 (declaration never flips)")
    if current.get("price") is not None:
        errors.append("price must be null")
    if current.get("synthetic"):
        errors.append("synthetic declaration never counts")
    if current.get("flips_true_number"):
        errors.append("flips_true_number claim rejected")
    if current.get("supersedes") is not None and not ID_RE.match(
            str(current.get("supersedes") or "")):
        errors.append("supersedes must be null or a current_id")
    if not HASH_RE.match(str(current.get("source_hash") or "")):
        errors.append("source_hash must be 64 lowercase hex")
    rationale = current.get("rationale")
    if (not isinstance(rationale, str) or not rationale.strip()
            or PLACEHOLDER_RE.match(rationale.strip())):
        errors.append("rationale must be real text, not placeholder")
    stage = current.get("stage")
    if stage is not None and stage not in STAGE_RANK:
        errors.append(f"stage must be null or one of {STAGES}")
        stage = None
    lit = current.get("lit_cells")
    if not isinstance(lit, list) or not all(
            isinstance(c, str) for c in lit or []):
        errors.append("lit_cells must be a list of cell names")
        lit = []
    if len(set(lit)) != len(lit):
        errors.append("lit_cells must not repeat")
    unknown = [c for c in lit if c not in CELL_SET]
    if unknown:
        errors.append(f"lit_cells outside 31-cell universe: {unknown}")
    if lit != sorted(lit, key=lambda c: CELL_ORDER.get(c, 99)):
        errors.append("lit_cells must follow universe order")
    if current.get("declared_true_number") != f"{len(lit)}/31":
        errors.append("declared_true_number must equal len(lit_cells)/31")
    if lit and stage != "lights":
        errors.append("lit_cells non-empty before lights stage")
    gates = current.get("missing_gates")
    if not isinstance(gates, int) or isinstance(gates, bool) or gates < 0:
        errors.append("missing_gates must be a non-negative integer")
        gates = None
    blockers = current.get("blockers")
    if not isinstance(blockers, list) or not all(
            isinstance(b, str) and b.strip()
            and not PLACEHOLDER_RE.match(b.strip())
            for b in blockers or []):
        errors.append("blockers must be real non-placeholder strings")
        blockers = []
    if len(set(blockers)) != len(blockers):
        errors.append("blockers must not repeat (same blocker not double-counted)")
    if gates is not None and gates > 0 and not blockers:
        errors.append("missing_gates>0 requires named blockers")
    if gates == 0 and blockers:
        errors.append("missing_gates=0 contradicts named blockers")
    if stage in STAGE_RANK or stage is None:
        want_next = _next_gate(stage)
        if current.get("next_gate") != want_next:
            errors.append(
                f"next_gate must be {want_next!r} (adjacent stage, no skipping)")
    if current.get("current_hash") != current_digest(current):
        errors.append("current_hash mismatch (recomputed)")
    declared_at = _dt(current.get("declared_at"))
    if declared_at is None:
        errors.append("declared_at must be ISO with timezone")
    now = as_of or datetime.now(timezone.utc)
    if isinstance(now, str):
        now = _dt(now)
    stale = False
    if declared_at is not None and now is not None:
        if declared_at > now + FUTURE_TOLERANCE:
            errors.append("declared_at beyond future tolerance")
        elif now - declared_at > timedelta(days=max_age_days):
            stale = True
    # cross-checks: declaration must not drift from artifacts
    if snapshot is not None:
        if not isinstance(snapshot, dict):
            errors.append("snapshot artifact not object")
        else:
            if snapshot.get("stage") != stage:
                errors.append("stage drifts from snapshot stage")
            if snapshot.get("lit_cells") != lit:
                errors.append("lit_cells drift from snapshot lit_cells")
    if registry is not None:
        if not isinstance(registry, dict):
            errors.append("registry artifact not object")
        elif registry.get("declared_current_stage") != stage:
            errors.append("stage drifts from registry declared_current_stage")
    if lit:
        if ledger is None:
            errors.append("lit_cells claimed without ledger cross-check")
        else:
            res = lc.validate(ledger)
            if res["status"] not in ("VALID_LEDGER", "HOLD_EMPTY"):
                errors.append(f"ledger not valid: {res['status']}")
            elif res.get("recorded_cells") != len(lit):
                errors.append("lit count drifts from ledger recorded_cells")
    if errors:
        return {**base, "status": "INVALID", "errors": errors}
    if stale:
        return {**base, "status": "STALE_CURRENT", "stage": stage,
                "errors": ["declaration older than max_age_days; "
                           "not current state"]}
    return {**base, "status": "VALID_CURRENT", "stage": stage,
            "next_gate": current.get("next_gate"),
            "missing_gates": gates, "errors": []}


def _load(path):
    if path is None:
        return None
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--current", default=str(ROOT / "CURRENT.json"))
    ap.add_argument("--snapshot")
    ap.add_argument("--registry")
    ap.add_argument("--ledger")
    ap.add_argument("--as-of")
    ap.add_argument("--max-age-days", type=float,
                    default=DEFAULT_MAX_AGE_DAYS)
    a = ap.parse_args(argv)
    try:
        cur = _load(a.current) if Path(a.current).exists() else None
        res = validate(cur, snapshot=_load(a.snapshot),
                       registry=_load(a.registry),
                       ledger=_load(a.ledger), as_of=a.as_of,
                       max_age_days=a.max_age_days)
    except (OSError, ValueError) as e:
        print(json.dumps({"status": "UNREADABLE", "error": str(e),
                          "true_number": "0/31", "price": None}))
        return 2
    print(json.dumps(res, ensure_ascii=False, sort_keys=True))
    return 0 if res["status"] == "VALID_CURRENT" else 1


if __name__ == "__main__":
    sys.exit(main())
