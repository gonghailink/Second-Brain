#!/usr/bin/env python3
"""Validate the backup-seat board summary claim. Local only.

Distinct from owner_check (the stage-ownership registry
itself) and owners_check (the whole ownership board). This
tool validates only the backup-seat slice that gets quoted --
how many stages have a named backup, which stages have none,
stage counts and stage lists per backup seat, overloaded
backup seats (one seat backing five or more stages is a
single point of failure and must be named), independence
conflicts (the scoring backup may be neither collector nor
judge, mirroring the scoring-owner exclusion), the current
stage's backup, and whether backup coverage is complete --
deriving every number from the registry via owner_check and
rejecting any declared summary that drifts or hides a seat.
A board claiming complete=true while a stage has no backup,
a conflict exists, or ownership is incomplete is rejected.
The board must carry as_of. Absent board is honest
no_backups_board, never evidence every stage has a backup.
Never assigns a backup, never flips: flips_true_number is
always False, true number still 0/68, contrast 0/100,
price=null. Synthetic never counts.
Exit 0 = board valid, 1 = invalid/no_backups_board/synthetic,
2 = unreadable.
"""
import argparse
import datetime
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from history_check import STAGES
from ledger_check import ITEM
from owner_check import SCORING_EXCLUDED, check_owners

DECLARED_KEYS = {"total", "with_backup", "without_backup",
                 "by_backup", "backup_stages", "overloaded",
                 "conflicts", "complete", "current_stage",
                 "current_backup"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
OVERLOAD_AT = 5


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


def _derive(registry, checked):
    assignments = [a for a in registry.get("assignments", [])
                   if isinstance(a, dict)]
    by_stage = {a.get("stage"): a for a in assignments}
    without = [s for s in STAGES
               if not (by_stage.get(s) or {}).get("backup_seat")
               or by_stage[s].get("status") == "vacant"]
    stages_of = {}
    for s in STAGES:
        asn = by_stage.get(s) or {}
        seat = asn.get("backup_seat")
        if seat and asn.get("status") != "vacant":
            stages_of.setdefault(seat, []).append(s)
    by_backup = {seat: len(v) for seat, v in stages_of.items()}
    conflicts = []
    scoring = by_stage.get("scoring") or {}
    if scoring.get("backup_seat") in SCORING_EXCLUDED:
        conflicts.append(
            "scoring backup "
            f"{scoring['backup_seat']} is collector/judge "
            "(scoring independence)")
    return {
        "total": checked["assignments"],
        "with_backup": sum(by_backup.values()),
        "without_backup": without,
        "by_backup": by_backup,
        "backup_stages": stages_of,
        "overloaded": sorted(
            seat for seat, n in by_backup.items()
            if n >= OVERLOAD_AT),
        "conflicts": conflicts,
        "complete": (checked["verdict"] == "owners_valid"
                     and not without and not conflicts),
        "current_stage": checked["current_stage"],
        "current_backup": checked["current_backup"],
    }


def check_backups_board(record):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None or record == {}:
        return {"verdict": "no_backups_board", "errors": [],
                **base,
                "note": "无接棒看板≠各阶段有接棒席；"
                        "真数仍 0/68。"}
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
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("backups board must not claim "
                      "flips_true_number")
    as_of = record.get("as_of")
    if not isinstance(as_of, str) or not as_of:
        errors.append("as_of is required (a board without a "
                      "timestamp may not be quoted as current)")
    else:
        try:
            parsed = datetime.datetime.fromisoformat(
                as_of.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                errors.append("as_of must carry a timezone")
        except ValueError:
            errors.append("as_of must be an ISO timestamp")
    registry = record.get("registry")
    if not isinstance(registry, dict) or not registry:
        errors.append("registry (the owner_check record the "
                      "board summarises) is required")
        registry = {}
    if registry.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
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
            errors.append("declared unknown keys: "
                          + ",".join(sorted(extra)))
    checked = check_owners(registry, as_of=as_of) \
        if registry else None
    derived = None
    if checked is not None:
        if checked["verdict"] == "invalid":
            errors.extend("registry: " + e
                          for e in checked["errors"])
        elif checked["verdict"] == "no_owner_record":
            errors.append("registry: no_owner_record (a board "
                          "may not summarise an absent "
                          "registry as backup coverage)")
        elif checked["verdict"] == "synthetic_not_counted":
            return {"verdict": "synthetic_not_counted",
                    "errors": [], **base}
        else:
            derived = _derive(registry, checked)
            for key in sorted(DECLARED_KEYS & set(declared)):
                if declared[key] != derived[key]:
                    errors.append(
                        f"declared.{key}={declared[key]!r} "
                        f"drifts from derived "
                        f"{derived[key]!r}")
            if not derived["complete"] \
                    and declared.get("complete") is True:
                errors.append(
                    "board claims complete=true while backup "
                    "coverage is incomplete (without="
                    + ",".join(derived["without_backup"])
                    + " conflicts="
                    + ";".join(derived["conflicts"]) + ")")
    verdict = "invalid" if errors else "backups_board_valid"
    return {"verdict": verdict, "derived": derived,
            "stages": list(STAGES), "errors": errors, **base,
            "note": "接棒看板对版≠阶段已推进≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义接棒席看板汇总校验（只本地）")
    ap.add_argument("record", nargs="?", help="board JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_backups_board",
                          "note": "no backups board; "
                                  "contrast=0/100 true=0/68"},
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
    result = check_backups_board(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "backups_board_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
