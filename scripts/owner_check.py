#!/usr/bin/env python3
"""Validate stage ownership for semantic contrast. Local only.

Distinct from neighbours: blocker_check owns individual
blockers, judge_check the judgement seats, current_check one
quoted state. This tool validates the ownership registry for
semantic_contrast100 itself: every one of the nine stages has
exactly one named owner seat and a distinct backup, so no
stage is silently nobody's job and no stage is double-owned.

Pinned seats (roles frozen 2026-12-24, not reassignable here):
collecting is liudi-seat, sealed and unblinded are sentinel
(the seal holder), judged / accepted / closed are
deeprhys-chair personally. Scoring may be owned by neither
the collector nor the judge. Every assignment names a real
responsibility, who assigned it (deeprhys-chair, or
user-helmsman) and when; an active assignment must be
acknowledged by its owner at or after assignment, a
pending_ack one carries no acknowledgement yet, and a vacant
one names no owner -- vacant or pending stages make the
verdict ownership_incomplete, never owners_valid, and with
as_of given a pending acknowledgement older than
max_ack_days (default 7) is reported stale_pending by stage.
Handover transfers, if recorded, form a continuous chain per
stage: from_seat is the previous owner, to_seat differs, the
new owner acknowledges at or after the transfer, times
strictly increase per stage, and the final to_seat equals
the current assignment owner; a pinned stage can never be
handed away from its pinned seat. Declared assignment /
active / vacant counts, if given, must match the derived
counts verbatim. An optional blocker registry cross-check
requires it to be blockers_valid and every open non-reserved
blocker's owner to be the owner or backup of the stage it
blocks (reserved blockers stay with user-helmsman). Absent
registry is honest no_owner_record, which is not evidence
any stage is owned. This tool never assigns, acknowledges or
hands over a stage and never flips the number:
flips_true_number is always False, true number still 0/68.
Synthetic never counts. Exit 0 = owners valid,
1 = invalid/incomplete/no_owner_record/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import OWNERS, RESERVED_CATEGORIES, \
    check_blockers
from history_check import STAGES
from ledger_check import ITEM, RECORDER

PINNED = {"collecting": "liudi-seat",
          "sealed": "sentinel",
          "unblinded": "sentinel",
          "judged": RECORDER,
          "accepted": RECORDER,
          "closed": RECORDER}
SCORING_EXCLUDED = {"liudi-seat", RECORDER}
ASSIGNERS = (RECORDER, "user-helmsman")
STATUSES = ("active", "pending_ack", "vacant")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_ACK_DAYS = 7


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp string")
        return None
    try:
        dt = datetime.datetime.fromisoformat(value.strip())
    except ValueError:
        errors.append(f"{field} is not ISO datetime")
        return None
    if dt.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return dt


def _real(value):
    return isinstance(value, str) and bool(value.strip()) \
        and value.strip().lower() not in PLACEHOLDERS


def check_owners(record, blocker_record=None, as_of=None,
                 max_ack_days=DEFAULT_MAX_ACK_DAYS):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_owner_record", "assignments": 0,
                "errors": [], **base,
                "note": "无席位登记≠各阶段有人负责；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "assignments": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "assignments": 0, "errors": [], **base}
    if not isinstance(max_ack_days, (int, float)) \
            or isinstance(max_ack_days, bool) \
            or max_ack_days <= 0:
        errors.append("max_ack_days must be a positive number")
        max_ack_days = DEFAULT_MAX_ACK_DAYS
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("owner registry must not claim "
                      "flips_true_number")
    assignments = record.get("assignments")
    if assignments is None or assignments == []:
        if errors:
            return {"verdict": "invalid", "assignments": 0,
                    "errors": errors, **base}
        return {"verdict": "no_owner_record", "assignments": 0,
                "errors": [], **base,
                "note": "席位登记为空≠各阶段有人负责；"
                        "真数仍 0/68。"}
    if not isinstance(assignments, list) \
            or not all(isinstance(a, dict) for a in assignments):
        errors.append("assignments must be a list of objects")
        return {"verdict": "invalid", "assignments": 0,
                "errors": errors, **base}
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    by_stage = {}
    for idx, asn in enumerate(assignments):
        where = f"assignments[{idx}]"
        stage = asn.get("stage")
        if stage not in STAGES:
            errors.append(f"{where}.stage must be one of "
                          + "/".join(STAGES))
            stage = None
        elif stage in by_stage:
            errors.append(f"{where}.stage duplicates an earlier "
                          "assignment (one stage, one owner)")
        if stage:
            by_stage[stage] = asn
        status = asn.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          + "/".join(STATUSES))
        owner = asn.get("owner_seat")
        backup = asn.get("backup_seat")
        if status == "vacant":
            if owner is not None:
                errors.append(f"{where} is vacant but names an "
                              "owner_seat")
        else:
            if owner not in OWNERS:
                errors.append(f"{where}.owner_seat must be one "
                              "of " + "/".join(OWNERS))
            if backup not in OWNERS:
                errors.append(f"{where}.backup_seat must be one "
                              "of " + "/".join(OWNERS))
            elif backup == owner:
                errors.append(f"{where}.backup_seat must differ "
                              "from owner_seat (backup is not "
                              "the owner again)")
        if stage in PINNED and status != "vacant" \
                and owner in OWNERS and owner != PINNED[stage]:
            errors.append(f"{where} stage {stage} is pinned to "
                          f"{PINNED[stage]} (frozen role, not "
                          "reassignable in this registry)")
        if stage == "scoring" and owner in SCORING_EXCLUDED:
            errors.append(f"{where} scoring owner must be "
                          "neither collector nor judge")
        if not _real(asn.get("responsibility")):
            errors.append(f"{where}.responsibility must be a "
                          "real non-placeholder string")
        if asn.get("assigned_by") not in ASSIGNERS:
            errors.append(f"{where}.assigned_by must be one of "
                          + "/".join(ASSIGNERS))
        assigned = _ts(asn.get("assigned_at"),
                       f"{where}.assigned_at", errors)
        if assigned and as_of_dt and assigned > as_of_dt:
            errors.append(f"{where}.assigned_at is after as_of "
                          "(future assignment)")
        acked = asn.get("acknowledged_at")
        if status == "active":
            ack_dt = _ts(acked, f"{where}.acknowledged_at",
                         errors)
            if assigned and ack_dt and ack_dt < assigned:
                errors.append(f"{where}.acknowledged_at is "
                              "before assigned_at")
            if ack_dt and as_of_dt and ack_dt > as_of_dt:
                errors.append(f"{where}.acknowledged_at is "
                              "after as_of")
            if asn.get("acknowledged_by") != owner:
                errors.append(f"{where}.acknowledged_by must "
                              "be the owner_seat personally")
        elif status in ("pending_ack", "vacant"):
            if acked is not None \
                    or asn.get("acknowledged_by") is not None:
                errors.append(f"{where} is {status} but carries "
                              "an acknowledgement")
        if asn.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")
    missing = [s for s in STAGES if s not in by_stage]
    if missing:
        errors.append("stages without an assignment: "
                      + ", ".join(missing)
                      + " (every stage needs an owner)")
    transfers = record.get("transfers", [])
    if not isinstance(transfers, list) \
            or not all(isinstance(t, dict) for t in transfers):
        errors.append("transfers must be a list of objects")
        transfers = []
    last_owner = {}
    last_at = {}
    for idx, tr in enumerate(transfers):
        where = f"transfers[{idx}]"
        stage = tr.get("stage")
        if stage not in STAGES:
            errors.append(f"{where}.stage must be one of "
                          + "/".join(STAGES))
            continue
        frm, to = tr.get("from_seat"), tr.get("to_seat")
        if frm not in OWNERS or to not in OWNERS:
            errors.append(f"{where} from_seat/to_seat must be "
                          "known seats")
        elif frm == to:
            errors.append(f"{where} hands over to itself")
        if stage in PINNED and to != PINNED[stage]:
            errors.append(f"{where} stage {stage} is pinned to "
                          f"{PINNED[stage]}; it cannot be "
                          "handed away")
        if stage in last_owner and frm != last_owner[stage]:
            errors.append(f"{where}.from_seat breaks the "
                          "handover chain for " + stage)
        at = _ts(tr.get("transferred_at"),
                 f"{where}.transferred_at", errors)
        if at and stage in last_at and at <= last_at[stage]:
            errors.append(f"{where}.transferred_at must "
                          "strictly increase per stage")
        if at:
            last_at[stage] = at
        ack_dt = _ts(tr.get("acknowledged_at"),
                     f"{where}.acknowledged_at", errors)
        if at and ack_dt and ack_dt < at:
            errors.append(f"{where}.acknowledged_at is before "
                          "transferred_at")
        if tr.get("acknowledged_by") != to:
            errors.append(f"{where}.acknowledged_by must be "
                          "the to_seat personally")
        if not _real(tr.get("reason")):
            errors.append(f"{where}.reason must be a real "
                          "non-placeholder string")
        last_owner[stage] = to
    for stage, to in last_owner.items():
        asn = by_stage.get(stage)
        if asn is not None and asn.get("owner_seat") != to:
            errors.append(f"transfers for {stage} end at {to} "
                          "but the assignment owner differs "
                          "(handover drift)")
    active = [a for a in assignments
              if a.get("status") == "active"]
    pending = [a for a in assignments
               if a.get("status") == "pending_ack"]
    vacant = [a for a in assignments
              if a.get("status") == "vacant"]
    for field, derived in (
            ("declared_assignment_count", len(assignments)),
            ("declared_active_count", len(active)),
            ("declared_vacant_count", len(vacant))):
        if record.get(field) is not None \
                and record.get(field) != derived:
            errors.append(f"{field} differs from the derived "
                          "count (declared counts must match "
                          "the registry verbatim)")
    stale_pending = []
    if as_of_dt:
        for asn in pending:
            assigned = _ts(asn.get("assigned_at"),
                           "assigned_at", [])
            if assigned and (as_of_dt - assigned).days \
                    > max_ack_days:
                stale_pending.append(asn.get("stage"))
    current_stage = record.get("current_stage")
    current_owner = current_backup = None
    if current_stage is not None:
        if current_stage not in STAGES:
            errors.append("current_stage must be one of "
                          + "/".join(STAGES))
        elif current_stage in by_stage:
            asn = by_stage[current_stage]
            current_owner = asn.get("owner_seat")
            current_backup = asn.get("backup_seat")
    if blocker_record is not None:
        checked = check_blockers(blocker_record)
        if checked["verdict"] != "blockers_valid":
            errors.append("cited blocker registry is not "
                          "blockers_valid: "
                          + "; ".join(checked["errors"][:3]))
        else:
            for blk in blocker_record.get("blockers", []):
                if blk.get("status") != "open" \
                        or blk.get("category") \
                        in RESERVED_CATEGORIES:
                    continue
                asn = by_stage.get(blk.get("blocks_stage"))
                seats = {asn.get("owner_seat"),
                         asn.get("backup_seat")} if asn else set()
                if blk.get("owner_seat") not in seats:
                    errors.append(
                        "open blocker "
                        f"{blk.get('blocker_id')} owner is "
                        "neither owner nor backup of stage "
                        f"{blk.get('blocks_stage')} "
                        "(blocker ownership drifts from the "
                        "stage registry)")
    if errors:
        verdict = "invalid"
    elif pending or vacant:
        verdict = "ownership_incomplete"
    else:
        verdict = "owners_valid"
    return {"verdict": verdict,
            "assignments": len(assignments),
            "active": len(active),
            "pending_ack": [a.get("stage") for a in pending],
            "vacant": [a.get("stage") for a in vacant],
            "stale_pending": stale_pending,
            "max_ack_days": max_ack_days,
            "current_stage": current_stage,
            "current_owner": current_owner,
            "current_backup": current_backup,
            "owners": {s: by_stage[s].get("owner_seat")
                       for s in STAGES if s in by_stage},
            "errors": errors, **base,
            "note": "席位登记校验有效≠阶段已推进≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义阶段席位登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="owners JSON")
    ap.add_argument("--blockers",
                    help="blocker registry JSON to cross-check")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp for future/stale checks")
    ap.add_argument("--max-ack-days", type=float,
                    default=DEFAULT_MAX_ACK_DAYS,
                    help="pending-ack stale bound in days")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_owner_record",
                          "note": "no owner record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        blocker_record = json.loads(
            Path(args.blockers).read_text(encoding="utf-8")) \
            if args.blockers else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_owners(record,
                          blocker_record=blocker_record,
                          as_of=args.as_of,
                          max_ack_days=args.max_ack_days)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "owners_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
