#!/usr/bin/env python3
"""Validate a semantic ledger append receipt. Local only.

Distinct from neighbours: entry_check gates ONE candidate entry
before append; ledger_check validates the whole chain after
recording. This tool validates the append operation receipt
itself: that exactly one pinned closing entry for
semantic_contrast100 was appended to the prior ledger and nothing
else changed -- after entries are before entries verbatim plus the
candidate as the new tail, counts grow by exactly one, tail hashes
and canonical ledger digests match the receipt, appended_by is
deeprhys-chair personally, and appended_at is strictly after the
entry's recorded_at (proposing/recording and the append act are
separate, not one merged instant). A retry of an append already
present is already_appended, never a second append. This tool
never appends: append_performed_by_tool and flips_true_number are
always False; a valid receipt still needs the chair's own hand in
the real ledger. No receipt is honest not_appended, true 0/68.
Synthetic never counts.
Exit 0 = append receipt valid, 1 = invalid/not_appended/
already_appended/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from entry_check import check_entry
from ledger_check import ENTRY_ID_RE, GENESIS_PREV, ITEM, RECORDER
from ledger_check import check_ledger

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
APPEND_ID_RE = re.compile(r"^semantic-append-[1-9][0-9]*$")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def ledger_digest(entries):
    raw = json.dumps(entries, sort_keys=True,
                     separators=(",", ":"),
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


def _entries(ledger, field, errors):
    if ledger is None:
        return None
    if not isinstance(ledger, dict):
        errors.append(f"{field} must be an object")
        return None
    if ledger.get("synthetic") is True:
        errors.append(f"{field} is synthetic; never counts")
        return None
    _forbidden(ledger, field, errors)
    if ledger.get("price") is not None:
        errors.append(f"{field}.price must be null")
    entries = ledger.get("entries")
    if entries is None:
        return []
    if not isinstance(entries, list) \
            or not all(isinstance(e, dict) for e in entries):
        errors.append(f"{field}.entries must be a list of objects")
        return None
    return entries


def check_append(record, before=None, after=None, candidate=None,
                 prior_appends=None):
    errors = []
    base = {"append_performed_by_tool": False,
            "flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "not_appended", "errors": [], **base,
                "note": "无追加回执≠已入账；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("receipt must not claim flips_true_number "
                      "(append receipt is not the ledger flip)")
    append_id = record.get("append_id")
    if not isinstance(append_id, str) \
            or not APPEND_ID_RE.match(append_id):
        errors.append("append_id must be semantic-append-<n>")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    entry_id = record.get("entry_id")
    if not isinstance(entry_id, str) \
            or not ENTRY_ID_RE.match(entry_id):
        errors.append("entry_id must be semantic-ledger-entry-<n>")
    entry_hash = _hash(record.get("entry_hash"), "entry_hash",
                       errors)
    before_count = record.get("before_entries")
    after_count = record.get("after_entries")
    for field, val in (("before_entries", before_count),
                       ("after_entries", after_count)):
        if not isinstance(val, int) or isinstance(val, bool) \
                or val < 0:
            errors.append(f"{field} must be a non-negative integer")
    if isinstance(before_count, int) \
            and isinstance(after_count, int) \
            and after_count != before_count + 1:
        errors.append("after_entries must be before_entries + 1 "
                      "(exactly one entry appended, no batch, "
                      "no deletion)")
    before_tail = _hash(record.get("before_tail_hash"),
                        "before_tail_hash", errors)
    after_tail = _hash(record.get("after_tail_hash"),
                       "after_tail_hash", errors)
    if before_count == 0 and before_tail \
            and before_tail != GENESIS_PREV:
        errors.append("before_tail_hash must be genesis (64 zeros) "
                      "when before_entries is 0")
    if before_count and before_tail == GENESIS_PREV:
        errors.append("before_tail_hash must not be genesis when "
                      "the prior ledger is non-empty")
    if entry_hash and after_tail and after_tail != entry_hash:
        errors.append("after_tail_hash must equal entry_hash "
                      "(appended entry is the new tail)")
    before_digest = _hash(record.get("before_ledger_hash"),
                          "before_ledger_hash", errors)
    after_digest = _hash(record.get("after_ledger_hash"),
                         "after_ledger_hash", errors)
    if before_digest and after_digest \
            and before_digest == after_digest:
        errors.append("before/after ledger hashes must differ "
                      "(an append changes the ledger)")
    appended_by = record.get("appended_by")
    if appended_by != RECORDER:
        errors.append(f"appended_by must be {RECORDER} personally")
    for seat in ("collector", "seal_holder", "scorer", "judge"):
        other = record.get(seat)
        if other is not None and other == appended_by:
            errors.append(f"appended_by must differ from {seat}")
    rationale = record.get("rationale")
    if not isinstance(rationale, str) or not rationale.strip() \
            or rationale.strip().lower() in PLACEHOLDERS:
        errors.append("rationale must be a real non-placeholder "
                      "string")
    for field, want in (("true_number_before", "0/68"),
                        ("true_number_after", "closed"),
                        ("contrast_before", "0/100"),
                        ("contrast_after", "100/100")):
        if record.get(field) != want:
            errors.append(f"{field} must be {want} (pinned "
                          "transition; no invented numerator)")
    appended_at = _ts(record.get("appended_at"), "appended_at",
                      errors)
    recorded_at = _ts(record.get("recorded_at"), "recorded_at",
                      errors)
    if appended_at and recorded_at:
        if appended_at < recorded_at:
            errors.append("appended_at must not precede "
                          "recorded_at")
        elif appended_at == recorded_at:
            errors.append("appended_at equals recorded_at "
                          "(recording and append are separate "
                          "acts, not one merged instant)")

    if prior_appends is not None:
        if not isinstance(prior_appends, list):
            errors.append("prior_appends must be a list")
        else:
            for prior in prior_appends:
                if not isinstance(prior, dict):
                    continue
                if prior.get("entry_hash") == entry_hash \
                        and entry_hash:
                    if prior.get("append_id") == append_id:
                        return {"verdict": "already_appended",
                                "errors": [], **base,
                                "note": "同一追加已登记，不重复"
                                        "追加；本件不写账。"}
                    errors.append("entry_hash already appended "
                                  "under another append_id")
                elif prior.get("append_id") == append_id:
                    errors.append("append_id already used for a "
                                  "different entry")

    before_entries = _entries(before, "before", errors)
    after_entries = _entries(after, "after", errors)
    if before_entries is not None:
        if isinstance(before_count, int) \
                and len(before_entries) != before_count:
            errors.append("before_entries count differs from the "
                          "supplied before ledger")
        tail = before_entries[-1]["entry_hash"] \
            if before_entries else GENESIS_PREV
        if before_tail and tail != before_tail:
            errors.append("before_tail_hash differs from the "
                          "supplied before ledger tail")
        if before_digest \
                and ledger_digest(before_entries) != before_digest:
            errors.append("before_ledger_hash differs from the "
                          "supplied before ledger (drift: stop)")
        if any(e.get("entry_hash") == entry_hash
               for e in before_entries) and entry_hash:
            return {"verdict": "already_appended", "errors": [],
                    **base,
                    "note": "该条目已在追加前账本中，不重复追加；"
                            "本件不写账。"}
        if any(e.get("item") == ITEM for e in before_entries):
            errors.append(f"{ITEM} already recorded before this "
                          "append (no re-close or reopen)")
    if candidate is not None:
        if not isinstance(candidate, dict):
            errors.append("candidate must be an object")
        else:
            for field in ("entry_id", "entry_hash", "item",
                          "recorded_at", "true_number_before",
                          "true_number_after", "contrast_before",
                          "contrast_after"):
                if candidate.get(field) != record.get(field):
                    errors.append(f"candidate.{field} differs from "
                                  "append receipt")
            if isinstance(before_count, int) \
                    and candidate.get("seq") != before_count + 1:
                errors.append("candidate.seq must be "
                              "before_entries + 1")
            if before_tail \
                    and candidate.get("prev_entry_hash") \
                    != before_tail:
                errors.append("candidate.prev_entry_hash must "
                              "equal before_tail_hash")
            checked = check_entry(candidate, before)
            if checked["verdict"] != "entry_valid":
                errors.append("candidate is not a valid entry to "
                              "append: "
                              + "; ".join(checked["errors"][:3]))
    if after_entries is not None:
        if isinstance(after_count, int) \
                and len(after_entries) != after_count:
            errors.append("after_entries count differs from the "
                          "supplied after ledger")
        tail = after_entries[-1].get("entry_hash") \
            if after_entries else None
        if after_tail and tail != after_tail:
            errors.append("after_tail_hash differs from the "
                          "supplied after ledger tail")
        if after_digest \
                and ledger_digest(after_entries) != after_digest:
            errors.append("after_ledger_hash differs from the "
                          "supplied after ledger (drift: stop)")
        if before_entries is not None:
            if after_entries[:len(before_entries)] \
                    != before_entries:
                errors.append("after ledger rewrites prior history "
                              "(prefix must equal before entries "
                              "verbatim; append-only)")
            if len(after_entries) != len(before_entries) + 1:
                errors.append("after ledger must hold exactly one "
                              "more entry than before")
            elif candidate is not None \
                    and after_entries[-1] != candidate:
                errors.append("after ledger tail is not the "
                              "candidate entry verbatim")
        checked = check_ledger(after)
        if checked["verdict"] != "ledger_valid":
            errors.append("after ledger is not a valid ledger "
                          "chain: "
                          + "; ".join(checked["errors"][:3]))

    verdict = "invalid" if errors else "append_valid"
    return {"verdict": verdict, "errors": errors,
            "before_entries": before_count,
            "after_entries": after_count, **base,
            "note": "追加回执校验有效≠本件已追加/翻数；入账须"
                    "主席亲手落真实账本，本件不写账。"}


def _load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="Validate a semantic ledger append receipt "
                    "(never appends).")
    ap.add_argument("record", nargs="?",
                    help="append receipt JSON (omit = none)")
    ap.add_argument("--before", help="before ledger JSON")
    ap.add_argument("--after", help="after ledger JSON")
    ap.add_argument("--candidate", help="candidate entry JSON")
    args = ap.parse_args(argv)
    try:
        record = _load(args.record) if args.record else None
        before = _load(args.before) if args.before else None
        after = _load(args.after) if args.after else None
        candidate = _load(args.candidate) if args.candidate else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_append(record, before, after, candidate)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "append_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
