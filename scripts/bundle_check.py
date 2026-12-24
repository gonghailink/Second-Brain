#!/usr/bin/env python3
"""Validate the semantic contrast evidence bundle. Local only.

Distinct from neighbours: pack_check validates which artifact
kinds the assembled evidence pack contains; this tool validates
the physical archive bundle itself -- the single file handed
over: member paths are relative, sorted, unique and never
traverse or symlink out, exactly one MANIFEST.json member,
every member hashed and byte-counted, sealed members are
encrypted and never expose contents, the Merkle root over
(path, sha256, bytes) recomputes so swapping a member after
bundling breaks the root, declared member/byte/compressed
totals match derived totals verbatim, the creator never
verifies their own bundle, the recipient is the chair, and
the bundle carries a bounded expiry -- an expired bundle is
honest bundle_expired, never rounded up to usable. Optional
pack cross-check: the pack's evidence_bundle item hash must
equal this bundle_hash. Absent bundle is honest no_bundle,
which is not evidence anything was bundled. This tool never
creates, opens, extracts or accepts anything and never flips
the number: flips_true_number is always False, true number
still 0/68, contrast 0/100. Synthetic never counts. Exit
0 = bundle valid, 1 = invalid/expired/no_bundle/synthetic,
2 = unreadable.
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
BUNDLE_ID = "semantic-evidence-bundle-1"
FORMATS = {"zip", "tar.gz", "tar.zst"}
MEMBER_KINDS = {"evidence", "register", "sealed", "manifest"}
MAX_LIFETIME_DAYS = 90
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext", "gold_answer", "mapping",
             "route_mapping", "private_key"}
TOP_FIELDS = {"bundle_id", "item", "format", "created_by",
              "created_at", "verified_by", "verified_at",
              "recipient", "expires_at",
              "declared_total_members", "declared_total_bytes",
              "declared_total_compressed_bytes",
              "merkle_root", "bundle_hash", "price",
              "synthetic", "members"}
MEMBER_FIELDS = {"path", "kind", "sha256", "bytes",
                 "compressed_bytes", "encrypted",
                 "contents_exposed", "symlink"}


def bundle_digest(record):
    body = {k: v for k, v in record.items() if k != "bundle_hash"}
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def merkle_root(members):
    leaves = []
    for m in members:
        raw = f"{m['path']}\0{m['sha256']}\0{m['bytes']}".encode()
        leaves.append(hashlib.sha256(raw).digest())
    if not leaves:
        return hashlib.sha256(b"").hexdigest()
    while len(leaves) > 1:
        if len(leaves) % 2:
            leaves.append(leaves[-1])
        leaves = [hashlib.sha256(leaves[i] + leaves[i + 1]).digest()
                  for i in range(0, len(leaves), 2)]
    return leaves[0].hex()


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


def _pos_int(value):
    return isinstance(value, int) and not isinstance(value, bool) \
        and value > 0


def check_bundle(record, pack=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_bundle", "errors": [], **base,
                "note": "无证据归档包实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_bundle",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成包永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "bundle", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("bundle_id") != BUNDLE_ID:
        errors.append(f"bundle_id must be {BUNDLE_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("format") not in FORMATS:
        errors.append(f"format must be one of {sorted(FORMATS)}")
    if record.get("price") is not None:
        errors.append("price must be null")
    created_by = record.get("created_by")
    verified_by = record.get("verified_by")
    for field, seat in (("created_by", created_by),
                        ("verified_by", verified_by)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    if created_by is not None and created_by == verified_by:
        errors.append("creator must not verify their own bundle")
    if record.get("recipient") != "deeprhys-chair":
        errors.append("recipient must be deeprhys-chair")
    created_at = _ts(record.get("created_at"), "created_at", errors)
    verified_at = _ts(record.get("verified_at"), "verified_at", errors)
    expires_at = _ts(record.get("expires_at"), "expires_at", errors)
    if created_at and verified_at and verified_at < created_at:
        errors.append("verified_at must not precede created_at")
    if created_at and expires_at:
        if expires_at <= created_at:
            errors.append("expires_at must be after created_at")
        elif expires_at - created_at > datetime.timedelta(
                days=MAX_LIFETIME_DAYS):
            errors.append(f"bundle lifetime exceeds "
                          f"{MAX_LIFETIME_DAYS} days")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    if asof_dt and created_at and created_at > asof_dt:
        errors.append("created_at is after as_of (future bundle)")

    members = record.get("members")
    if not isinstance(members, list) or not members:
        errors.append("members must be a non-empty list")
        members = []
    paths, hashes = [], {}
    total_bytes = total_compressed = 0
    manifest_count = 0
    merkle_members = []
    for i, m in enumerate(members):
        where = f"members[{i}]"
        if not isinstance(m, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(m) - MEMBER_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = MEMBER_FIELDS - set(m)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        path = m.get("path")
        if not isinstance(path, str) or not path \
                or path.startswith("/") or "\\" in path \
                or ".." in path.split("/"):
            errors.append(f"{where}.path must be a relative path "
                          "without traversal")
            path = None
        else:
            if path in paths:
                errors.append(f"{where}.path {path} repeats in bundle")
            paths.append(path)
        kind = m.get("kind")
        if kind not in MEMBER_KINDS:
            errors.append(f"{where}.kind {kind!r} is not a member kind")
        if kind == "manifest":
            manifest_count += 1
            if path != "MANIFEST.json":
                errors.append("manifest member path must be "
                              "MANIFEST.json")
        digest = _hash(m.get("sha256"), f"{where}.sha256", errors)
        if digest is not None:
            if digest in hashes:
                errors.append(f"{where}.sha256 already used by "
                              f"{hashes[digest]} (one hash, two members)")
            else:
                hashes[digest] = path
        size = m.get("bytes")
        if not _pos_int(size):
            errors.append(f"{where}.bytes must be a positive int")
            size = None
        else:
            total_bytes += size
        comp = m.get("compressed_bytes")
        if not _pos_int(comp):
            errors.append(f"{where}.compressed_bytes must be a "
                          "positive int")
        else:
            total_compressed += comp
            if size is not None and comp > size + 4096:
                errors.append(f"{where}.compressed_bytes exceeds "
                              "bytes by more than archive overhead")
        if kind == "sealed" and m.get("encrypted") is not True:
            errors.append(f"{where} sealed member must be encrypted")
        if m.get("contents_exposed") is not False:
            errors.append(f"{where} contents_exposed must be false")
        if m.get("symlink") is not False:
            errors.append(f"{where} symlink must be false "
                          "(no links out of the bundle)")
        if path is not None and digest is not None and size is not None:
            merkle_members.append({"path": path, "sha256": digest,
                                   "bytes": size})
    if paths != sorted(paths):
        errors.append("members must be sorted by path "
                      "(deterministic bundle order)")
    if manifest_count != 1:
        errors.append(f"exactly one manifest member required, "
                      f"found {manifest_count}")

    if record.get("declared_total_members") != len(members):
        errors.append(f"declared_total_members "
                      f"{record.get('declared_total_members')!r} != "
                      f"derived {len(members)}")
    if record.get("declared_total_bytes") != total_bytes:
        errors.append(f"declared_total_bytes "
                      f"{record.get('declared_total_bytes')!r} != "
                      f"derived {total_bytes}")
    if record.get("declared_total_compressed_bytes") \
            != total_compressed:
        errors.append(f"declared_total_compressed_bytes "
                      f"{record.get('declared_total_compressed_bytes')!r}"
                      f" != derived {total_compressed}")
    root = _hash(record.get("merkle_root"), "merkle_root", errors)
    if root is not None and len(merkle_members) == len(members) \
            and root != merkle_root(merkle_members):
        errors.append("merkle_root does not recompute "
                      "(member swapped after bundling)")
    bh = _hash(record.get("bundle_hash"), "bundle_hash", errors)
    if bh is not None and bh != bundle_digest(record):
        errors.append("bundle_hash does not recompute "
                      "(bundle edited after creation)")

    if pack is not None:
        items = pack.get("items") if isinstance(pack, dict) else None
        match = None
        if isinstance(items, list):
            for it in items:
                if isinstance(it, dict) \
                        and it.get("kind") == "evidence_bundle":
                    match = it
        if match is None:
            errors.append("pack cross-check given but pack has no "
                          "evidence_bundle item")
        elif match.get("sha256") != record.get("bundle_hash"):
            errors.append("pack evidence_bundle hash != bundle_hash "
                          "(stale or swapped bundle)")

    derived = {"total_members": len(members),
               "total_bytes": total_bytes,
               "total_compressed_bytes": total_compressed}
    if errors:
        return {"verdict": "invalid_bundle", "errors": errors,
                **derived, **base}
    if asof_dt and expires_at and asof_dt > expires_at:
        return {"verdict": "bundle_expired", "errors": [],
                **derived, **base,
                "note": "归档包已过期不冒充可用；真数仍 0/68。"}
    return {"verdict": "bundle_valid", "errors": [],
            **derived, **base,
            "note": "归档包有效≠已验收≠已翻数；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="evidence bundle JSON")
    ap.add_argument("--pack", help="evidence pack JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        pack = _load(args.pack) if args.pack else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_bundle(record, pack=pack, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "bundle_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
