#!/usr/bin/env python3
"""Validate the operator-notes register for semantic contrast. Local only.

Distinct from neighbours: changelog_check validates version
changes, incidents_check real incidents, blocker_check stage
blockers, claim/citation/evidence checks formal claims. This
tool validates the free-form operator notes attached to the
semantic_contrast100 run -- observations, decisions, questions,
risks and handovers written while working -- so a note is a
named, authored, dated fact that can be superseded or retracted
with a trace, never quietly edited, deleted, or used as a side
channel for sealed answers or credentials.

Rules: note ids are semantic-note-<n>, unique and strictly
increasing with created_at; body is real text (no placeholders),
normalised bodies never repeat. Category is one of observation /
decision / question / risk / handover; a decision note is
authored only by deeprhys-chair or user-helmsman (a seat cannot
record its own ruling as decided). Author is a known seat,
target_stage (if given) is a real stage, visibility is internal
or public. contains_sealed_answer / contains_credential must be
explicitly False on every note, and a public note additionally
may not be category risk/question (unresolved internal matter
does not go public as settled fact). Status active carries no
supersede/retract fields; superseded needs superseded_by naming
a later existing note (never itself, chains end at an active or
retracted note, no cycles); retracted needs a real retract_reason
and retracted_at after created_at, and the note stays visible.
Declared total/active/superseded/retracted counts and notes_hash
(canonical JSON of the note list) must match derived values
verbatim, so hiding or editing a note breaks the register.
Timestamps carry a timezone and, with as_of given, are never in
the future. Absent/empty register is honest no_notes_record,
which is not evidence that nothing was observed. This tool
never writes a note and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = register
valid, 1 = invalid/no_notes_record/synthetic,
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
from history_check import STAGES
from ledger_check import ITEM

NOTE_ID_RE = re.compile(r"^semantic-note-([1-9][0-9]*)$")
CATEGORIES = ("observation", "decision", "question", "risk",
              "handover")
DECISION_AUTHORS = {"deeprhys-chair", "user-helmsman"}
VISIBILITIES = ("internal", "public")
PUBLIC_FORBIDDEN_CATEGORIES = {"risk", "question"}
STATUSES = ("active", "superseded", "retracted")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "sealed_answer", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def notes_hash(notes):
    raw = json.dumps(notes, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (notes "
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


def check_notes(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_notes_record", "notes": 0,
             "active": 0, "errors": [], **base,
             "note": "无备注登记≠没观察到事；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "notes": 0, "active": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "notes": 0,
                "active": 0, "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("notes never flip the true number")
    notes = record.get("notes")
    if notes is None or notes == []:
        if errors:
            return {"verdict": "invalid", "notes": 0,
                    "active": 0, "errors": errors, **base}
        return dict(empty)
    if not isinstance(notes, list):
        return {"verdict": "invalid", "notes": 0, "active": 0,
                "errors": errors + ["notes must be a list"],
                **base}

    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of if "T" in str(as_of)
                       else f"{as_of}T23:59:59+08:00",
                       "as_of", errors)

    seen_ids, seen_bodies, by_id = set(), set(), {}
    prev_num, prev_created = 0, None
    counts = {"active": 0, "superseded": 0, "retracted": 0}
    for i, note in enumerate(notes):
        where = f"notes[{i}]"
        if not isinstance(note, dict):
            errors.append(f"{where} must be an object")
            continue
        nid = note.get("note_id")
        m = NOTE_ID_RE.match(nid) if isinstance(nid, str) else None
        if not m:
            errors.append(f"{where}.note_id must be "
                          "semantic-note-<n>")
            continue
        num = int(m.group(1))
        if nid in seen_ids:
            errors.append(f"{where}.note_id duplicates {nid}")
        seen_ids.add(nid)
        by_id[nid] = note
        if num <= prev_num:
            errors.append(f"{where}.note_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        body = _real_text(note.get("body"), f"{where}.body",
                          errors)
        if body is not None:
            norm = " ".join(body.lower().split())
            if norm in seen_bodies:
                errors.append(f"{where}.body repeats an earlier "
                              "note (no padding the register)")
            seen_bodies.add(norm)
        category = note.get("category")
        if category not in CATEGORIES:
            errors.append(f"{where}.category must be one of "
                          f"{CATEGORIES}")
        author = note.get("author")
        if author not in OWNERS:
            errors.append(f"{where}.author must be a known seat")
        if category == "decision" and author not in DECISION_AUTHORS:
            errors.append(f"{where} decision note authored by "
                          f"{author!r}: only chair/helmsman "
                          "record a ruling as decided")
        stage = note.get("target_stage")
        if stage is not None and stage not in STAGES:
            errors.append(f"{where}.target_stage is not a real "
                          "stage")
        visibility = note.get("visibility", "internal")
        if visibility not in VISIBILITIES:
            errors.append(f"{where}.visibility must be internal "
                          "or public")
        if visibility == "public" and \
                category in PUBLIC_FORBIDDEN_CATEGORIES:
            errors.append(f"{where} public note may not be "
                          f"{category} (unresolved internal "
                          "matter is not public fact)")
        for flag in ("contains_sealed_answer",
                     "contains_credential"):
            if note.get(flag) is not False:
                errors.append(f"{where}.{flag} must be "
                              "explicitly false (notes are "
                              "never a side channel)")
        created = _ts(note.get("created_at"),
                      f"{where}.created_at", errors)
        if created is not None:
            if prev_created is not None and created <= prev_created:
                errors.append(f"{where}.created_at not strictly "
                              "increasing with note order")
            prev_created = created
            if as_of_dt is not None and created > as_of_dt:
                errors.append(f"{where}.created_at is in the "
                              "future vs as_of")
        status = note.get("status", "active")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        counts[status] += 1
        if status == "active":
            for f in ("superseded_by", "retract_reason",
                      "retracted_at"):
                if note.get(f) is not None:
                    errors.append(f"{where} active note carries "
                                  f"{f}")
        elif status == "superseded":
            target = note.get("superseded_by")
            if target == nid:
                errors.append(f"{where} supersedes itself")
            elif not isinstance(target, str) or \
                    not NOTE_ID_RE.match(target):
                errors.append(f"{where}.superseded_by must name "
                              "a semantic-note-<n>")
            elif int(NOTE_ID_RE.match(target).group(1)) <= num:
                errors.append(f"{where}.superseded_by must be a "
                              "later note")
            if note.get("retract_reason") is not None:
                errors.append(f"{where} superseded note carries "
                              "retract_reason")
        else:  # retracted
            _real_text(note.get("retract_reason"),
                       f"{where}.retract_reason", errors)
            retracted = _ts(note.get("retracted_at"),
                            f"{where}.retracted_at", errors)
            if retracted is not None and created is not None \
                    and retracted <= created:
                errors.append(f"{where}.retracted_at must be "
                              "after created_at")
            if note.get("superseded_by") is not None:
                errors.append(f"{where} retracted note carries "
                              "superseded_by")

    # Supersede targets exist and chains terminate without cycles.
    for nid, note in by_id.items():
        if note.get("status") != "superseded":
            continue
        target = note.get("superseded_by")
        if isinstance(target, str) and target not in by_id:
            errors.append(f"{nid} superseded_by {target} not in "
                          "register (dangling supersede)")
            continue
        chain, cur = {nid}, target
        while isinstance(cur, str) and cur in by_id and \
                by_id[cur].get("status") == "superseded":
            if cur in chain:
                errors.append(f"supersede cycle at {cur}")
                break
            chain.add(cur)
            cur = by_id[cur].get("superseded_by")

    for field, derived in (
            ("declared_total", len(notes)),
            ("declared_active", counts["active"]),
            ("declared_superseded", counts["superseded"]),
            ("declared_retracted", counts["retracted"])):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool)
                or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a note breaks the "
                          "count)")
    declared_hash = record.get("notes_hash")
    if declared_hash is not None and \
            declared_hash != notes_hash(notes):
        errors.append("notes_hash does not recompute from the "
                      "note list (silent edit to the register)")
    verdict = "invalid" if errors else "notes_valid"
    return {"verdict": verdict, "notes": len(notes),
            "active": counts["active"],
            "superseded": counts["superseded"],
            "retracted": counts["retracted"],
            "errors": errors, **base,
            "note": "备注登记对版≠已验收≠已翻数；真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义备注登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="notes JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="YYYY-MM-DD for future checks")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_notes_record",
                          "note": "no notes record; "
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
    result = check_notes(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "notes_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
