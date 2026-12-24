#!/usr/bin/env python3
"""Validate the blockers board summary claim. Local only.

Distinct from blocker_check (the registry itself: each blocker,
owner, status, dependencies) and current_check (one quoted
current-state claim). This tool validates the aggregate board
that gets quoted -- totals, open/resolved/waived, critical-open,
open counts by stage/owner/category, earliest blocked stage,
stale-open ids -- deriving every number from the registry via
blocker_check and rejecting any declared summary that drifts.
A board claiming blocked=false while open blockers exist, or
hiding a stage/owner/category bucket, is rejected. Absent board
is honest no_blockers_board, never evidence of being unblocked.
Never opens/resolves/waives, never flips: flips_true_number is
always False, true number still 0/68, contrast 0/100,
price=null. Synthetic never counts. Exit 0 = board valid,
1 = invalid/no_blockers_board/synthetic, 2 = unreadable.
"""
import argparse
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import check_blockers
from history_check import STAGES

DECLARED_KEYS = {"total", "open", "resolved", "waived",
                 "critical_open", "blocked",
                 "earliest_blocked_stage", "by_stage_open",
                 "by_owner_open", "by_category_open",
                 "stale_open_ids"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (no "
                              "credentials in a board claim)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _derive(blockers, stale_open):
    open_blk = [b for b in blockers if b.get("status") == "open"]
    stages = [b.get("blocks_stage") for b in open_blk
              if b.get("blocks_stage") in STAGES]
    earliest = min(stages, key=STAGES.index) if stages else None
    return {
        "total": len(blockers),
        "open": len(open_blk),
        "resolved": sum(1 for b in blockers
                        if b.get("status") == "resolved"),
        "waived": sum(1 for b in blockers
                      if b.get("status") == "waived"),
        "critical_open": sum(1 for b in open_blk
                             if b.get("severity") == "critical"),
        "blocked": bool(open_blk),
        "earliest_blocked_stage": earliest,
        "by_stage_open": dict(sorted(Counter(
            b.get("blocks_stage") for b in open_blk).items())),
        "by_owner_open": dict(sorted(Counter(
            b.get("owner_seat") for b in open_blk).items())),
        "by_category_open": dict(sorted(Counter(
            b.get("category") for b in open_blk).items())),
        "stale_open_ids": sorted(stale_open),
    }


def check_blockers_board(record):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None or record == {}:
        return {"verdict": "no_blockers_board", "errors": [],
                **base,
                "note": "无卡点看板≠已无卡点；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
    errors = []
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("board must not claim flips_true_number")
    as_of = record.get("as_of")
    if not isinstance(as_of, str) or not as_of.strip():
        errors.append("as_of is required (a board without a "
                      "timestamp cannot be quoted as current)")
    declared = record.get("declared")
    if not isinstance(declared, dict):
        errors.append("declared summary object is required")
        declared = {}
    else:
        missing = DECLARED_KEYS - set(declared)
        extra = set(declared) - DECLARED_KEYS
        if missing:
            errors.append("declared missing keys: "
                          + ",".join(sorted(missing)))
        if extra:
            errors.append("declared has unknown keys: "
                          + ",".join(sorted(extra)))
    registry = {"item": record.get("item"),
                "price": record.get("price"),
                "blockers": record.get("blockers")}
    reg = check_blockers(registry, as_of=as_of)
    if reg["verdict"] == "no_blocker_record":
        if errors:
            return {"verdict": "invalid", "errors": errors,
                    **base}
        return {"verdict": "no_blockers_board", "errors": [],
                **base,
                "note": "登记为空≠已无卡点；真数仍 0/68。"}
    if reg["verdict"] != "blockers_valid":
        errors.extend("registry: " + e for e in reg["errors"])
    blockers = record.get("blockers")
    derived = None
    if isinstance(blockers, list) and all(
            isinstance(b, dict) for b in blockers):
        derived = _derive(blockers, reg.get("stale_open", []))
        for key in sorted(DECLARED_KEYS & set(declared)):
            want = derived[key]
            got = declared[key]
            if key == "stale_open_ids" and isinstance(got, list):
                got = sorted(got)
            if got != want:
                errors.append(
                    f"declared.{key}={got!r} differs from "
                    f"derived {want!r} (board summary must "
                    "match the registry verbatim)")
    verdict = "invalid" if errors else "blockers_board_valid"
    return {"verdict": verdict, "derived": derived,
            "errors": errors, **base,
            "note": "看板对版≠卡点已解≠已翻数；真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义卡点看板汇总校验（只本地）")
    ap.add_argument("record", nargs="?", help="board JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_blockers_board",
                          "note": "no board; contrast=0/100 "
                                  "true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)},
                         ensure_ascii=False))
        return 2
    result = check_blockers_board(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "blockers_board_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
