#!/usr/bin/env python3
"""Validate the inter-seat memo register for semantic contrast.

Local only. Distinct from neighbours: notes_check validates
free-form operator notes with no addressee; blocker_check stage
blockers; incidents_check real incidents. This tool validates
formal memos sent from one seat to another during the
semantic_contrast100 run -- instructions, reports, requests and
notices -- so a memo is a named, addressed, dated artefact whose
acknowledgement and action are recorded, never silently dropped,
withdrawn after acknowledgement, or used as a side channel for
sealed answers or credentials.

Rules: memo ids are semantic-memo-<n>, unique and strictly
increasing with sent_at; sender and recipient are known seats
and never the same seat (no memo to self); subject and body are
real text, normalised subjects never repeat. Kind is instruction
/ report / request / notice; priority normal / high / urgent,
and an urgent memo must require acknowledgement. ack_required
is an explicit bool. Status sent carries no ack/action fields;
acknowledged needs ack_by equal to the recipient and ack_at at
or after sent_at; acted additionally needs a real action_ref
and acted_at at or after ack_at (no acting on an unacknowledged
memo); expired needs expires_at after sent_at and no ack;
withdrawn needs a real withdraw_reason and withdrawn_at after
sent_at and is only allowed before acknowledgement (an acked
memo cannot be un-sent). contains_sealed_answer /
contains_credential must be explicitly False on every memo.
Declared total/sent/acknowledged/acted/expired/withdrawn counts
and memos_hash (canonical JSON of the memo list) must match
derived values verbatim. Timestamps carry a timezone and, with
as_of given, are never in the future. Absent/empty register is
honest no_memos_record, not evidence no memo was sent. This
tool never sends a memo and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = register
valid, 1 = invalid/no_memos_record/synthetic,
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

MEMO_ID_RE = re.compile(r"^semantic-memo-([1-9][0-9]*)$")
KINDS = ("instruction", "report", "request", "notice")
PRIORITIES = ("normal", "high", "urgent")
STATUSES = ("sent", "acknowledged", "acted", "expired",
            "withdrawn")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "sealed_answer", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def memos_hash(memos):
    raw = json.dumps(memos, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (memos "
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


def check_memos(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_memos_record", "memos": 0,
             "acknowledged": 0, "errors": [], **base,
             "note": "无备忘登记≠没发过备忘；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "memos": 0,
                "acknowledged": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "memos": 0,
                "acknowledged": 0, "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("memos never flip the true number")
    memos = record.get("memos")
    if memos is None or memos == []:
        if errors:
            return {"verdict": "invalid", "memos": 0,
                    "acknowledged": 0, "errors": errors, **base}
        return dict(empty)
    if not isinstance(memos, list):
        return {"verdict": "invalid", "memos": 0,
                "acknowledged": 0,
                "errors": errors + ["memos must be a list"],
                **base}

    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of if "T" in str(as_of)
                       else f"{as_of}T23:59:59+08:00",
                       "as_of", errors)

    seen_ids, seen_subjects = set(), set()
    prev_num, prev_sent = 0, None
    counts = {s: 0 for s in STATUSES}
    for i, memo in enumerate(memos):
        where = f"memos[{i}]"
        if not isinstance(memo, dict):
            errors.append(f"{where} must be an object")
            continue
        mid = memo.get("memo_id")
        m = MEMO_ID_RE.match(mid) if isinstance(mid, str) else None
        if not m:
            errors.append(f"{where}.memo_id must be "
                          "semantic-memo-<n>")
            continue
        num = int(m.group(1))
        if mid in seen_ids:
            errors.append(f"{where}.memo_id duplicates {mid}")
        seen_ids.add(mid)
        if num <= prev_num:
            errors.append(f"{where}.memo_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        sender = memo.get("from_seat")
        recipient = memo.get("to_seat")
        if sender not in OWNERS:
            errors.append(f"{where}.from_seat must be a known seat")
        if recipient not in OWNERS:
            errors.append(f"{where}.to_seat must be a known seat")
        if sender is not None and sender == recipient:
            errors.append(f"{where} memo to self is not a memo")
        subject = _real_text(memo.get("subject"),
                             f"{where}.subject", errors)
        if subject is not None:
            norm = " ".join(subject.lower().split())
            if norm in seen_subjects:
                errors.append(f"{where}.subject repeats an "
                              "earlier memo")
            seen_subjects.add(norm)
        _real_text(memo.get("body"), f"{where}.body", errors)
        kind = memo.get("kind")
        if kind not in KINDS:
            errors.append(f"{where}.kind must be one of {KINDS}")
        priority = memo.get("priority", "normal")
        if priority not in PRIORITIES:
            errors.append(f"{where}.priority must be one of "
                          f"{PRIORITIES}")
        ack_required = memo.get("ack_required")
        if not isinstance(ack_required, bool):
            errors.append(f"{where}.ack_required must be an "
                          "explicit bool")
        if priority == "urgent" and ack_required is not True:
            errors.append(f"{where} urgent memo must require "
                          "acknowledgement")
        for flag in ("contains_sealed_answer",
                     "contains_credential"):
            if memo.get(flag) is not False:
                errors.append(f"{where}.{flag} must be "
                              "explicitly false (memos are "
                              "never a side channel)")
        sent = _ts(memo.get("sent_at"), f"{where}.sent_at",
                   errors)
        if sent is not None:
            if prev_sent is not None and sent <= prev_sent:
                errors.append(f"{where}.sent_at not strictly "
                              "increasing with memo order")
            prev_sent = sent
            if as_of_dt is not None and sent > as_of_dt:
                errors.append(f"{where}.sent_at is in the "
                              "future vs as_of")
        status = memo.get("status", "sent")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        counts[status] += 1
        ack_at = None
        if status in ("acknowledged", "acted"):
            if memo.get("ack_by") != recipient:
                errors.append(f"{where}.ack_by must be the "
                              "recipient seat")
            ack_at = _ts(memo.get("ack_at"), f"{where}.ack_at",
                         errors)
            if ack_at is not None and sent is not None \
                    and ack_at < sent:
                errors.append(f"{where}.ack_at before sent_at")
        elif memo.get("ack_by") is not None or \
                memo.get("ack_at") is not None:
            errors.append(f"{where} {status} memo carries ack "
                          "fields (withdrawn/expired/sent "
                          "means never acknowledged)")
        if status == "acted":
            _real_text(memo.get("action_ref"),
                       f"{where}.action_ref", errors)
            acted = _ts(memo.get("acted_at"),
                        f"{where}.acted_at", errors)
            if acted is not None and ack_at is not None \
                    and acted < ack_at:
                errors.append(f"{where}.acted_at before ack_at "
                              "(no acting before ack)")
        elif memo.get("action_ref") is not None or \
                memo.get("acted_at") is not None:
            errors.append(f"{where} {status} memo carries "
                          "action fields")
        if status == "expired":
            expires = _ts(memo.get("expires_at"),
                          f"{where}.expires_at", errors)
            if expires is not None and sent is not None \
                    and expires <= sent:
                errors.append(f"{where}.expires_at must be "
                              "after sent_at")
        if status == "withdrawn":
            _real_text(memo.get("withdraw_reason"),
                       f"{where}.withdraw_reason", errors)
            withdrawn = _ts(memo.get("withdrawn_at"),
                            f"{where}.withdrawn_at", errors)
            if withdrawn is not None and sent is not None \
                    and withdrawn <= sent:
                errors.append(f"{where}.withdrawn_at must be "
                              "after sent_at")

    for field, derived in (
            ("declared_total", len(memos)),
            ("declared_sent", counts["sent"]),
            ("declared_acknowledged", counts["acknowledged"]),
            ("declared_acted", counts["acted"]),
            ("declared_expired", counts["expired"]),
            ("declared_withdrawn", counts["withdrawn"])):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool)
                or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a memo breaks the "
                          "count)")
    declared_hash = record.get("memos_hash")
    if declared_hash is not None and \
            declared_hash != memos_hash(memos):
        errors.append("memos_hash does not recompute from the "
                      "memo list (silent edit to the register)")
    verdict = "invalid" if errors else "memos_valid"
    return {"verdict": verdict, "memos": len(memos),
            **counts, "errors": errors, **base,
            "note": "备忘登记对版≠已执行≠已翻数；真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义席间备忘登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="memos JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="YYYY-MM-DD for future checks")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_memos_record",
                          "note": "no memos record; "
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
    result = check_memos(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "memos_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
