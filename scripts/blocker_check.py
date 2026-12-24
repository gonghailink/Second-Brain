#!/usr/bin/env python3
"""Validate the blocker registry for semantic contrast. Local only.

Distinct from neighbours: current_check validates one quoted
current-state claim (blockers there are bare strings),
history_check the observation history, ledger_check the ledger.
This tool validates the blocker registry itself for
semantic_contrast100: every blocker that holds a stage gate,
who owns unblocking it, whether it is open, resolved or waived,
and what it depends on -- so "blocked" is a named, owned,
dated fact, never a vague excuse, and "unblocked" is never
claimed by quietly dropping a blocker from the list.

Rules: blocker ids are semantic-blocker-<n>, unique, titles
unique and real; category is one of reserved_decision /
credential / collection_approval / data / code / review /
external, and reserved_decision and credential blockers are
owned by user-helmsman personally (a seat cannot unblock a
reserved door by itself, nor assign it away). blocks_stage
names a real stage; severity is critical/high/medium/low.
An open blocker carries no resolved_at/resolution; a resolved
one needs resolved_at strictly after opened_at, a real
resolution and an evidence hash; a waived one needs a real
waiver reason recorded by deeprhys-chair, and a critical
blocker can never be waived. depends_on must name existing
blockers, never itself, never form a cycle, and a resolved
blocker cannot still depend on an open one. Declared open /
resolved / critical-open counts, if given, must match the
derived counts verbatim. With as_of given, timestamps after
it are future-dated and open blockers older than
max_open_days (default 30) are reported stale_open by id --
reported, never silently aged away. An optional current
claim cross-check requires its blocker strings to equal the
open blocker titles exactly. Absent/empty registry is honest
no_blocker_record, which is not evidence of being unblocked.
This tool never opens, resolves or waives a blocker and never
flips the number: flips_true_number is always False, true
number still 0/68. Synthetic never counts. Exit 0 = registry
valid, 1 = invalid/no_blocker_record/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from history_check import STAGES
from ledger_check import ITEM, RECORDER

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
BLOCKER_ID_RE = re.compile(r"^semantic-blocker-[1-9][0-9]*$")
CATEGORIES = ("reserved_decision", "credential",
              "collection_approval", "data", "code", "review",
              "external")
RESERVED_CATEGORIES = {"reserved_decision", "credential"}
SEVERITIES = ("critical", "high", "medium", "low")
STATUSES = ("open", "resolved", "waived")
OWNERS = ("user-helmsman", "deeprhys-chair", "liudi-seat",
          "sentinel", "55b-backup")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_OPEN_DAYS = 30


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


def check_blockers(record, current_record=None, as_of=None,
                   max_open_days=DEFAULT_MAX_OPEN_DAYS):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_blocker_record", "blockers": 0,
                "open": 0, "errors": [], **base,
                "note": "无卡点登记≠已无卡点；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "blockers": 0, "open": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "blockers": 0, "open": 0, "errors": [], **base}
    if not isinstance(max_open_days, (int, float)) \
            or isinstance(max_open_days, bool) \
            or max_open_days <= 0:
        errors.append("max_open_days must be a positive number")
        max_open_days = DEFAULT_MAX_OPEN_DAYS
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("blocker registry must not claim "
                      "flips_true_number")
    blockers = record.get("blockers")
    if blockers is None or blockers == []:
        if errors:
            return {"verdict": "invalid", "blockers": 0,
                    "open": 0, "errors": errors, **base}
        return {"verdict": "no_blocker_record", "blockers": 0,
                "open": 0, "errors": [], **base,
                "note": "卡点登记为空≠已无卡点；真数仍 0/68。"}
    if not isinstance(blockers, list) \
            or not all(isinstance(b, dict) for b in blockers):
        errors.append("blockers must be a list of objects")
        return {"verdict": "invalid", "blockers": 0, "open": 0,
                "errors": errors, **base}
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    by_id = {}
    titles = set()
    for idx, blk in enumerate(blockers):
        where = f"blockers[{idx}]"
        bid = blk.get("blocker_id")
        if not isinstance(bid, str) \
                or not BLOCKER_ID_RE.match(bid):
            errors.append(f"{where}.blocker_id must be "
                          "semantic-blocker-<n>")
            bid = None
        elif bid in by_id:
            errors.append(f"{where}.blocker_id duplicates an "
                          "earlier blocker")
        if bid:
            by_id[bid] = blk
        title = blk.get("title")
        if not _real(title):
            errors.append(f"{where}.title must be a real "
                          "non-placeholder string")
        elif title in titles:
            errors.append(f"{where}.title duplicates an earlier "
                          "blocker (same blocker recounted)")
        else:
            titles.add(title)
        category = blk.get("category")
        if category not in CATEGORIES:
            errors.append(f"{where}.category must be one of "
                          + "/".join(CATEGORIES))
        owner = blk.get("owner_seat")
        if owner not in OWNERS:
            errors.append(f"{where}.owner_seat must be one of "
                          + "/".join(OWNERS))
        elif category in RESERVED_CATEGORIES \
                and owner != "user-helmsman":
            errors.append(f"{where} is a {category} blocker; "
                          "owner_seat must be user-helmsman "
                          "(reserved door, a seat cannot "
                          "unblock or reassign it)")
        if blk.get("blocks_stage") not in STAGES:
            errors.append(f"{where}.blocks_stage must be one "
                          "of " + "/".join(STAGES))
        severity = blk.get("severity")
        if severity not in SEVERITIES:
            errors.append(f"{where}.severity must be one of "
                          + "/".join(SEVERITIES))
        status = blk.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          + "/".join(STATUSES))
        opened = _ts(blk.get("opened_at"),
                     f"{where}.opened_at", errors)
        if opened and as_of_dt and opened > as_of_dt:
            errors.append(f"{where}.opened_at is after as_of "
                          "(future blocker)")
        if status == "open":
            if blk.get("resolved_at") is not None \
                    or blk.get("resolution") is not None:
                errors.append(f"{where} is open but carries "
                              "resolved_at/resolution")
        elif status == "resolved":
            resolved = _ts(blk.get("resolved_at"),
                           f"{where}.resolved_at", errors)
            if opened and resolved and resolved <= opened:
                errors.append(f"{where}.resolved_at must be "
                              "strictly after opened_at")
            if resolved and as_of_dt and resolved > as_of_dt:
                errors.append(f"{where}.resolved_at is after "
                              "as_of (future resolution)")
            if not _real(blk.get("resolution")):
                errors.append(f"{where}.resolution must be a "
                              "real non-placeholder string")
            evidence = blk.get("evidence_hash")
            if not isinstance(evidence, str) \
                    or not HASH_RE.match(evidence):
                errors.append(f"{where}.evidence_hash must be "
                              "64-char lowercase sha256 hex "
                              "(resolution needs evidence)")
        elif status == "waived":
            if severity == "critical":
                errors.append(f"{where} is critical; a critical "
                              "blocker can never be waived")
            if blk.get("waived_by") != RECORDER:
                errors.append(f"{where}.waived_by must be "
                              f"{RECORDER} personally")
            if not _real(blk.get("waiver_reason")):
                errors.append(f"{where}.waiver_reason must be "
                              "a real non-placeholder string")
        deps = blk.get("depends_on", [])
        if not isinstance(deps, list) \
                or not all(isinstance(d, str) for d in deps):
            errors.append(f"{where}.depends_on must be a list "
                          "of blocker ids")
        elif bid and bid in deps:
            errors.append(f"{where} depends on itself")
        if blk.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")
    for idx, blk in enumerate(blockers):
        deps = blk.get("depends_on", [])
        if not isinstance(deps, list):
            continue
        for dep in deps:
            if dep not in by_id:
                errors.append(f"blockers[{idx}].depends_on "
                              f"names unknown blocker {dep}")
            elif blk.get("status") == "resolved" \
                    and by_id[dep].get("status") == "open":
                errors.append(f"blockers[{idx}] is resolved "
                              f"but depends on open {dep} "
                              "(cannot resolve past an open "
                              "dependency)")
    visiting, done = set(), set()

    def visit(bid, trail):
        if bid in done:
            return
        if bid in visiting:
            errors.append("depends_on cycle: "
                          + " -> ".join(trail + [bid]))
            return
        visiting.add(bid)
        deps = by_id.get(bid, {}).get("depends_on", [])
        if isinstance(deps, list):
            for dep in deps:
                if dep in by_id:
                    visit(dep, trail + [bid])
        visiting.discard(bid)
        done.add(bid)

    for bid in by_id:
        visit(bid, [])
    open_blk = [b for b in blockers if b.get("status") == "open"]
    resolved = [b for b in blockers
                if b.get("status") == "resolved"]
    critical_open = [b for b in open_blk
                     if b.get("severity") == "critical"]
    for field, derived in (
            ("declared_open_count", len(open_blk)),
            ("declared_resolved_count", len(resolved)),
            ("declared_critical_open", len(critical_open))):
        if record.get(field) is not None \
                and record.get(field) != derived:
            errors.append(f"{field} differs from the derived "
                          "count (declared counts must match "
                          "the registry verbatim)")
    stale_open = []
    if as_of_dt:
        for blk in open_blk:
            opened = _ts(blk.get("opened_at"), "opened_at", [])
            if opened and (as_of_dt - opened).days \
                    > max_open_days:
                stale_open.append(blk.get("blocker_id"))
    if current_record is not None:
        cur = current_record.get("current", current_record) \
            if isinstance(current_record, dict) else {}
        claimed = cur.get("blockers") if isinstance(cur, dict) \
            else None
        open_titles = sorted(b.get("title") for b in open_blk
                             if _real(b.get("title")))
        if not isinstance(claimed, list) \
                or sorted(claimed) != open_titles:
            errors.append("current claim blockers differ from "
                          "the open blocker titles (quoted "
                          "blockers drift from the registry)")
    verdict = "invalid" if errors else "blockers_valid"
    return {"verdict": verdict, "blockers": len(blockers),
            "open": len(open_blk), "resolved": len(resolved),
            "critical_open": len(critical_open),
            "blocked": bool(open_blk),
            "open_ids": [b.get("blocker_id") for b in open_blk],
            "stale_open": stale_open,
            "max_open_days": max_open_days,
            "errors": errors, **base,
            "note": "卡点登记校验有效≠卡点已解≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义卡点登记册校验（只本地）")
    ap.add_argument("record", nargs="?", help="blockers JSON")
    ap.add_argument("--current",
                    help="current-claim JSON whose blocker "
                         "strings must match open titles")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp for future/stale checks")
    ap.add_argument("--max-open-days", type=float,
                    default=DEFAULT_MAX_OPEN_DAYS,
                    help="open-blocker stale bound in days")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_blocker_record",
                          "note": "no blocker record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        current_record = json.loads(
            Path(args.current).read_text(encoding="utf-8")) \
            if args.current else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_blockers(record,
                            current_record=current_record,
                            as_of=args.as_of,
                            max_open_days=args.max_open_days)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "blockers_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
