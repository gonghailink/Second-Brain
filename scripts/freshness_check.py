#!/usr/bin/env python3
"""Validate the source-freshness register for semantic contrast.

Local only. Distinct from neighbours: source/citation checks
validate identity and quoting, dedup the one-content-one-item
guard, quota the capped resources; this tool validates how old
each collected source was when collected -- stale material must
not pass as current evidence, and an undated source is an honest
gap, never guessed fresh.

Rules: freshness ids are semantic-freshness-<n>, unique and
strictly increasing; case_ref is real text and unique;
collected_at is non-decreasing in register order. Timestamps
are YYYY-MM-DD (UTC midnight) or ISO datetimes carrying a
timezone (naive datetimes rejected). Status dated: published_at
required, updated_at optional and not before published_at,
collected_at not before the effective date (updated_at if
present else published_at) -- a source collected before it
existed is rejected. Age in whole days is derived, never
trusted: a declared age_days must recompute exactly. Freshness
category is derived from age: fresh <= 30 days, aging 31-180,
stale > 180; a declared freshness must match the derivation,
and stale entries are named in stale_ids. Status undated_gap:
published_at and updated_at must be null, gap_reason is real
text, freshness if declared must be unknown; undated entries
are named in undated_ids and never counted fresh. Declared
total / dated / undated / stale counts and freshness_hash
(canonical JSON of the entry list) must match derived values.
Absent/empty register is honest no_freshness_record, not proof
sources are fresh. flips_true_number always False, true number
still 0/68, contrast 0/100, price null. Synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/stale/undated,
2 unreadable.
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM

FRESHNESS_ID_RE = re.compile(r"^semantic-freshness-([1-9][0-9]*)$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
STATUSES = ("dated", "undated_gap")
FRESH_DAYS = 30
AGING_DAYS = 180
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def freshness_hash(entries):
    raw = json.dumps(entries, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def category(age_days):
    if age_days <= FRESH_DAYS:
        return "fresh"
    if age_days <= AGING_DAYS:
        return "aging"
    return "stale"


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden field")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _real_text(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be real text")
        return None
    if value.strip().lower() in PLACEHOLDERS:
        errors.append(f"{field} is a placeholder, not real text")
        return None
    return value


def _timestamp(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO date or datetime")
        return None
    text = value.strip()
    try:
        if DATE_RE.match(text):
            return datetime.strptime(text, "%Y-%m-%d").replace(
                tzinfo=timezone.utc)
        parsed = datetime.fromisoformat(
            text.replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not a valid ISO timestamp")
        return None
    if parsed.tzinfo is None:
        errors.append(f"{field} datetime must carry a timezone")
        return None
    return parsed.astimezone(timezone.utc)


def check_freshness(record):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_freshness_record", "entries": 0,
             "dated": 0, "undated": 0, "stale": 0,
             "stale_ids": [], "undated_ids": [], "errors": [],
             **base,
             "note": "无新鲜度登记≠来源新鲜；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "entries": 0, "dated": 0,
                "undated": 0, "stale": 0, "stale_ids": [],
                "undated_ids": [],
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "entries": 0,
                "dated": 0, "undated": 0, "stale": 0,
                "stale_ids": [], "undated_ids": [], "errors": [],
                **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("freshness never flips the true number")
    entries = record.get("entries")
    if entries is None or entries == []:
        if errors:
            return {"verdict": "invalid", "entries": 0,
                    "dated": 0, "undated": 0, "stale": 0,
                    "stale_ids": [], "undated_ids": [],
                    "errors": errors, **base}
        return dict(empty)
    if not isinstance(entries, list):
        return {"verdict": "invalid", "entries": 0, "dated": 0,
                "undated": 0, "stale": 0, "stale_ids": [],
                "undated_ids": [],
                "errors": errors + ["entries must be a list"],
                **base}

    seen_ids = set()
    seen_refs = set()
    prev_num = 0
    prev_collected = None
    dated = undated = stale = 0
    stale_ids = []
    undated_ids = []
    for i, entry in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(entry, dict):
            errors.append(f"{where} must be an object")
            continue
        fid = entry.get("freshness_id")
        m = FRESHNESS_ID_RE.match(fid) \
            if isinstance(fid, str) else None
        if not m:
            errors.append(f"{where}.freshness_id must be "
                          "semantic-freshness-<n>")
            continue
        num = int(m.group(1))
        if fid in seen_ids:
            errors.append(f"{where}.freshness_id duplicates {fid}")
        seen_ids.add(fid)
        if num <= prev_num:
            errors.append(f"{where}.freshness_id not strictly "
                          "increasing")
        prev_num = max(prev_num, num)
        ref = _real_text(entry.get("case_ref"),
                         f"{where}.case_ref", errors)
        if ref is not None:
            if ref in seen_refs:
                errors.append(f"{where}.case_ref duplicates {ref}")
            seen_refs.add(ref)
        if entry.get("contains_credential") is not False:
            errors.append(f"{where}.contains_credential must be "
                          "explicitly false")
        collected = _timestamp(entry.get("collected_at"),
                               f"{where}.collected_at", errors)
        if collected is not None:
            if prev_collected is not None \
                    and collected < prev_collected:
                errors.append(f"{where}.collected_at goes "
                              "backwards in register order")
            prev_collected = collected
        status = entry.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        declared_freshness = entry.get("freshness")
        if status == "undated_gap":
            undated += 1
            undated_ids.append(fid)
            if entry.get("published_at") is not None \
                    or entry.get("updated_at") is not None:
                errors.append(f"{where} undated_gap must carry "
                              "null published_at/updated_at: a "
                              "dated source is not a gap")
            _real_text(entry.get("gap_reason"),
                       f"{where}.gap_reason", errors)
            if declared_freshness not in (None, "unknown"):
                errors.append(f"{where} undated freshness must "
                              "be unknown, never guessed fresh")
            if entry.get("age_days") is not None:
                errors.append(f"{where} undated entry must not "
                              "declare age_days")
            continue
        dated += 1
        published = _timestamp(entry.get("published_at"),
                               f"{where}.published_at", errors)
        updated = None
        if entry.get("updated_at") is not None:
            updated = _timestamp(entry.get("updated_at"),
                                 f"{where}.updated_at", errors)
        if published is not None and updated is not None \
                and updated < published:
            errors.append(f"{where}.updated_at is before "
                          "published_at")
        effective = updated if updated is not None else published
        if effective is None or collected is None:
            continue
        if collected < effective:
            errors.append(f"{where} collected before the source "
                          "existed (collected_at < effective "
                          "date)")
            continue
        age_days = (collected - effective).days
        declared_age = entry.get("age_days")
        if declared_age is not None and (
                isinstance(declared_age, bool)
                or declared_age != age_days):
            errors.append(f"{where}.age_days {declared_age!r} "
                          f"does not recompute (derived "
                          f"{age_days})")
        derived = category(age_days)
        if declared_freshness is not None \
                and declared_freshness != derived:
            errors.append(f"{where}.freshness "
                          f"{declared_freshness!r} does not match "
                          f"derived {derived!r} at {age_days} days")
        if derived == "stale":
            stale += 1
            stale_ids.append(fid)

    for field, derived in (("declared_total", len(entries)),
                           ("declared_dated", dated),
                           ("declared_undated", undated),
                           ("declared_stale", stale)):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool) or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a stale or undated "
                          "source breaks the count)")
    declared_hash = record.get("freshness_hash")
    if declared_hash is not None and \
            declared_hash != freshness_hash(entries):
        errors.append("freshness_hash does not recompute from "
                      "the entry list (silent edit)")
    if errors:
        verdict = "invalid"
    elif stale or undated:
        verdict = "freshness_attention"
    else:
        verdict = "freshness_valid"
    return {"verdict": verdict, "entries": len(entries),
            "dated": dated, "undated": undated, "stale": stale,
            "stale_ids": stale_ids, "undated_ids": undated_ids,
            "errors": errors, **base,
            "note": "新鲜度登记对版≠已采集≠已翻数；"
                    "真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义来源新鲜度登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="freshness JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_freshness_record",
                          "note": "no freshness record; "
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
    result = check_freshness(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "freshness_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
