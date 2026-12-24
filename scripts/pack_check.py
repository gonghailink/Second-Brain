#!/usr/bin/env python3
"""Validate the semantic contrast evidence pack manifest. Local only.

Distinct from neighbours: case_check validates the frozen
definition of the 100 cases, seal_check the A/B seal package,
transfer_check the custody chain, custody_check the current
holder register, verify_check independent read-back events.
This tool validates the assembled evidence pack itself -- the
single bundle handed to the chair for acceptance: every
required artifact kind present exactly once (registry,
case_pack, candidate_set, seal_package, blind_responses,
scores, judgement, evidence_bundle), optional registers at
most once, each item named, hashed, byte-counted, versioned
and produced by a known seat before assembly. One hash may
not pose as two kinds, one name may not repeat, sealed kinds
never expose contents, the assembler never verifies their
own pack, declared item/byte totals match the derived totals
verbatim, and pack_hash recomputes over the canonical JSON
so swapping an item after assembly breaks the hash. A pack
missing required kinds is honest pack_incomplete naming the
missing kinds, never rounded up to complete. Optional case
cross-check: the case_pack item hash must equal the frozen
case pack's own pack_hash. Absent pack is honest no_pack,
which is not evidence anything was assembled. This tool
never assembles, opens, scores or accepts anything and
never flips the number: flips_true_number is always False,
true number still 0/68, contrast 0/100. Synthetic never
counts. Exit 0 = pack valid, 1 = invalid/incomplete/
no_pack/synthetic, 2 = unreadable.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM
from transfer_check import SEATS

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
PACK_ID = "semantic-evidence-pack-1"
REQUIRED = ("registry", "case_pack", "candidate_set",
            "seal_package", "blind_responses", "scores",
            "judgement", "evidence_bundle")
OPTIONAL = ("mismatch_register", "verify_register",
            "transfer_register", "custody_register")
KINDS = set(REQUIRED) | set(OPTIONAL)
SEALED_KINDS = {"seal_package", "blind_responses"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext", "gold_answer", "mapping",
             "route_mapping"}
TOP_FIELDS = {"pack_id", "item", "assembled_by", "assembled_at",
              "verified_by", "verified_at",
              "declared_total_items", "declared_total_bytes",
              "pack_hash", "price", "synthetic", "items"}
ITEM_FIELDS = {"kind", "name", "sha256", "bytes", "version",
               "produced_by", "produced_at", "contents_exposed"}


def pack_digest(record):
    body = {k: v for k, v in record.items() if k != "pack_hash"}
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials/gold text)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp string")
        return None
    try:
        dt = datetime.datetime.fromisoformat(
            value.strip().replace("Z", "+00:00"))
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


def check_pack(record, case=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_pack", "errors": [], **base,
                "note": "无证据包实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_pack",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成包永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "pack", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("pack_id") != PACK_ID:
        errors.append(f"pack_id must be {PACK_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    assembled_by = record.get("assembled_by")
    verified_by = record.get("verified_by")
    for field, seat in (("assembled_by", assembled_by),
                        ("verified_by", verified_by)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    if assembled_by is not None and assembled_by == verified_by:
        errors.append("assembler must not verify their own pack")
    assembled_at = _ts(record.get("assembled_at"),
                       "assembled_at", errors)
    verified_at = _ts(record.get("verified_at"),
                      "verified_at", errors)
    if assembled_at and verified_at and verified_at < assembled_at:
        errors.append("verified_at must not precede assembled_at")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    if asof_dt and assembled_at and assembled_at > asof_dt:
        errors.append("assembled_at is after as_of (future pack)")

    items = record.get("items")
    if not isinstance(items, list) or not items:
        errors.append("items must be a non-empty list")
        items = []
    kinds, names, hashes = [], set(), {}
    total_bytes = 0
    by_kind = {}
    for i, it in enumerate(items):
        where = f"items[{i}]"
        if not isinstance(it, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(it) - ITEM_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = ITEM_FIELDS - set(it)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        kind = it.get("kind")
        if kind not in KINDS:
            errors.append(f"{where}.kind {kind!r} is not a pack kind")
        else:
            kinds.append(kind)
            by_kind[kind] = it
        name = it.get("name")
        if not isinstance(name, str) or not NAME_RE.match(name) \
                or ".." in name:
            errors.append(f"{where}.name must be a plain file name")
        elif name in names:
            errors.append(f"{where}.name {name} repeats in pack")
        else:
            names.add(name)
        digest = _hash(it.get("sha256"), f"{where}.sha256", errors)
        if digest is not None:
            if digest in hashes:
                errors.append(
                    f"{where}.sha256 already used by "
                    f"{hashes[digest]} (one hash, two kinds)")
            else:
                hashes[digest] = kind
        size = it.get("bytes")
        if not isinstance(size, int) or isinstance(size, bool) \
                or size <= 0:
            errors.append(f"{where}.bytes must be a positive int")
        else:
            total_bytes += size
        version = it.get("version")
        if not isinstance(version, int) \
                or isinstance(version, bool) or version < 1:
            errors.append(f"{where}.version must be an int >= 1")
        if it.get("produced_by") not in SEATS:
            errors.append(f"{where}.produced_by must be a known seat")
        produced_at = _ts(it.get("produced_at"),
                          f"{where}.produced_at", errors)
        if produced_at and assembled_at \
                and produced_at > assembled_at:
            errors.append(f"{where} produced after pack assembly")
        if it.get("contents_exposed") is not False:
            label = "sealed kind" if kind in SEALED_KINDS else "item"
            errors.append(f"{where} {label} contents_exposed "
                          "must be false")
    for kind in sorted(set(kinds)):
        if kinds.count(kind) > 1:
            errors.append(f"kind {kind} appears more than once")
    missing_kinds = [k for k in REQUIRED if k not in kinds]

    if record.get("declared_total_items") != len(items):
        errors.append(
            f"declared_total_items "
            f"{record.get('declared_total_items')!r} != "
            f"derived {len(items)}")
    if record.get("declared_total_bytes") != total_bytes:
        errors.append(
            f"declared_total_bytes "
            f"{record.get('declared_total_bytes')!r} != "
            f"derived {total_bytes}")
    ph = _hash(record.get("pack_hash"), "pack_hash", errors)
    if ph is not None and ph != pack_digest(record):
        errors.append("pack_hash does not recompute "
                      "(pack edited after assembly)")

    if case is not None:
        case_hash = case.get("pack_hash") \
            if isinstance(case, dict) else None
        item = by_kind.get("case_pack")
        if item is None:
            errors.append("case cross-check given but pack has "
                          "no case_pack item")
        elif case_hash != item.get("sha256"):
            errors.append("case_pack item hash != frozen case "
                          "pack_hash (stale or swapped case pack)")

    derived = {"total_items": len(items),
               "total_bytes": total_bytes,
               "kinds": sorted(set(kinds)),
               "missing_kinds": missing_kinds}
    if errors:
        return {"verdict": "invalid_pack", "errors": errors,
                **derived, **base}
    if missing_kinds:
        return {"verdict": "pack_incomplete", "errors": [],
                **derived, **base,
                "note": "证据包缺件不冒充完整；真数仍 0/68。"}
    return {"verdict": "pack_valid", "errors": [],
            **derived, **base,
            "note": "证据包组装有效≠已验收≠已翻数；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="evidence pack JSON")
    ap.add_argument("--case", help="frozen case pack JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        case = _load(args.case) if args.case else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_pack(record, case=case, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "pack_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
