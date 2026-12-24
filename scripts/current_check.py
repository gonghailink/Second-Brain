#!/usr/bin/env python3
"""Validate a quoted current-state claim for semantic contrast. Local only.

Distinct from neighbours: snapshot_check validates one snapshot,
history_check the whole observation history, ledger_check the
append-only ledger. This tool validates the *current state*
someone quotes right now for semantic_contrast100 -- stage,
contrast, true number, blockers and next gate in one claim --
for internal consistency, freshness, and (optionally) agreement
with the snapshot / history tail / ledger it cites.

Pinned values, no invented numbers: contrast is n/100 with
0 <= n <= 100; true_number stays 0/68 unless the claim is the
terminal closed one (stage closed, contrast 100/100, declared
by deeprhys-chair personally). Stages passed/accepted/closed
require contrast 100/100; stage closed requires true_number
closed and vice versa. An open claim must name its blockers
(non-empty, unique, real strings) and its next gate; a closed
claim must have no blockers and next_gate none_closed -- an
open item quoted without what blocks it, or a closed item still
carrying blockers, is drift. ready_to_close may be true only
at stage accepted with contrast 100/100. Declared progress, if
given, must equal the contrast numerator. Freshness: as_of is
required with a timezone; with checked_at given, a future
as_of is invalid and one older than max_age_minutes (default
120) is stale_current -- self-consistent but too old to quote
as current; age is reported, never silently refreshed.
Optional cross-checks: a cited snapshot must itself pass
snapshot_check and agree on stage/contrast/true_number with
observed_at not after as_of; a cited history must be
history_valid with its tail agreeing likewise; a closed claim
needs a ledger_valid ledger, and a closing ledger with a
still-open claim is drift. Absent claim is honest no_current,
true number still 0/68. This tool never records state and
never flips the number: flips_true_number is always False.
Synthetic never counts. Exit 0 = current valid and fresh,
1 = invalid/no_current/stale/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from history_check import STAGES, check_history
from ledger_check import ITEM, RECORDER, check_ledger
from snapshot_check import check_snapshot

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
CONTRAST_RE = re.compile(r"^([0-9]{1,3})/100$")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_AGE_MINUTES = 120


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


def check_current(record, snapshot_record=None, history_record=None,
                  ledger_record=None, checked_at=None,
                  max_age_minutes=DEFAULT_MAX_AGE_MINUTES):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_current", "errors": [], **base,
                "note": "无现况声明≠已翻数；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
    if not isinstance(max_age_minutes, (int, float)) \
            or isinstance(max_age_minutes, bool) \
            or max_age_minutes <= 0:
        errors.append("max_age_minutes must be a positive number")
        max_age_minutes = DEFAULT_MAX_AGE_MINUTES
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("current claim must not claim "
                      "flips_true_number")
    cur = record.get("current", record)
    if not isinstance(cur, dict) or cur is record \
            and "stage" not in record:
        if errors:
            return {"verdict": "invalid", "errors": errors, **base}
        return {"verdict": "no_current", "errors": [], **base,
                "note": "无现况实物≠已翻数；真数仍 0/68。"}
    if cur.get("synthetic") is True:
        errors.append("current claim is synthetic; never counts")
    as_of = _ts(cur.get("as_of"), "current.as_of", errors)
    stage = cur.get("stage")
    if stage not in STAGES:
        errors.append("current.stage must be one of "
                      + "/".join(STAGES))
    contrast = cur.get("contrast")
    match = CONTRAST_RE.match(contrast) \
        if isinstance(contrast, str) else None
    numerator = None
    if not match or int(match.group(1)) > 100:
        errors.append("current.contrast must be n/100 with "
                      "0 <= n <= 100")
    else:
        numerator = int(match.group(1))
    true_number = cur.get("true_number")
    closed = true_number == "closed"
    if closed:
        if stage != "closed":
            errors.append("true_number closed requires stage "
                          "closed")
        if numerator != 100:
            errors.append("true_number closed requires contrast "
                          "100/100")
        if cur.get("declared_by") != RECORDER:
            errors.append(f"closed claim declared_by must be "
                          f"{RECORDER} personally")
    elif true_number != "0/68":
        errors.append("current.true_number must be 0/68 until "
                      "the terminal closed claim (no invented "
                      "numerator)")
    if stage in ("passed", "accepted", "closed") \
            and numerator != 100:
        errors.append(f"stage {stage} requires contrast 100/100")
    if stage == "closed" and not closed:
        errors.append("stage closed requires true_number closed")
    blockers = cur.get("blockers")
    if closed:
        if blockers not in ([], None):
            errors.append("closed claim must carry no blockers")
        if cur.get("next_gate") != "none_closed":
            errors.append("closed claim next_gate must be "
                          "none_closed")
    else:
        if not isinstance(blockers, list) or not blockers \
                or not all(_real(b) for b in blockers):
            errors.append("open claim blockers must be a "
                          "non-empty list of real strings "
                          "(quote what blocks it)")
        elif len(set(blockers)) != len(blockers):
            errors.append("current.blockers must be unique")
        if not _real(cur.get("next_gate")):
            errors.append("open claim next_gate must be a real "
                          "non-placeholder string")
    ready = cur.get("ready_to_close")
    if ready is not None and not isinstance(ready, bool):
        errors.append("current.ready_to_close must be boolean")
    elif ready is True and not (stage == "accepted"
                                and numerator == 100):
        errors.append("ready_to_close requires stage accepted "
                      "with contrast 100/100")
    progress = cur.get("declared_progress_percent")
    if progress is not None and numerator is not None \
            and progress != numerator:
        errors.append("declared_progress_percent differs from "
                      "the contrast numerator")
    source = cur.get("source_hash")
    if not isinstance(source, str) or not HASH_RE.match(source):
        errors.append("current.source_hash must be 64-char "
                      "lowercase sha256 hex")
    if not _real(cur.get("source_label")):
        errors.append("current.source_label must be a real "
                      "non-placeholder string")
    if not _real(cur.get("declared_by")):
        errors.append("current.declared_by must be a real seat")
    age_minutes = None
    stale = False
    if checked_at is not None:
        checked_dt = _ts(checked_at, "checked_at", errors)
        if as_of and checked_dt:
            if as_of > checked_dt:
                errors.append("current.as_of is after checked_at "
                              "(future claim)")
            else:
                age_minutes = round(
                    (checked_dt - as_of).total_seconds() / 60, 3)
                stale = age_minutes > max_age_minutes

    def agree(label, other):
        for field in ("stage", "contrast", "true_number"):
            if other.get(field) != cur.get(field):
                errors.append(f"current.{field} differs from "
                              f"{label} (quoted current state "
                              "drifts from its source)")
        other_at = _ts(other.get("observed_at"),
                       f"{label}.observed_at", [])
        if as_of and other_at and other_at > as_of:
            errors.append(f"{label} observed_at is after "
                          "current.as_of (source newer than "
                          "the claim quoting it)")

    if snapshot_record is not None:
        checked = check_snapshot(snapshot_record)
        if checked["verdict"] != "snapshot_valid":
            errors.append("cited snapshot is not snapshot_valid: "
                          + "; ".join(checked["errors"][:3]))
        else:
            snap = snapshot_record.get("snapshot",
                                       snapshot_record)
            agree("snapshot", snap)
    if history_record is not None:
        checked = check_history(history_record)
        if checked["verdict"] != "history_valid":
            errors.append("cited history is not history_valid: "
                          + "; ".join(checked["errors"][:3]))
        else:
            agree("history tail",
                  history_record["snapshots"][-1])
    if ledger_record is not None:
        checked = check_ledger(ledger_record)
        ledger_closed = checked["verdict"] == "ledger_valid"
        if closed and not ledger_closed:
            errors.append("claim is closed but the ledger is "
                          "not ledger_valid: "
                          + "; ".join(checked["errors"][:3]))
        if ledger_closed and not closed:
            errors.append("ledger has the closing entry but the "
                          "current claim is still open (drift)")
    if errors:
        verdict = "invalid"
    elif stale:
        verdict = "stale_current"
    else:
        verdict = "current_valid"
    return {"verdict": verdict, "stage": stage,
            "current_contrast": contrast, "closed": closed,
            "blockers": blockers if isinstance(blockers, list)
            else None,
            "next_gate": cur.get("next_gate"),
            "age_minutes": age_minutes,
            "max_age_minutes": max_age_minutes,
            "errors": errors, **base,
            "note": "现况声明校验有效≠本件已翻数；真数仍报 "
                    "0/68，翻数须主席亲手落账本。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义现况声明校验（只本地）")
    ap.add_argument("record", nargs="?", help="current JSON")
    ap.add_argument("--snapshot", help="snapshot JSON the claim "
                                       "cites")
    ap.add_argument("--history", help="history JSON the claim "
                                      "cites")
    ap.add_argument("--ledger", help="ledger JSON to cross-check "
                                     "a closed claim against")
    ap.add_argument("--checked-at", dest="checked_at",
                    help="ISO timestamp for freshness")
    ap.add_argument("--max-age-minutes", type=float,
                    default=DEFAULT_MAX_AGE_MINUTES,
                    help="freshness bound in minutes")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_current",
                          "note": "no current record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        snapshot_record = json.loads(Path(args.snapshot).read_text(
            encoding="utf-8")) if args.snapshot else None
        history_record = json.loads(Path(args.history).read_text(
            encoding="utf-8")) if args.history else None
        ledger_record = json.loads(Path(args.ledger).read_text(
            encoding="utf-8")) if args.ledger else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_current(
        record, snapshot_record=snapshot_record,
        history_record=history_record,
        ledger_record=ledger_record, checked_at=args.checked_at,
        max_age_minutes=args.max_age_minutes)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "current_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
