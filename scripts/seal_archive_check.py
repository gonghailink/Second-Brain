#!/usr/bin/env python3
"""Validate the long-term archive record of a semantic seal package.

Local only, no network. Distinct from neighbours: seal_check
validates the A/B seal manifest itself, bundle_check the physical
evidence bundle handed over, custody_check who currently holds the
sealed material. This tool validates keeping the sealed package
alive over time: at least two copies in distinct failure domains,
every copy byte-identical to the sealed package hash, encrypted
and write-once (WORM), contents never exposed or opened, a bounded
retention window, and a hash-only integrity-check chain with no
gap over 90 days -- verifying integrity must never unblind, so
every check records opened=false and method=hash_only. An overdue
integrity check is honest archive_verify_overdue and an elapsed
retention window is retention_expired (never auto-deleted here);
neither is rounded up to healthy. Optional cross-check against
the seal manifest: seal_key_hash and the A/B file hashes must
match verbatim. Absent record is honest no_seal_archive. This
tool never creates, opens, restores or deletes anything and
never flips the number: flips_true_number is always False, true
number still 0/68, contrast 0/100. Synthetic never counts.
Exit 0 = archive valid, 1 = invalid/overdue/expired/absent/
synthetic, 2 = unreadable.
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
ARCHIVE_ID = "semantic-seal-archive-1"
COPY_ROLES = {"primary", "backup"}
MAX_VERIFY_GAP_DAYS = 90
MIN_RETENTION_DAYS = 180
MAX_RETENTION_DAYS = 1825
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext", "gold_answer", "mapping",
             "route_mapping", "private_key", "a_is", "b_is"}
TOP_FIELDS = {"archive_id", "item", "seal_manifest_hash",
              "seal_key_hash", "sealed_file_hashes",
              "package_hash", "package_bytes", "sealed_at",
              "archived_at", "archived_by", "verified_by",
              "retention_until", "declared_total_copies",
              "declared_total_bytes", "archive_hash", "price",
              "synthetic", "copies", "integrity_checks"}
COPY_FIELDS = {"role", "location_id", "failure_domain", "sha256",
               "bytes", "encrypted", "write_once",
               "contents_exposed", "symlink"}
CHECK_FIELDS = {"checked_at", "checked_by", "method",
                "hash_matches", "opened"}


def archive_digest(record):
    body = {k: v for k, v in record.items() if k != "archive_hash"}
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials/mapping)")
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


def check_seal_archive(record, seal_manifest=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_seal_archive", "errors": [], **base,
                "note": "无封存归档实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_archive",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成归档永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "archive", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("archive_id") != ARCHIVE_ID:
        errors.append(f"archive_id must be {ARCHIVE_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    manifest_hash = _hash(record.get("seal_manifest_hash"),
                          "seal_manifest_hash", errors)
    key_hash = _hash(record.get("seal_key_hash"),
                     "seal_key_hash", errors)
    package_hash = _hash(record.get("package_hash"),
                         "package_hash", errors)
    named = {"seal_manifest_hash": manifest_hash,
             "seal_key_hash": key_hash,
             "package_hash": package_hash}
    seen = {}
    for field, digest in named.items():
        if digest is None:
            continue
        if digest in seen:
            errors.append(f"{field} equals {seen[digest]} "
                          "(manifest/key/package hashes distinct)")
        else:
            seen[digest] = field
    sealed_hashes = record.get("sealed_file_hashes")
    if not isinstance(sealed_hashes, list) \
            or len(sealed_hashes) != 2:
        errors.append("sealed_file_hashes must list exactly "
                      "the A and B file hashes")
        sealed_hashes = []
    else:
        for i, digest in enumerate(sealed_hashes):
            _hash(digest, f"sealed_file_hashes[{i}]", errors)
        if len(set(sealed_hashes)) != len(sealed_hashes):
            errors.append("sealed_file_hashes repeat "
                          "(A and B same content)")
        if sealed_hashes != sorted(sealed_hashes):
            errors.append("sealed_file_hashes must be sorted "
                          "(deterministic, route-blind order)")
        for digest in sealed_hashes:
            if digest in seen:
                errors.append("sealed file hash equals "
                              f"{seen[digest]}")
    package_bytes = record.get("package_bytes")
    if not _pos_int(package_bytes):
        errors.append("package_bytes must be a positive int")
        package_bytes = None
    archived_by = record.get("archived_by")
    verified_by = record.get("verified_by")
    for field, seat in (("archived_by", archived_by),
                        ("verified_by", verified_by)):
        if seat not in SEATS:
            errors.append(f"{field} must be a known seat")
    if archived_by is not None and archived_by == verified_by:
        errors.append("archiver must not verify their own archive")
    sealed_at = _ts(record.get("sealed_at"), "sealed_at", errors)
    archived_at = _ts(record.get("archived_at"),
                      "archived_at", errors)
    retention_until = _ts(record.get("retention_until"),
                          "retention_until", errors)
    if sealed_at and archived_at and archived_at < sealed_at:
        errors.append("archived_at must not precede sealed_at")
    if archived_at and retention_until:
        span = retention_until - archived_at
        if span < datetime.timedelta(days=MIN_RETENTION_DAYS):
            errors.append(f"retention under {MIN_RETENTION_DAYS} "
                          "days (seal must outlive scoring)")
        elif span > datetime.timedelta(days=MAX_RETENTION_DAYS):
            errors.append(f"retention exceeds "
                          f"{MAX_RETENTION_DAYS} days")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    if asof_dt and archived_at and archived_at > asof_dt:
        errors.append("archived_at is after as_of (future archive)")

    copies = record.get("copies")
    if not isinstance(copies, list) or len(copies) < 2:
        errors.append("copies must list at least two copies "
                      "(primary + backup)")
        copies = copies if isinstance(copies, list) else []
    roles, locations, domains = [], [], []
    total_bytes = 0
    for i, c in enumerate(copies):
        where = f"copies[{i}]"
        if not isinstance(c, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(c) - COPY_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = COPY_FIELDS - set(c)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        role = c.get("role")
        if role not in COPY_ROLES:
            errors.append(f"{where}.role {role!r} must be "
                          "primary or backup")
        else:
            roles.append(role)
        for field, acc in (("location_id", locations),
                           ("failure_domain", domains)):
            value = c.get(field)
            if not isinstance(value, str) or not value.strip():
                errors.append(f"{where}.{field} must be a "
                              "non-empty string")
            elif value in acc:
                errors.append(f"{where}.{field} {value!r} repeats "
                              "(copies must not share fate)")
            else:
                acc.append(value)
        digest = _hash(c.get("sha256"), f"{where}.sha256", errors)
        if digest is not None and package_hash is not None \
                and digest != package_hash:
            errors.append(f"{where}.sha256 != package_hash "
                          "(copy drifted from sealed package)")
        size = c.get("bytes")
        if not _pos_int(size):
            errors.append(f"{where}.bytes must be a positive int")
        else:
            total_bytes += size
            if package_bytes is not None and size != package_bytes:
                errors.append(f"{where}.bytes != package_bytes")
        if c.get("encrypted") is not True:
            errors.append(f"{where} copy must be encrypted at rest")
        if c.get("write_once") is not True:
            errors.append(f"{where} copy must be write_once "
                          "(WORM, no silent rewrite)")
        if c.get("contents_exposed") is not False:
            errors.append(f"{where} contents_exposed must be false")
        if c.get("symlink") is not False:
            errors.append(f"{where} symlink must be false")
    if roles.count("primary") != 1:
        errors.append("exactly one primary copy required")
    if roles.count("backup") < 1:
        errors.append("at least one backup copy required")
    if record.get("declared_total_copies") != len(copies):
        errors.append("declared_total_copies "
                      f"{record.get('declared_total_copies')!r} != "
                      f"derived {len(copies)}")
    if record.get("declared_total_bytes") != total_bytes:
        errors.append("declared_total_bytes "
                      f"{record.get('declared_total_bytes')!r} != "
                      f"derived {total_bytes}")

    checks = record.get("integrity_checks")
    if not isinstance(checks, list):
        errors.append("integrity_checks must be a list "
                      "(empty only before first due date)")
        checks = []
    check_times = []
    for i, chk in enumerate(checks):
        where = f"integrity_checks[{i}]"
        if not isinstance(chk, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(chk) - CHECK_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = CHECK_FIELDS - set(chk)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        when = _ts(chk.get("checked_at"),
                   f"{where}.checked_at", errors)
        if when is not None:
            check_times.append(when)
            if archived_at and when < archived_at:
                errors.append(f"{where}.checked_at precedes "
                              "archived_at")
            if asof_dt and when > asof_dt:
                errors.append(f"{where}.checked_at is after as_of")
        if chk.get("checked_by") not in SEATS:
            errors.append(f"{where}.checked_by must be a known seat")
        elif chk.get("checked_by") == archived_by:
            errors.append(f"{where} archiver must not run the "
                          "integrity check on their own archive")
        if chk.get("method") != "hash_only":
            errors.append(f"{where}.method must be hash_only "
                          "(integrity never unblinds)")
        if chk.get("hash_matches") is not True:
            errors.append(f"{where}.hash_matches must be true "
                          "(a mismatch is an incident, not a pass)")
        if chk.get("opened") is not False:
            errors.append(f"{where}.opened must be false")
    if check_times != sorted(check_times):
        errors.append("integrity_checks must be time-ordered")
    if len(set(check_times)) != len(check_times):
        errors.append("integrity_checks repeat a timestamp")
    anchor = archived_at
    for when in check_times:
        if anchor and when - anchor > datetime.timedelta(
                days=MAX_VERIFY_GAP_DAYS):
            errors.append("integrity gap exceeds "
                          f"{MAX_VERIFY_GAP_DAYS} days before "
                          f"{when.date()} (unwatched seal)")
            break
        anchor = when
    next_due = None
    if anchor:
        next_due = anchor + datetime.timedelta(
            days=MAX_VERIFY_GAP_DAYS)

    ah = _hash(record.get("archive_hash"), "archive_hash", errors)
    if ah is not None and ah != archive_digest(record):
        errors.append("archive_hash does not recompute "
                      "(archive record edited after creation)")

    if seal_manifest is not None:
        if not isinstance(seal_manifest, dict):
            errors.append("seal manifest cross-check must be "
                          "an object")
        else:
            if seal_manifest.get("status", "sealed") != "sealed":
                errors.append("cross-check manifest is not sealed")
            if seal_manifest.get("seal_key_hash") != key_hash:
                errors.append("seal_key_hash != manifest "
                              "seal_key_hash (wrong seal archived)")
            files = seal_manifest.get("files")
            manifest_hashes = []
            if isinstance(files, list):
                manifest_hashes = sorted(
                    f.get("sha256") for f in files
                    if isinstance(f, dict))
            if manifest_hashes != sealed_hashes:
                errors.append("sealed_file_hashes != manifest "
                              "A/B file hashes (stale archive)")

    derived = {"total_copies": len(copies),
               "total_bytes": total_bytes,
               "integrity_checks": len(checks),
               "next_verify_due": next_due.isoformat()
               if next_due else None}
    if errors:
        return {"verdict": "invalid_archive", "errors": errors,
                **derived, **base}
    if asof_dt and retention_until and asof_dt > retention_until:
        return {"verdict": "retention_expired", "errors": [],
                **derived, **base,
                "note": "保留期已过不自动删除，待裁定；真数仍 0/68。"}
    if asof_dt and next_due and asof_dt > next_due:
        return {"verdict": "archive_verify_overdue", "errors": [],
                **derived, **base,
                "note": "完整性核验逾期不冒充健康；真数仍 0/68。"}
    return {"verdict": "archive_valid", "errors": [],
            **derived, **base,
            "note": "归档有效≠已开封≠已验收；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="seal archive JSON")
    ap.add_argument("--seal-manifest", help="seal manifest JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        manifest = _load(args.seal_manifest) \
            if args.seal_manifest else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_seal_archive(record, seal_manifest=manifest,
                                as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "archive_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
