#!/usr/bin/env python3
"""Validate the semantic true-number ledger chain. Local only.

Distinct from neighbours: pass_check validates the pass table,
accept_check the commander's acceptance, close_check the closure
record; all three forbid claiming the number flipped. This tool
validates the act after closure: the append-only ledger entry
that records the transition in the true-number ledger. It never
writes the ledger itself: flips_true_number in the output is
always False, and a valid chain still needs the chair's own
entry landed in the real ledger to take effect.

Chain rules: entries carry contiguous seq from 1, strictly
increasing recorded_at, prev_entry_hash linkage (genesis prev is
64 zeros, only at seq 1) and entry_hash = sha256 of the canonical
JSON of the entry without entry_hash, so rewriting, deleting or
reordering history breaks recomputation. Exactly one entry may
close this item: item semantic_contrast100, transition pinned
true 0/68 -> closed and contrast 0/100 -> 100/100 (no invented
numerator), closure_decision closed, recorded_by deeprhys-chair
personally and distinct from collector/seal_holder/scorer/judge,
recorded_at strictly after closed_at (closing and recording are
separate acts, not one merged instant). Other items' entries may
share the chain but must not claim this item's transition, and no
entry may reopen or re-close it. An empty/absent ledger is honest
not_recorded, true number still 0/68. Synthetic never counts.
Exit 0 = ledger chain valid with the closing entry, 1 = invalid/
not_recorded/synthetic, 2 = unreadable input.

Note: repo already has a CI scripts/ledger_check.py; when the
chair pushes this file it should land renamed, e.g.
scripts/semantic_ledger_check.py, to avoid the collision.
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

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
ENTRY_ID_RE = re.compile(r"^semantic-ledger-entry-[1-9][0-9]*$")
GENESIS_PREV = "0" * 64
ITEM = "semantic_contrast100"
RECORDER = "deeprhys-chair"
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def entry_digest(entry):
    body = {k: v for k, v in entry.items() if k != "entry_hash"}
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


def check_ledger(record, closure_record=None, closure_sha256=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "not_recorded", "entries": 0,
                "errors": [], **base}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "entries": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "entries": 0,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    entries = record.get("entries")
    if entries is None or entries == []:
        if errors:
            return {"verdict": "invalid", "entries": 0,
                    "errors": errors, **base}
        return {"verdict": "not_recorded", "entries": 0,
                "errors": [], **base,
                "note": "账本无入账条目≠已翻数；真数仍 0/68。"}
    if not isinstance(entries, list) \
            or not all(isinstance(e, dict) for e in entries):
        errors.append("entries must be a list of entry objects")
        return {"verdict": "invalid", "entries": 0,
                "errors": errors, **base}
    seen_ids, seen_closure_hashes = set(), set()
    prev_hash, prev_recorded = GENESIS_PREV, None
    closing = []
    for idx, entry in enumerate(entries):
        where = f"entries[{idx}]"
        seq = entry.get("seq")
        if seq != idx + 1:
            errors.append(f"{where}.seq must be {idx + 1} "
                          "(contiguous from 1; a gap means a "
                          "deleted entry)")
        entry_id = entry.get("entry_id")
        if not isinstance(entry_id, str) \
                or not ENTRY_ID_RE.match(entry_id):
            errors.append(f"{where}.entry_id must be "
                          "semantic-ledger-entry-<n>")
        elif entry_id in seen_ids:
            errors.append(f"{where}.entry_id duplicates an "
                          "earlier entry")
        else:
            seen_ids.add(entry_id)
        if entry.get("prev_entry_hash") != prev_hash:
            errors.append(f"{where}.prev_entry_hash does not "
                          "link to the previous entry (history "
                          "rewritten, deleted or reordered)")
        claimed = _hash(entry.get("entry_hash"),
                        f"{where}.entry_hash", errors)
        if claimed and claimed != entry_digest(entry):
            errors.append(f"{where}.entry_hash does not match "
                          "recomputed digest (entry content was "
                          "altered after recording)")
        recorded = _ts(entry.get("recorded_at"),
                       f"{where}.recorded_at", errors)
        if recorded and prev_recorded and recorded <= prev_recorded:
            errors.append(f"{where}.recorded_at must be strictly "
                          "after the previous entry")
        if recorded:
            prev_recorded = recorded
        if claimed:
            prev_hash = claimed
        if entry.get("item") != ITEM:
            for field in ("true_number_after", "contrast_after"):
                if entry.get(field) in ("closed", "100/100"):
                    errors.append(f"{where} is not the {ITEM} "
                                  f"entry but claims {field}")
            continue
        closing.append((idx, entry, recorded))
    if len(closing) == 0:
        errors.append(f"no {ITEM} closing entry in the ledger")
    elif len(closing) > 1:
        errors.append(f"{ITEM} is closed by more than one entry "
                      "(close once; no re-close or reopen)")
    for idx, entry, recorded in closing:
        where = f"entries[{idx}]"
        if entry.get("closure_decision") != "closed":
            errors.append(f"{where}.closure_decision must be "
                          "closed (pending/rejected never records)")
        for field, want in (("true_number_before", "0/68"),
                            ("true_number_after", "closed"),
                            ("contrast_before", "0/100"),
                            ("contrast_after", "100/100")):
            if entry.get(field) != want:
                errors.append(f"{where}.{field} must be {want} "
                              "(pinned transition; no invented "
                              "numerator)")
        recorder = entry.get("recorded_by")
        if recorder != RECORDER:
            errors.append(f"{where}.recorded_by must be "
                          f"{RECORDER} personally (the chair "
                          "lands the ledger entry)")
        for seat in ("collector", "seal_holder", "scorer",
                     "judge"):
            other = entry.get(seat)
            if other is not None and other == recorder:
                errors.append(f"{where}.recorded_by must differ "
                              f"from {seat}")
        rationale = entry.get("rationale")
        if not isinstance(rationale, str) \
                or not rationale.strip() \
                or rationale.strip().lower() in PLACEHOLDERS:
            errors.append(f"{where}.rationale must be a real "
                          "non-placeholder string")
        closure_hash = _hash(entry.get("closure_hash"),
                             f"{where}.closure_hash", errors)
        if closure_hash:
            if closure_hash in seen_closure_hashes:
                errors.append(f"{where}.closure_hash already "
                              "recorded by an earlier entry")
            seen_closure_hashes.add(closure_hash)
            if closure_sha256 is not None \
                    and closure_hash != closure_sha256:
                errors.append(f"{where}.closure_hash differs "
                              "from the closure file bytes "
                              "(drift: stop, do not record)")
        closed = _ts(entry.get("closed_at"),
                     f"{where}.closed_at", errors)
        if recorded and closed:
            if recorded < closed:
                errors.append(f"{where}.recorded_at must not "
                              "precede closed_at (no recording "
                              "before closure)")
            elif recorded == closed:
                errors.append(f"{where}.recorded_at equals "
                              "closed_at (closing and recording "
                              "are separate acts, not one merged "
                              "instant)")
        if closure_record is not None:
            if not isinstance(closure_record, dict):
                errors.append("closure record must be an object")
            else:
                checked = check_close(closure_record)
                if checked["verdict"] != "closure_valid":
                    errors.append("referenced closure is not a "
                                  "valid closure record: "
                                  + "; ".join(checked["errors"][:3]))
                for field in ("true_number_before",
                              "true_number_after",
                              "contrast_before", "contrast_after",
                              "closed_at"):
                    if closure_record.get(field) != entry.get(field):
                        errors.append(f"{where}.{field} differs "
                                      "from closure record")
                if closure_record.get("decision") \
                        != entry.get("closure_decision"):
                    errors.append(f"{where}.closure_decision "
                                  "differs from closure record")
    verdict = "invalid" if errors else "ledger_valid"
    return {"verdict": verdict, "entries": len(entries),
            "closing_entries": len(closing), "errors": errors,
            **base,
            "note": "账本链校验有效≠本件已翻数；入账须主席"
                    "亲手落真实账本，本件不写账。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义真数账本链校验（只本地）")
    ap.add_argument("record", nargs="?", help="ledger JSON")
    ap.add_argument("--closure", dest="closure",
                    help="closure JSON to cross-check (its file "
                         "sha256 must match closure_hash)")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_recorded",
                          "entries": 0,
                          "note": "no ledger record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        closure_record = None
        closure_sha = None
        if args.closure:
            raw = Path(args.closure).read_bytes()
            closure_sha = hashlib.sha256(raw).hexdigest()
            closure_record = json.loads(raw.decode("utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_ledger(record, closure_record=closure_record,
                          closure_sha256=closure_sha)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "ledger_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
