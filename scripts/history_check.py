#!/usr/bin/env python3
"""Validate the semantic true-number snapshot history. Local only.

Distinct from neighbours: ledger_check validates the append-only
ledger chain, entry_check one candidate entry before append, and
append_check one append receipt. This tool validates the dated
history of observed numbers for semantic_contrast100 over time:
each snapshot records observed_at, stage, true_number and
contrast, hash-chained to its predecessor so backdating,
deleting or rewriting an earlier observation breaks the chain.

Pinned progression, no invented numbers: contrast is n/100 with
n monotonic non-decreasing (a later snapshot never reports fewer
than an earlier one); true_number stays 0/68 in every snapshot
until a terminal closed snapshot, which is allowed only at
contrast 100/100 and stage closed, recorded by deeprhys-chair
personally, and nothing may follow it claiming the item open or
lower again. Stage rank never moves backwards
(not_started < collecting < sealed < scoring < judged <
unblinded < passed < accepted < closed); passed/accepted/closed
require contrast 100/100, and accepted/closed require an earlier
passed snapshot (acceptance cannot precede the pass it accepts).
Declared latest values, if given, must match the tail verbatim.
An optional ledger cross-check requires a claimed closed history
to be backed by a ledger_valid ledger whose closing entry is not
after the first closed snapshot, and a valid closing ledger with
a history tail still open is drift. Empty/absent history is
honest no_history, true number still 0/68. This tool never
records a snapshot and never flips the number:
flips_true_number is always False. Synthetic never counts.
Exit 0 = history valid, 1 = invalid/no_history/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import GENESIS_PREV, ITEM, RECORDER, check_ledger

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
SNAPSHOT_ID_RE = re.compile(r"^semantic-history-[1-9][0-9]*$")
CONTRAST_RE = re.compile(r"^([0-9]{1,3})/100$")
STAGES = ("not_started", "collecting", "sealed", "scoring",
          "judged", "unblinded", "passed", "accepted", "closed")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def snapshot_digest(snapshot):
    body = {k: v for k, v in snapshot.items()
            if k != "snapshot_hash"}
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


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


def check_history(record, ledger_record=None, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_history", "snapshots": 0,
                "errors": [], **base,
                "note": "无快照史≠已翻数；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "snapshots": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "snapshots": 0,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("history must not claim flips_true_number")
    snapshots = record.get("snapshots")
    if snapshots is None or snapshots == []:
        if errors:
            return {"verdict": "invalid", "snapshots": 0,
                    "errors": errors, **base}
        return {"verdict": "no_history", "snapshots": 0,
                "errors": [], **base,
                "note": "快照史为空≠已翻数；真数仍 0/68。"}
    if not isinstance(snapshots, list) \
            or not all(isinstance(s, dict) for s in snapshots):
        errors.append("snapshots must be a list of objects")
        return {"verdict": "invalid", "snapshots": 0,
                "errors": errors, **base}
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    seen_ids, seen_sources = set(), set()
    prev_hash, prev_at = GENESIS_PREV, None
    prev_contrast, prev_rank = -1, -1
    seen_passed = False
    closed_at = None
    tail = None
    for idx, snap in enumerate(snapshots):
        where = f"snapshots[{idx}]"
        if snap.get("seq") != idx + 1:
            errors.append(f"{where}.seq must be {idx + 1} "
                          "(contiguous from 1; a gap means a "
                          "deleted snapshot)")
        sid = snap.get("snapshot_id")
        if not isinstance(sid, str) \
                or not SNAPSHOT_ID_RE.match(sid):
            errors.append(f"{where}.snapshot_id must be "
                          "semantic-history-<n>")
        elif sid in seen_ids:
            errors.append(f"{where}.snapshot_id duplicates an "
                          "earlier snapshot")
        else:
            seen_ids.add(sid)
        if snap.get("prev_snapshot_hash") != prev_hash:
            errors.append(f"{where}.prev_snapshot_hash does not "
                          "link to the previous snapshot (history "
                          "rewritten, deleted or reordered)")
        claimed = _hash(snap.get("snapshot_hash"),
                        f"{where}.snapshot_hash", errors)
        if claimed and claimed != snapshot_digest(snap):
            errors.append(f"{where}.snapshot_hash does not match "
                          "recomputed digest (snapshot altered "
                          "after recording)")
        if claimed:
            prev_hash = claimed
        at = _ts(snap.get("observed_at"),
                 f"{where}.observed_at", errors)
        if at and prev_at and at <= prev_at:
            errors.append(f"{where}.observed_at must be strictly "
                          "after the previous snapshot (no "
                          "backdating or merged instant)")
        if at:
            prev_at = at
        if at and as_of_dt and at > as_of_dt:
            errors.append(f"{where}.observed_at is after as_of "
                          "(future snapshot)")
        stage = snap.get("stage")
        if stage not in STAGES:
            errors.append(f"{where}.stage must be one of "
                          + "/".join(STAGES))
            rank = prev_rank
        else:
            rank = STAGES.index(stage)
            if rank < prev_rank:
                errors.append(f"{where}.stage moves backwards "
                              f"from {STAGES[prev_rank]} to "
                              f"{stage} (stage never regresses)")
            prev_rank = max(prev_rank, rank)
        contrast = snap.get("contrast")
        match = CONTRAST_RE.match(contrast) \
            if isinstance(contrast, str) else None
        numerator = None
        if not match or int(match.group(1)) > 100:
            errors.append(f"{where}.contrast must be n/100 "
                          "with 0 <= n <= 100")
        else:
            numerator = int(match.group(1))
            if numerator < prev_contrast:
                errors.append(f"{where}.contrast {contrast} is "
                              "below an earlier snapshot "
                              "(numbers never go backwards)")
            prev_contrast = max(prev_contrast, numerator)
        true_number = snap.get("true_number")
        if closed_at is not None:
            errors.append(f"{where} follows a closed snapshot "
                          "(closed is terminal; no reopening)")
        if true_number == "closed":
            if stage != "closed":
                errors.append(f"{where}.true_number closed "
                              "requires stage closed")
            if numerator != 100:
                errors.append(f"{where}.true_number closed "
                              "requires contrast 100/100")
            if snap.get("recorded_by") != RECORDER:
                errors.append(f"{where}.recorded_by must be "
                              f"{RECORDER} personally for the "
                              "closed snapshot")
            if not seen_passed:
                errors.append(f"{where} closes without an "
                              "earlier passed snapshot")
            if closed_at is None:
                closed_at = at
        elif true_number != "0/68":
            errors.append(f"{where}.true_number must be 0/68 "
                          "until the terminal closed snapshot "
                          "(no invented numerator)")
        if stage in ("passed", "accepted", "closed") \
                and numerator != 100:
            errors.append(f"{where}.stage {stage} requires "
                          "contrast 100/100")
        if stage == "accepted" and not seen_passed:
            errors.append(f"{where} is accepted without an "
                          "earlier passed snapshot")
        if stage == "passed":
            seen_passed = True
        source = _hash(snap.get("source_hash"),
                       f"{where}.source_hash", errors)
        if source:
            if source in seen_sources:
                errors.append(f"{where}.source_hash duplicates "
                              "an earlier snapshot (same evidence "
                              "recounted as new)")
            seen_sources.add(source)
        label = snap.get("source_label")
        if not isinstance(label, str) or not label.strip() \
                or label.strip().lower() in PLACEHOLDERS:
            errors.append(f"{where}.source_label must be a real "
                          "non-placeholder string")
        if snap.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")
        tail = snap
    for field, key in (("declared_latest_stage", "stage"),
                       ("declared_latest_true_number",
                        "true_number"),
                       ("declared_latest_contrast", "contrast")):
        if record.get(field) is not None \
                and record.get(field) != tail.get(key):
            errors.append(f"{field} differs from the tail "
                          "snapshot (declared latest must match "
                          "history verbatim)")
    if record.get("declared_snapshots") is not None \
            and record.get("declared_snapshots") != len(snapshots):
        errors.append("declared_snapshots differs from the "
                      "snapshot count")
    if ledger_record is not None:
        checked = check_ledger(ledger_record)
        ledger_closed = checked["verdict"] == "ledger_valid"
        if closed_at is not None and not ledger_closed:
            errors.append("history claims closed but the ledger "
                          "is not ledger_valid: "
                          + "; ".join(checked["errors"][:3]))
        if ledger_closed and closed_at is None:
            errors.append("ledger has the closing entry but "
                          "history tail is still open (drift: "
                          "history not brought up to date)")
        if ledger_closed and closed_at is not None:
            closing = [e for e in ledger_record.get("entries", [])
                       if isinstance(e, dict)
                       and e.get("item") == ITEM]
            if closing:
                rec_errors = []
                recorded = _ts(closing[0].get("recorded_at"),
                               "ledger.recorded_at", rec_errors)
                if recorded and recorded > closed_at:
                    errors.append("closed snapshot precedes the "
                                  "ledger closing entry "
                                  "(history claims closed before "
                                  "it was recorded)")
    verdict = "invalid" if errors else "history_valid"
    return {"verdict": verdict, "snapshots": len(snapshots),
            "latest_stage": tail.get("stage"),
            "latest_contrast": tail.get("contrast"),
            "closed": closed_at is not None,
            "errors": errors, **base,
            "note": "快照史校验有效≠本件已翻数；真数仍报 "
                    "0/68，翻数须主席亲手落账本。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义真数快照史校验（只本地）")
    ap.add_argument("record", nargs="?", help="history JSON")
    ap.add_argument("--ledger", dest="ledger",
                    help="ledger JSON to cross-check a closed "
                         "history against")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp; snapshots after it are "
                         "future-dated")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_history",
                          "snapshots": 0,
                          "note": "no history record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        ledger_record = None
        if args.ledger:
            ledger_record = json.loads(Path(args.ledger).read_text(
                encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_history(record, ledger_record=ledger_record,
                           as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "history_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
