#!/usr/bin/env python3
"""Validate the formal letter register for semantic contrast.

Local only. Distinct from neighbours: memos_check validates
internal memos and their acknowledgement; notes_check free-form
operator notes; incidents_check real incidents. This tool
validates formal letters exchanged between seats during the
semantic_contrast100 run -- orders, reports, requests, receipts,
rulings and notices sent through the ledger -- so every letter
is a named, addressed, dated artefact, replies form a verifiable
chain back to the letter they answer, a ruling only comes from a
seat entitled to rule, and no letter is silently dropped,
answered by nobody while claimed replied, or used as a side
channel for sealed answers or credentials.

Rules: letter ids are semantic-letter-<n>, unique and strictly
increasing with sent_at; sender and recipient are known seats
and never the same seat; cc seats are known, distinct, and
neither sender nor recipient. Subject and body are real text,
normalised subjects never repeat, and body_hash is a unique
64-hex digest (one body never masquerades as two letters).
Kind is order / report / request / receipt / ruling / notice;
a ruling may only be sent by deeprhys-chair or user-helmsman.
reply_to is null or an earlier letter in the register, and a
reply reverses direction: its sender is the original recipient
and its recipient the original sender. Status sent carries no
receipt fields; received / replied / closed need received_by
equal to the recipient and received_at at or after sent_at;
replied additionally requires a later letter in the register
whose reply_to names this letter (claiming a reply that is not
in the register is rejected); closed needs a real closure note,
closed_by one of the two parties and closed_at at or after
received_at; withdrawn needs a real reason and withdrawn_at
after sent_at and is only allowed before receipt (a received
letter cannot be un-sent). contains_sealed_answer /
contains_credential must be explicitly False on every letter.
Sent or received letters unanswered for over 14 days against
as_of are named in stale_ids, never silently aged out.
Declared total/sent/received/replied/closed/withdrawn counts
and letters_hash (canonical JSON of the letter list) must
match derived values verbatim. Timestamps carry a timezone
and, with as_of given, are never in the future. Absent/empty
register is honest no_letters_record, not evidence no letter
was sent. This tool never sends a letter and never flips the
number: flips_true_number is always False, true number still
0/68, contrast 0/100. Synthetic never counts. Exit 0 =
register valid, 1 = invalid/no_letters_record/synthetic,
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
from blocker_check import OWNERS
from ledger_check import ITEM

LETTER_ID_RE = re.compile(r"^semantic-letter-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
KINDS = ("order", "report", "request", "receipt", "ruling",
         "notice")
RULING_SENDERS = ("deeprhys-chair", "user-helmsman")
STATUSES = ("sent", "received", "replied", "closed",
            "withdrawn")
STALE_DAYS = 14
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "sealed_answer", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def letters_hash(letters):
    raw = json.dumps(letters, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (letters "
                              "never carry credentials or "
                              "sealed answers)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _real_text(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be non-empty text")
        return None
    if value.strip().lower() in PLACEHOLDERS:
        errors.append(f"{field} is a placeholder, not real text")
        return None
    return value.strip()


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


def check_letters(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_letters_record", "letters": 0,
             "replied": 0, "stale_ids": [], "errors": [], **base,
             "note": "无信件登记≠没发过信；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "letters": 0, "replied": 0,
                "stale_ids": [],
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "letters": 0,
                "replied": 0, "stale_ids": [], "errors": [],
                **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("letters never flip the true number")
    letters = record.get("letters")
    if letters is None or letters == []:
        if errors:
            return {"verdict": "invalid", "letters": 0,
                    "replied": 0, "stale_ids": [],
                    "errors": errors, **base}
        return dict(empty)
    if not isinstance(letters, list):
        return {"verdict": "invalid", "letters": 0, "replied": 0,
                "stale_ids": [],
                "errors": errors + ["letters must be a list"],
                **base}

    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of if "T" in str(as_of)
                       else f"{as_of}T23:59:59+08:00",
                       "as_of", errors)

    by_id = {}
    for letter in letters:
        if isinstance(letter, dict) and \
                isinstance(letter.get("letter_id"), str):
            by_id.setdefault(letter["letter_id"], letter)
    answered = {letter.get("reply_to") for letter in letters
                if isinstance(letter, dict)
                and letter.get("reply_to")}

    seen_ids, seen_subjects, seen_hashes = set(), set(), set()
    prev_num, prev_sent = 0, None
    counts = {s: 0 for s in STATUSES}
    stale_ids = []
    for i, letter in enumerate(letters):
        where = f"letters[{i}]"
        if not isinstance(letter, dict):
            errors.append(f"{where} must be an object")
            continue
        lid = letter.get("letter_id")
        m = LETTER_ID_RE.match(lid) if isinstance(lid, str) \
            else None
        if not m:
            errors.append(f"{where}.letter_id must be "
                          "semantic-letter-<n>")
            continue
        num = int(m.group(1))
        if lid in seen_ids:
            errors.append(f"{where}.letter_id duplicates {lid}")
        seen_ids.add(lid)
        if num <= prev_num:
            errors.append(f"{where}.letter_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        sender = letter.get("from_seat")
        recipient = letter.get("to_seat")
        if sender not in OWNERS:
            errors.append(f"{where}.from_seat must be a known seat")
        if recipient not in OWNERS:
            errors.append(f"{where}.to_seat must be a known seat")
        if sender is not None and sender == recipient:
            errors.append(f"{where} letter to self is not a letter")
        cc = letter.get("cc", [])
        if not isinstance(cc, list):
            errors.append(f"{where}.cc must be a list")
        else:
            if len(cc) != len(set(cc)):
                errors.append(f"{where}.cc repeats a seat")
            for seat in cc:
                if seat not in OWNERS:
                    errors.append(f"{where}.cc seat {seat!r} "
                                  "is not a known seat")
                elif seat in (sender, recipient):
                    errors.append(f"{where}.cc repeats sender "
                                  "or recipient")
        subject = _real_text(letter.get("subject"),
                             f"{where}.subject", errors)
        if subject is not None:
            norm = " ".join(subject.lower().split())
            if norm in seen_subjects:
                errors.append(f"{where}.subject repeats an "
                              "earlier letter")
            seen_subjects.add(norm)
        _real_text(letter.get("body"), f"{where}.body", errors)
        body_hash = letter.get("body_hash")
        if not isinstance(body_hash, str) or \
                not HASH_RE.match(body_hash):
            errors.append(f"{where}.body_hash must be 64-hex")
        elif body_hash in seen_hashes:
            errors.append(f"{where}.body_hash repeats an earlier "
                          "letter (one body, two letters)")
        else:
            seen_hashes.add(body_hash)
        kind = letter.get("kind")
        if kind not in KINDS:
            errors.append(f"{where}.kind must be one of {KINDS}")
        if kind == "ruling" and sender not in RULING_SENDERS:
            errors.append(f"{where} ruling may only be sent by "
                          f"{RULING_SENDERS}")
        for flag in ("contains_sealed_answer",
                     "contains_credential"):
            if letter.get(flag) is not False:
                errors.append(f"{where}.{flag} must be "
                              "explicitly false (letters are "
                              "never a side channel)")
        reply_to = letter.get("reply_to")
        if reply_to is not None:
            original = by_id.get(reply_to)
            if original is None or reply_to == lid or \
                    reply_to not in seen_ids:
                errors.append(f"{where}.reply_to must name an "
                              "earlier letter in the register")
            else:
                if sender != original.get("to_seat") or \
                        recipient != original.get("from_seat"):
                    errors.append(f"{where} reply must reverse "
                                  "direction (sender is the "
                                  "original recipient, recipient "
                                  "the original sender)")
        sent = _ts(letter.get("sent_at"), f"{where}.sent_at",
                   errors)
        if sent is not None:
            if prev_sent is not None and sent <= prev_sent:
                errors.append(f"{where}.sent_at not strictly "
                              "increasing with letter order")
            prev_sent = sent
            if as_of_dt is not None and sent > as_of_dt:
                errors.append(f"{where}.sent_at is in the "
                              "future vs as_of")
        status = letter.get("status", "sent")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        counts[status] += 1
        received_at = None
        if status in ("received", "replied", "closed"):
            if letter.get("received_by") != recipient:
                errors.append(f"{where}.received_by must be the "
                              "recipient seat")
            received_at = _ts(letter.get("received_at"),
                              f"{where}.received_at", errors)
            if received_at is not None and sent is not None \
                    and received_at < sent:
                errors.append(f"{where}.received_at before sent_at")
        elif letter.get("received_by") is not None or \
                letter.get("received_at") is not None:
            errors.append(f"{where} {status} letter carries "
                          "receipt fields (sent/withdrawn means "
                          "never received)")
        if status == "replied" and lid not in answered:
            errors.append(f"{where} claims replied but no letter "
                          "in the register replies to it")
        if status == "closed":
            _real_text(letter.get("closure_note"),
                       f"{where}.closure_note", errors)
            if letter.get("closed_by") not in (sender, recipient):
                errors.append(f"{where}.closed_by must be one of "
                              "the two parties")
            closed = _ts(letter.get("closed_at"),
                         f"{where}.closed_at", errors)
            if closed is not None and received_at is not None \
                    and closed < received_at:
                errors.append(f"{where}.closed_at before "
                              "received_at")
        elif any(letter.get(f) is not None for f in
                 ("closure_note", "closed_by", "closed_at")):
            errors.append(f"{where} {status} letter carries "
                          "closure fields")
        if status == "withdrawn":
            _real_text(letter.get("withdraw_reason"),
                       f"{where}.withdraw_reason", errors)
            withdrawn = _ts(letter.get("withdrawn_at"),
                            f"{where}.withdrawn_at", errors)
            if withdrawn is not None and sent is not None \
                    and withdrawn <= sent:
                errors.append(f"{where}.withdrawn_at must be "
                              "after sent_at")
        elif letter.get("withdraw_reason") is not None or \
                letter.get("withdrawn_at") is not None:
            errors.append(f"{where} {status} letter carries "
                          "withdraw fields")
        if status in ("sent", "received") and \
                as_of_dt is not None and sent is not None and \
                (as_of_dt - sent).days > STALE_DAYS:
            stale_ids.append(lid)

    for field, derived in (
            ("declared_total", len(letters)),
            ("declared_sent", counts["sent"]),
            ("declared_received", counts["received"]),
            ("declared_replied", counts["replied"]),
            ("declared_closed", counts["closed"]),
            ("declared_withdrawn", counts["withdrawn"])):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool)
                or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a letter breaks the "
                          "count)")
    declared_hash = record.get("letters_hash")
    if declared_hash is not None and \
            declared_hash != letters_hash(letters):
        errors.append("letters_hash does not recompute from the "
                      "letter list (silent edit to the register)")
    verdict = "invalid" if errors else "letters_valid"
    return {"verdict": verdict, "letters": len(letters),
            **counts, "stale_ids": stale_ids, "errors": errors,
            **base,
            "note": "信件登记对版≠已执行≠已翻数；真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义正式信件登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="letters JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="YYYY-MM-DD for future/stale checks")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_letters_record",
                          "note": "no letters record; "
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
    result = check_letters(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "letters_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
