#!/usr/bin/env python3
"""Validate a proposed single ledger entry before append. Local only.

Distinct from neighbours: ledger_check validates the whole
append-only true-number ledger chain after entries are recorded;
close_check validates the closure record. This tool is the
pre-append gate for ONE candidate entry: given the existing ledger
(possibly empty) and a proposed closing entry for
semantic_contrast100, it checks the candidate would extend the
chain cleanly -- seq is tail+1, prev_entry_hash links to the tail
(genesis zeros only on an empty ledger), entry_hash recomputes,
recorded_at is strictly after both the tail entry and closed_at
(closing and recording are separate acts), the item is not already
recorded (no re-close/reopen; an identical entry already present
is already_recorded, never appended twice), entry_id and
closure_hash are unused, the transition is pinned true 0/68 ->
closed and contrast 0/100 -> 100/100 (no invented numerator),
recorded_by is deeprhys-chair personally and distinct from
collector/seal_holder/scorer/judge. A broken existing chain stops
the append: never extend a chain whose linkage/digests already
fail. This tool never appends anything: appended and
flips_true_number in the output are always False, and a valid
candidate still needs the chair's own hand to land it in the real
ledger. No candidate is honest not_proposed, true number 0/68.
Synthetic never counts.
Exit 0 = candidate entry valid to append, 1 = invalid/
not_proposed/already_recorded/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from close_check import check_close
from ledger_check import ENTRY_ID_RE, GENESIS_PREV, ITEM, RECORDER
from ledger_check import entry_digest

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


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


def _existing_entries(ledger, errors):
    """Return existing entries, validating chain linkage/digests.

    The existing chain may legitimately hold only other items'
    entries (this item's closing entry is the candidate), so this
    checks linkage only, not ledger_check's closing-entry rule.
    """
    if ledger is None:
        return []
    if not isinstance(ledger, dict):
        errors.append("ledger must be an object")
        return []
    if ledger.get("synthetic") is True:
        errors.append("existing ledger is synthetic; never append "
                      "onto synthetic history")
        return []
    _forbidden(ledger, "ledger", errors)
    if ledger.get("price") is not None:
        errors.append("ledger.price must be null")
    entries = ledger.get("entries")
    if entries is None or entries == []:
        return []
    if not isinstance(entries, list) \
            or not all(isinstance(e, dict) for e in entries):
        errors.append("ledger.entries must be a list of entry "
                      "objects")
        return []
    prev_hash, prev_recorded = GENESIS_PREV, None
    for idx, entry in enumerate(entries):
        where = f"ledger.entries[{idx}]"
        if entry.get("seq") != idx + 1:
            errors.append(f"{where}.seq must be {idx + 1} "
                          "(existing chain broken; do not append)")
        if entry.get("prev_entry_hash") != prev_hash:
            errors.append(f"{where}.prev_entry_hash does not link "
                          "(existing chain broken; do not append)")
        claimed = entry.get("entry_hash")
        if not isinstance(claimed, str) \
                or not HASH_RE.match(claimed) \
                or claimed != entry_digest(entry):
            errors.append(f"{where}.entry_hash does not recompute "
                          "(existing chain broken; do not append)")
        else:
            prev_hash = claimed
        recorded = _ts(entry.get("recorded_at"),
                       f"{where}.recorded_at", errors)
        if recorded and prev_recorded and recorded <= prev_recorded:
            errors.append(f"{where}.recorded_at must be strictly "
                          "after the previous entry (existing "
                          "chain broken; do not append)")
        if recorded:
            prev_recorded = recorded
    return entries


def check_entry(candidate, ledger=None, closure_record=None,
                closure_sha256=None):
    errors = []
    base = {"appended": False, "flips_true_number": False,
            "true_number": "0/68", "contrast": "0/100",
            "price": None}
    if candidate is None:
        return {"verdict": "not_proposed", "errors": [], **base,
                "note": "无拟追加条目≠已入账；真数仍 0/68。"}
    if not isinstance(candidate, dict):
        return {"verdict": "invalid",
                "errors": ["candidate must be an object"], **base}
    if candidate.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base}
    _forbidden(candidate, "candidate", errors)
    if candidate.get("price") is not None:
        errors.append("candidate.price must be null")

    entries = _existing_entries(ledger, errors)
    tail = entries[-1] if entries else None
    want_seq = len(entries) + 1
    want_prev = tail["entry_hash"] if tail else GENESIS_PREV

    # Idempotence: the identical entry already recorded is not
    # appended again.
    cand_id = candidate.get("entry_id")
    cand_hash = candidate.get("entry_hash")
    for entry in entries:
        if cand_id is not None and entry.get("entry_id") == cand_id \
                and entry.get("entry_hash") == cand_hash:
            return {"verdict": "already_recorded", "errors": [],
                    "existing_seq": entry.get("seq"), **base,
                    "note": "该条目已在账本中，不重复追加；"
                            "本件不写账。"}
    if any(e.get("item") == ITEM for e in entries):
        errors.append(f"{ITEM} already has a ledger entry "
                      "(close once; no re-close or reopen)")

    if candidate.get("item") != ITEM:
        errors.append(f"candidate.item must be {ITEM} (this gate "
                      "only appends this item's closing entry)")
    if candidate.get("seq") != want_seq:
        errors.append(f"candidate.seq must be {want_seq} "
                      "(tail seq + 1; no gap, no reuse)")
    if not isinstance(cand_id, str) \
            or not ENTRY_ID_RE.match(cand_id):
        errors.append("candidate.entry_id must be "
                      "semantic-ledger-entry-<n>")
    elif any(e.get("entry_id") == cand_id for e in entries):
        errors.append("candidate.entry_id already used by an "
                      "existing entry")
    if candidate.get("prev_entry_hash") != want_prev:
        errors.append("candidate.prev_entry_hash must link to "
                      + ("the ledger tail" if tail else
                         "genesis (64 zeros) on an empty ledger"))
    claimed = _hash(cand_hash, "candidate.entry_hash", errors)
    if claimed and claimed != entry_digest(candidate):
        errors.append("candidate.entry_hash does not match "
                      "recomputed digest (content altered after "
                      "hashing; rehash before proposing)")
    if claimed and any(e.get("entry_hash") == claimed
                       for e in entries):
        errors.append("candidate.entry_hash duplicates an "
                      "existing entry")

    recorded = _ts(candidate.get("recorded_at"),
                   "candidate.recorded_at", errors)
    if recorded and tail:
        tail_recorded = _ts(tail.get("recorded_at"),
                            "ledger tail recorded_at", [])
        if tail_recorded and recorded <= tail_recorded:
            errors.append("candidate.recorded_at must be strictly "
                          "after the ledger tail entry")
    closed = _ts(candidate.get("closed_at"),
                 "candidate.closed_at", errors)
    if recorded and closed:
        if recorded < closed:
            errors.append("candidate.recorded_at must not precede "
                          "closed_at (no recording before closure)")
        elif recorded == closed:
            errors.append("candidate.recorded_at equals closed_at "
                          "(closing and recording are separate "
                          "acts, not one merged instant)")

    if candidate.get("closure_decision") != "closed":
        errors.append("candidate.closure_decision must be closed "
                      "(pending/rejected never records)")
    for field, want in (("true_number_before", "0/68"),
                        ("true_number_after", "closed"),
                        ("contrast_before", "0/100"),
                        ("contrast_after", "100/100")):
        if candidate.get(field) != want:
            errors.append(f"candidate.{field} must be {want} "
                          "(pinned transition; no invented "
                          "numerator)")
    recorder = candidate.get("recorded_by")
    if recorder != RECORDER:
        errors.append(f"candidate.recorded_by must be {RECORDER} "
                      "personally (the chair lands the entry)")
    for seat in ("collector", "seal_holder", "scorer", "judge"):
        other = candidate.get(seat)
        if other is not None and other == recorder:
            errors.append(f"candidate.recorded_by must differ "
                          f"from {seat}")
    rationale = candidate.get("rationale")
    if not isinstance(rationale, str) or not rationale.strip() \
            or rationale.strip().lower() in PLACEHOLDERS:
        errors.append("candidate.rationale must be a real "
                      "non-placeholder string")
    closure_hash = _hash(candidate.get("closure_hash"),
                         "candidate.closure_hash", errors)
    if closure_hash:
        if any(e.get("closure_hash") == closure_hash
               for e in entries):
            errors.append("candidate.closure_hash already "
                          "recorded by an existing entry")
        if closure_sha256 is not None \
                and closure_hash != closure_sha256:
            errors.append("candidate.closure_hash differs from "
                          "the closure file bytes (drift: stop, "
                          "do not append)")
    if closure_record is not None:
        if not isinstance(closure_record, dict):
            errors.append("closure record must be an object")
        else:
            checked = check_close(closure_record)
            if checked["verdict"] != "closure_valid":
                errors.append("referenced closure is not a valid "
                              "closure record: "
                              + "; ".join(checked["errors"][:3]))
            for field in ("true_number_before", "true_number_after",
                          "contrast_before", "contrast_after",
                          "closed_at"):
                if closure_record.get(field) != candidate.get(field):
                    errors.append(f"candidate.{field} differs "
                                  "from closure record")
            if closure_record.get("decision") \
                    != candidate.get("closure_decision"):
                errors.append("candidate.closure_decision differs "
                              "from closure record")

    verdict = "invalid" if errors else "entry_valid"
    return {"verdict": verdict, "errors": errors,
            "existing_entries": len(entries),
            "would_be_seq": want_seq,
            "would_be_tail_hash": claimed if not errors else None,
            **base,
            "note": "条目校验有效≠已追加入账；追加须主席亲手"
                    "落真实账本，本件不写账。"}


def _load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Validate a proposed semantic ledger entry "
                    "(pre-append gate, never appends).")
    ap.add_argument("candidate", nargs="?",
                    help="candidate entry JSON (omit = none "
                         "proposed)")
    ap.add_argument("--ledger", help="existing ledger JSON")
    ap.add_argument("--closure", help="closure record JSON to "
                                      "cross-check")
    args = ap.parse_args(argv)
    try:
        candidate = _load(args.candidate) if args.candidate else None
        ledger = _load(args.ledger) if args.ledger else None
        closure = _load(args.closure) if args.closure else None
        closure_sha = None
        if args.closure:
            closure_sha = hashlib.sha256(
                Path(args.closure).read_bytes()).hexdigest()
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_entry(candidate, ledger, closure, closure_sha)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "entry_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
