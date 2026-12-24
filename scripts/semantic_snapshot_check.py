#!/usr/bin/env python3
"""Validate one current semantic true-number snapshot. Local only.

Distinct from neighbours: history_check validates the whole
hash-chained history of observations, ledger_check the append-only
ledger, entry/append the ledger append gates. This tool validates
a single snapshot on its own -- the one someone would quote right
now for semantic_contrast100 -- plus whether it is fresh enough
to quote, and optionally whether it matches the history tail.

Pinned values, no invented numbers: contrast is n/100 with
0 <= n <= 100; true_number stays 0/68 unless the snapshot is the
terminal closed one (stage closed, contrast 100/100, recorded
by deeprhys-chair personally). Stages passed/accepted/closed
require contrast 100/100. snapshot_hash must recompute verbatim
(history_check.snapshot_digest, reused so the two never drift);
prev_snapshot_hash is genesis only for seq 1. Freshness: with
as_of given, a snapshot observed after as_of is future-dated
(invalid), and one older than max_age_minutes (default 1440)
is stale_snapshot -- still self-consistent, but too old to quote
as current; age is reported, never silently refreshed. Optional
history cross-check: the history must itself be history_valid
and this snapshot must be its tail verbatim (same snapshot_hash)
or the exact next link (seq = tail seq + 1, prev = tail hash,
strictly later, contrast/stage never backwards); a snapshot
that contradicts the recorded history is drift. Optional ledger
cross-check mirrors history_check: a closed snapshot needs a
ledger_valid ledger recorded no later than it, and a closing
ledger with a still-open snapshot is drift. Absent snapshot is
honest no_snapshot, true number still 0/68. This tool never
records a snapshot and never flips the number:
flips_true_number is always False. Synthetic never counts.
Exit 0 = snapshot valid and fresh, 1 = invalid/no_snapshot/
stale/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from history_check import STAGES, check_history, snapshot_digest
from ledger_check import GENESIS_PREV, ITEM, RECORDER, check_ledger

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SNAPSHOT_ID_RE = re.compile(r"^semantic-history-[1-9][0-9]*$")
CONTRAST_RE = re.compile(r"^([0-9]{1,3})/100$")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_AGE_MINUTES = 1440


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


def _hash(value, field, errors):
    if not isinstance(value, str) or not HASH_RE.match(value):
        errors.append(f"{field} must be 64-char lowercase sha256 hex")
        return None
    return value


def check_snapshot(record, history_record=None, ledger_record=None,
                   as_of=None,
                   max_age_minutes=DEFAULT_MAX_AGE_MINUTES):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_snapshot", "errors": [], **base,
                "note": "无快照≠已翻数；真数仍 0/68。"}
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
        errors.append("snapshot must not claim flips_true_number")
    snap = record.get("snapshot", record)
    if not isinstance(snap, dict) or snap is record \
            and "snapshot_id" not in record:
        if errors:
            return {"verdict": "invalid", "errors": errors, **base}
        return {"verdict": "no_snapshot", "errors": [], **base,
                "note": "无快照实物≠已翻数；真数仍 0/68。"}
    if snap.get("synthetic") is True:
        errors.append("snapshot is synthetic; never counts")
    seq = snap.get("seq")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 1:
        errors.append("snapshot.seq must be a positive integer")
        seq = None
    sid = snap.get("snapshot_id")
    if not isinstance(sid, str) or not SNAPSHOT_ID_RE.match(sid):
        errors.append("snapshot.snapshot_id must be "
                      "semantic-history-<n>")
    elif seq is not None and sid != f"semantic-history-{seq}":
        errors.append("snapshot.snapshot_id must match its seq "
                      "(id/seq drift)")
    prev = _hash(snap.get("prev_snapshot_hash"),
                 "snapshot.prev_snapshot_hash", errors)
    if seq == 1 and prev is not None and prev != GENESIS_PREV:
        errors.append("seq 1 prev_snapshot_hash must be genesis")
    if seq is not None and seq > 1 and prev == GENESIS_PREV:
        errors.append("seq > 1 prev_snapshot_hash must link to "
                      "the previous snapshot, not genesis")
    claimed = _hash(snap.get("snapshot_hash"),
                    "snapshot.snapshot_hash", errors)
    if claimed and claimed != snapshot_digest(snap):
        errors.append("snapshot.snapshot_hash does not match "
                      "recomputed digest (snapshot altered after "
                      "recording)")
    at = _ts(snap.get("observed_at"), "snapshot.observed_at",
             errors)
    stage = snap.get("stage")
    if stage not in STAGES:
        errors.append("snapshot.stage must be one of "
                      + "/".join(STAGES))
    contrast = snap.get("contrast")
    match = CONTRAST_RE.match(contrast) \
        if isinstance(contrast, str) else None
    numerator = None
    if not match or int(match.group(1)) > 100:
        errors.append("snapshot.contrast must be n/100 with "
                      "0 <= n <= 100")
    else:
        numerator = int(match.group(1))
    true_number = snap.get("true_number")
    closed = true_number == "closed"
    if closed:
        if stage != "closed":
            errors.append("true_number closed requires stage "
                          "closed")
        if numerator != 100:
            errors.append("true_number closed requires contrast "
                          "100/100")
        if snap.get("recorded_by") != RECORDER:
            errors.append(f"closed snapshot recorded_by must be "
                          f"{RECORDER} personally")
    elif true_number != "0/68":
        errors.append("snapshot.true_number must be 0/68 until "
                      "the terminal closed snapshot (no invented "
                      "numerator)")
    if stage in ("passed", "accepted", "closed") \
            and numerator != 100:
        errors.append(f"stage {stage} requires contrast 100/100")
    if stage == "closed" and not closed:
        errors.append("stage closed requires true_number closed")
    _hash(snap.get("source_hash"), "snapshot.source_hash", errors)
    if snap.get("source_hash") == claimed and claimed:
        errors.append("source_hash must differ from snapshot_hash "
                      "(evidence is not the snapshot itself)")
    label = snap.get("source_label")
    if not isinstance(label, str) or not label.strip() \
            or label.strip().lower() in PLACEHOLDERS:
        errors.append("snapshot.source_label must be a real "
                      "non-placeholder string")
    by = snap.get("recorded_by")
    if not isinstance(by, str) or not by.strip() \
            or by.strip().lower() in PLACEHOLDERS:
        errors.append("snapshot.recorded_by must be a real seat")
    age_minutes = None
    stale = False
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
        if at and as_of_dt:
            if at > as_of_dt:
                errors.append("snapshot.observed_at is after "
                              "as_of (future snapshot)")
            else:
                age_minutes = round(
                    (as_of_dt - at).total_seconds() / 60, 3)
                stale = age_minutes > max_age_minutes
    if history_record is not None:
        checked = check_history(history_record)
        if checked["verdict"] != "history_valid":
            errors.append("history is not history_valid: "
                          + "; ".join(checked["errors"][:3]))
        else:
            tail = history_record["snapshots"][-1]
            if claimed == tail.get("snapshot_hash"):
                if snap != tail:
                    errors.append("snapshot claims the history "
                                  "tail hash but differs from "
                                  "the tail verbatim (drift)")
            elif seq == tail.get("seq", 0) + 1:
                if prev != tail.get("snapshot_hash"):
                    errors.append("next snapshot prev_snapshot_"
                                  "hash must link to the history "
                                  "tail")
                tail_at = _ts(tail.get("observed_at"),
                              "history.tail.observed_at", [])
                if at and tail_at and at <= tail_at:
                    errors.append("next snapshot observed_at "
                                  "must be strictly after the "
                                  "history tail")
                tail_match = CONTRAST_RE.match(
                    tail.get("contrast") or "")
                if numerator is not None and tail_match \
                        and numerator < int(tail_match.group(1)):
                    errors.append("snapshot contrast is below "
                                  "the history tail (numbers "
                                  "never go backwards)")
                if stage in STAGES and tail.get("stage") in STAGES \
                        and STAGES.index(stage) \
                        < STAGES.index(tail["stage"]):
                    errors.append("snapshot stage moves backwards "
                                  "from the history tail")
                if tail.get("true_number") == "closed":
                    errors.append("snapshot follows a closed "
                                  "history tail (closed is "
                                  "terminal; no reopening)")
            else:
                errors.append("snapshot is neither the history "
                              "tail nor its exact next link "
                              "(seq/hash drift from recorded "
                              "history)")
    if ledger_record is not None:
        checked = check_ledger(ledger_record)
        ledger_closed = checked["verdict"] == "ledger_valid"
        if closed and not ledger_closed:
            errors.append("snapshot claims closed but the ledger "
                          "is not ledger_valid: "
                          + "; ".join(checked["errors"][:3]))
        if ledger_closed and not closed:
            errors.append("ledger has the closing entry but the "
                          "snapshot is still open (drift)")
        if ledger_closed and closed and at:
            closing = [e for e in ledger_record.get("entries", [])
                       if isinstance(e, dict)
                       and e.get("item") == ITEM]
            if closing:
                recorded = _ts(closing[0].get("recorded_at"),
                               "ledger.recorded_at", [])
                if recorded and recorded > at:
                    errors.append("closed snapshot precedes the "
                                  "ledger closing entry")
    if errors:
        verdict = "invalid"
    elif stale:
        verdict = "stale_snapshot"
    else:
        verdict = "snapshot_valid"
    return {"verdict": verdict, "seq": seq, "stage": stage,
            "snapshot_contrast": contrast, "closed": closed,
            "age_minutes": age_minutes,
            "max_age_minutes": max_age_minutes,
            "errors": errors, **base,
            "note": "单快照校验有效≠本件已翻数；真数仍报 "
                    "0/68，翻数须主席亲手落账本。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义真数单快照校验（只本地）")
    ap.add_argument("record", nargs="?", help="snapshot JSON")
    ap.add_argument("--history", help="history JSON to match "
                                      "the tail/next link against")
    ap.add_argument("--ledger", help="ledger JSON to cross-check "
                                     "a closed snapshot against")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp for freshness")
    ap.add_argument("--max-age-minutes", type=float,
                    default=DEFAULT_MAX_AGE_MINUTES,
                    help="freshness bound in minutes")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_snapshot",
                          "note": "no snapshot record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        history_record = json.loads(Path(args.history).read_text(
            encoding="utf-8")) if args.history else None
        ledger_record = json.loads(Path(args.ledger).read_text(
            encoding="utf-8")) if args.ledger else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_snapshot(
        record, history_record=history_record,
        ledger_record=ledger_record, as_of=args.as_of,
        max_age_minutes=args.max_age_minutes)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "snapshot_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
