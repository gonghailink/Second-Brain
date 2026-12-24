#!/usr/bin/env python3
"""Validate the dedup register for semantic contrast.

Local only. Distinct from neighbours: source/citation/evidence
checks validate their own artefacts, registry_check the source
registry; this tool validates the deduplication register itself --
the guard that one piece of content cannot pad the contrast set
twice under two URLs, two titles, or a tracking-parameter twin.
A mirror, a repost, or the same article with utm parameters is
one item, not two independent sources.

Rules: dedup ids are semantic-dedup-<n>, unique and strictly
increasing. Every entry carries item_ref (real text),
canonical_url (https, lowercase host, no fragment, no tracking
parameters utm_*/fbclid/gclid/msclkid -- those must be stripped
before registration, not registered as a distinct item),
content_hash (64 hex) and title (real text). Status kept:
duplicate_of must be null, and no earlier kept entry may share
its canonical_url, content_hash, or normalised title (lowercase,
punctuation/whitespace stripped) -- a collision means it is a
duplicate mislabelled as kept. Status duplicate: duplicate_of
names an earlier kept entry and basis is same_canonical_url /
same_content_hash / same_normalised_title, and that field must
actually match the target (a claimed duplicate that matches
nothing is rejected). Status near_duplicate_review: similarity
in [0.85, 1) against an earlier kept candidate named in
duplicate_of; it is pending review, never counted as kept.
Similarity, when present, is a number in [0, 1] (bool rejected);
a kept entry with similarity >= 0.85 must go to review instead
of passing as independent. Declared total / kept / duplicates /
pending_review counts and dedup_hash (canonical JSON of the
entry list) must match derived values. Absent/empty register is
honest no_dedup_record, not proof dedup was done.
flips_true_number always False, true number still 0/68,
contrast 0/100, price null. Synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/pending, 2 unreadable.
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM

DEDUP_ID_RE = re.compile(r"^semantic-dedup-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("kept", "duplicate", "near_duplicate_review")
BASES = ("same_canonical_url", "same_content_hash",
         "same_normalised_title")
TRACKING = ("fbclid", "gclid", "msclkid", "mc_cid", "mc_eid")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
NEAR_THRESHOLD = 0.85


def dedup_hash(entries):
    raw = json.dumps(entries, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def normalise_title(title):
    return re.sub(r"[^0-9a-z\u4e00-\u9fff]+", "",
                  title.lower())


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


def _canonical_url(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be a canonical https URL")
        return None
    parts = urlsplit(value)
    if parts.scheme != "https" or not parts.hostname:
        errors.append(f"{field} must be https with a host")
        return None
    if parts.hostname != parts.hostname.lower():
        errors.append(f"{field} host must be lowercase")
    if parts.fragment:
        errors.append(f"{field} must not carry a fragment")
    for key, _val in parse_qsl(parts.query):
        if key.startswith("utm_") or key in TRACKING:
            errors.append(
                f"{field} carries tracking parameter {key}: "
                "strip it, a tracking twin is not a new item")
    return value


def check_dedup(record):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_dedup_record", "entries": 0,
             "kept": 0, "duplicates": 0, "pending_review": 0,
             "errors": [], **base,
             "note": "无去重登记≠已去重；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "entries": 0, "kept": 0,
                "duplicates": 0, "pending_review": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "entries": 0,
                "kept": 0, "duplicates": 0, "pending_review": 0,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("dedup never flips the true number")
    entries = record.get("entries")
    if entries is None or entries == []:
        if errors:
            return {"verdict": "invalid", "entries": 0,
                    "kept": 0, "duplicates": 0,
                    "pending_review": 0, "errors": errors, **base}
        return dict(empty)
    if not isinstance(entries, list):
        return {"verdict": "invalid", "entries": 0, "kept": 0,
                "duplicates": 0, "pending_review": 0,
                "errors": errors + ["entries must be a list"],
                **base}

    seen_ids = set()
    prev_num = 0
    kept_by_id = {}
    kept_urls = {}
    kept_hashes = {}
    kept_titles = {}
    kept = duplicates = pending = 0
    for i, entry in enumerate(entries):
        where = f"entries[{i}]"
        if not isinstance(entry, dict):
            errors.append(f"{where} must be an object")
            continue
        did = entry.get("dedup_id")
        m = DEDUP_ID_RE.match(did) if isinstance(did, str) else None
        if not m:
            errors.append(f"{where}.dedup_id must be "
                          "semantic-dedup-<n>")
            continue
        num = int(m.group(1))
        if did in seen_ids:
            errors.append(f"{where}.dedup_id duplicates {did}")
        seen_ids.add(did)
        if num <= prev_num:
            errors.append(f"{where}.dedup_id not strictly "
                          "increasing")
        prev_num = max(prev_num, num)
        _real_text(entry.get("item_ref"), f"{where}.item_ref",
                   errors)
        url = _canonical_url(entry.get("canonical_url"),
                             f"{where}.canonical_url", errors)
        chash = entry.get("content_hash")
        if not isinstance(chash, str) or not HASH_RE.match(chash):
            errors.append(f"{where}.content_hash must be "
                          "64 lowercase hex")
            chash = None
        title = _real_text(entry.get("title"),
                           f"{where}.title", errors)
        ntitle = normalise_title(title) if title else None
        if title and not ntitle:
            errors.append(f"{where}.title normalises to empty")
        sim = entry.get("similarity")
        if sim is not None and (isinstance(sim, bool)
                                or not isinstance(sim, (int, float))
                                or not 0 <= sim <= 1):
            errors.append(f"{where}.similarity must be a number "
                          "in [0, 1]")
            sim = None
        status = entry.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        dup_of = entry.get("duplicate_of")
        if status == "kept":
            kept += 1
            if dup_of is not None:
                errors.append(f"{where} kept entry must have "
                              "duplicate_of null")
            if sim is not None and sim >= NEAR_THRESHOLD:
                errors.append(
                    f"{where} similarity {sim} >= "
                    f"{NEAR_THRESHOLD}: near-duplicate must go "
                    "to review, not pass as independent")
            for label, value, table in (
                    ("canonical_url", url, kept_urls),
                    ("content_hash", chash, kept_hashes),
                    ("normalised_title", ntitle, kept_titles)):
                if value is not None and value in table:
                    errors.append(
                        f"{where} kept but {label} already kept "
                        f"as {table[value]}: duplicate "
                        "mislabelled as kept")
            kept_by_id[did] = entry
            if url is not None:
                kept_urls.setdefault(url, did)
            if chash is not None:
                kept_hashes.setdefault(chash, did)
            if ntitle:
                kept_titles.setdefault(ntitle, did)
        elif status == "duplicate":
            duplicates += 1
            target = kept_by_id.get(dup_of)
            if target is None:
                errors.append(f"{where}.duplicate_of must name "
                              "an earlier kept entry")
                continue
            basis = entry.get("basis")
            if basis not in BASES:
                errors.append(f"{where}.basis must be one of "
                              f"{BASES}")
                continue
            matched = {
                "same_canonical_url":
                    url is not None
                    and url == target.get("canonical_url"),
                "same_content_hash":
                    chash is not None
                    and chash == target.get("content_hash"),
                "same_normalised_title":
                    bool(ntitle) and ntitle == normalise_title(
                        target.get("title") or ""),
            }[basis]
            if not matched:
                errors.append(
                    f"{where} claims {basis} against {dup_of} "
                    "but the field does not match the target")
        else:
            pending += 1
            if dup_of not in kept_by_id:
                errors.append(f"{where}.duplicate_of must name "
                              "an earlier kept candidate")
            if sim is None or not NEAR_THRESHOLD <= sim < 1:
                errors.append(
                    f"{where} near_duplicate_review needs "
                    f"similarity in [{NEAR_THRESHOLD}, 1)")

    for field, derived in (("declared_total", len(entries)),
                           ("declared_kept", kept),
                           ("declared_duplicates", duplicates),
                           ("declared_pending_review", pending)):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool) or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a duplicate breaks "
                          "the count)")
    declared_hash = record.get("dedup_hash")
    if declared_hash is not None and \
            declared_hash != dedup_hash(entries):
        errors.append("dedup_hash does not recompute from the "
                      "entry list (silent edit)")
    if errors:
        verdict = "invalid"
    elif pending:
        verdict = "dedup_pending_review"
    else:
        verdict = "dedup_valid"
    return {"verdict": verdict, "entries": len(entries),
            "kept": kept, "duplicates": duplicates,
            "pending_review": pending, "errors": errors, **base,
            "note": "去重登记对版≠已采集≠已翻数；真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义去重登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="dedup JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_dedup_record",
                          "note": "no dedup record; "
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
    result = check_dedup(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "dedup_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
