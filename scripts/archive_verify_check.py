#!/usr/bin/env python3
"""Validate periodic re-verification of the archived evidence bundle.

Local only, no network. Distinct from neighbours: bundle_check
validates the physical bundle at handover, seal_archive_check
keeping the sealed package alive (copies + hash-only integrity
chain), verify_check a single independent verification. This
tool validates the recurring verification campaign over the
archived bundle: a declared interval, every round covering
every archived copy location exactly once, bundle hash and
Merkle root re-matched each round without opening contents,
verifiers rotating and never the archiver, no missed round
beyond interval+grace, a failed round carrying an incident
reference and reported honest archive_verify_failed (never
rounded up to healthy), and next-due derived from the last
round -- past due+grace is archive_verify_overdue. Optional
cross-check against the bundle record: bundle_hash,
merkle_root and member count must match verbatim. Absent
record is honest no_archive_verify. This tool never opens,
restores, repairs or deletes anything and never flips the
number: flips_true_number is always False, true number still
0/68, contrast 0/100. Synthetic never counts. Exit 0 = valid
and in date, 1 = invalid/failed/overdue/absent/synthetic,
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
VERIFY_ID = "semantic-archive-verify-1"
MIN_INTERVAL_DAYS = 7
MAX_INTERVAL_DAYS = 90
GRACE_DAYS = 7
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext", "gold_answer", "mapping",
             "route_mapping", "private_key", "a_is", "b_is"}
TOP_FIELDS = {"verify_id", "item", "bundle_hash", "merkle_root",
              "member_count", "archived_at", "archived_by",
              "interval_days", "copy_locations",
              "declared_total_verifications",
              "declared_last_verified_at", "verify_hash",
              "price", "synthetic", "verifications"}
ROUND_FIELDS = {"verified_at", "verified_by", "locations_checked",
                "bundle_hash_matches", "merkle_matches",
                "members_checked", "contents_opened",
                "result", "incident_ref"}


def verify_digest(record):
    body = {k: v for k, v in record.items() if k != "verify_hash"}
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


def check_archive_verify(record, bundle=None, as_of=None):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_archive_verify", "errors": [], **base,
                "note": "无归档复核实物；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid_archive_verify",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [],
                **base, "note": "合成复核永不计真；真数仍 0/68。"}
    errors = []
    _forbidden(record, "archive_verify", errors)
    unknown = set(record) - TOP_FIELDS
    if unknown:
        errors.append(f"unknown top fields: {sorted(unknown)}")
    missing_top = TOP_FIELDS - {"synthetic"} - set(record)
    if missing_top:
        errors.append(f"missing top fields: {sorted(missing_top)}")
    if record.get("verify_id") != VERIFY_ID:
        errors.append(f"verify_id must be {VERIFY_ID}")
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    bundle_hash = _hash(record.get("bundle_hash"),
                        "bundle_hash", errors)
    merkle_root = _hash(record.get("merkle_root"),
                        "merkle_root", errors)
    if bundle_hash is not None and bundle_hash == merkle_root:
        errors.append("bundle_hash equals merkle_root "
                      "(distinct digests)")
    member_count = record.get("member_count")
    if not _pos_int(member_count):
        errors.append("member_count must be a positive int")
        member_count = None
    archived_by = record.get("archived_by")
    if archived_by not in SEATS:
        errors.append("archived_by must be a known seat")
    archived_at = _ts(record.get("archived_at"),
                      "archived_at", errors)
    interval = record.get("interval_days")
    if not _pos_int(interval) or not (
            MIN_INTERVAL_DAYS <= interval <= MAX_INTERVAL_DAYS):
        errors.append(f"interval_days must be "
                      f"{MIN_INTERVAL_DAYS}-{MAX_INTERVAL_DAYS}")
        interval = None
    locations = record.get("copy_locations")
    if not isinstance(locations, list) or len(locations) < 2 \
            or not all(isinstance(x, str) and x.strip()
                       for x in locations):
        errors.append("copy_locations must list at least two "
                      "non-empty location ids")
        locations = locations if isinstance(locations, list) else []
    if len(set(locations)) != len(locations):
        errors.append("copy_locations repeat (copies must not "
                      "share fate)")
    if locations != sorted(locations):
        errors.append("copy_locations must be sorted "
                      "(deterministic order)")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    if asof_dt and archived_at and archived_at > asof_dt:
        errors.append("archived_at is after as_of (future archive)")

    rounds = record.get("verifications")
    if not isinstance(rounds, list):
        errors.append("verifications must be a list "
                      "(empty only before first due date)")
        rounds = []
    times, verifiers, failed = [], [], 0
    for i, rnd in enumerate(rounds):
        where = f"verifications[{i}]"
        if not isinstance(rnd, dict):
            errors.append(f"{where} must be an object")
            continue
        unk = set(rnd) - ROUND_FIELDS
        if unk:
            errors.append(f"{where} unknown fields: {sorted(unk)}")
        miss = ROUND_FIELDS - set(rnd)
        if miss:
            errors.append(f"{where} missing fields: {sorted(miss)}")
        when = _ts(rnd.get("verified_at"),
                   f"{where}.verified_at", errors)
        if when is not None:
            times.append(when)
            if archived_at and when < archived_at:
                errors.append(f"{where}.verified_at precedes "
                              "archived_at")
            if asof_dt and when > asof_dt:
                errors.append(f"{where}.verified_at is after as_of")
        verifier = rnd.get("verified_by")
        if verifier not in SEATS:
            errors.append(f"{where}.verified_by must be a known seat")
        else:
            if verifier == archived_by:
                errors.append(f"{where} archiver must not verify "
                              "their own archive")
            if verifiers and verifier == verifiers[-1]:
                errors.append(f"{where} same verifier as previous "
                              "round (rotation required)")
            verifiers.append(verifier)
        checked = rnd.get("locations_checked")
        if not isinstance(checked, list) \
                or sorted(checked) != sorted(locations) \
                or len(checked) != len(set(checked)):
            errors.append(f"{where}.locations_checked must cover "
                          "every copy location exactly once")
        for field in ("bundle_hash_matches", "merkle_matches"):
            if not isinstance(rnd.get(field), bool):
                errors.append(f"{where}.{field} must be a boolean")
        if rnd.get("members_checked") != member_count:
            errors.append(f"{where}.members_checked != member_count "
                          "(partial round is not a round)")
        if rnd.get("contents_opened") is not False:
            errors.append(f"{where}.contents_opened must be false "
                          "(re-verification never opens)")
        result = rnd.get("result")
        matched = rnd.get("bundle_hash_matches") is True \
            and rnd.get("merkle_matches") is True
        if result not in ("pass", "fail"):
            errors.append(f"{where}.result must be pass or fail")
        elif result == "pass" and not matched:
            errors.append(f"{where} pass but hash/merkle mismatch "
                          "(mismatch is a fail, not a pass)")
        elif result == "fail":
            failed += 1
            if matched:
                errors.append(f"{where} fail but hashes match "
                              "(state the real failure)")
            ref = rnd.get("incident_ref")
            if not isinstance(ref, str) or not ref.strip():
                errors.append(f"{where} failed round must carry "
                              "an incident_ref (no silent failure)")
        if result == "pass" and rnd.get("incident_ref") is not None:
            errors.append(f"{where} passing round incident_ref "
                          "must be null")
    if times != sorted(times):
        errors.append("verifications must be time-ordered")
    if len(set(times)) != len(times):
        errors.append("verifications repeat a timestamp")
    if interval is not None:
        limit = datetime.timedelta(days=interval + GRACE_DAYS)
        anchor = archived_at
        for when in times:
            if anchor and when - anchor > limit:
                errors.append("verification gap exceeds interval+"
                              f"grace before {when.date()} "
                              "(missed round)")
                break
            anchor = when
    last = times[-1] if times else None
    next_due = None
    if interval is not None:
        anchor = last or archived_at
        if anchor:
            next_due = anchor + datetime.timedelta(days=interval)
    if record.get("declared_total_verifications") != len(rounds):
        errors.append("declared_total_verifications "
                      f"{record.get('declared_total_verifications')!r}"
                      f" != derived {len(rounds)}")
    declared_last = record.get("declared_last_verified_at")
    expected_last = rounds[-1].get("verified_at") if rounds \
        and isinstance(rounds[-1], dict) else None
    if declared_last != expected_last:
        errors.append(f"declared_last_verified_at {declared_last!r}"
                      f" != derived {expected_last!r}")
    vh = _hash(record.get("verify_hash"), "verify_hash", errors)
    if vh is not None and vh != verify_digest(record):
        errors.append("verify_hash does not recompute "
                      "(record edited after creation)")

    if bundle is not None:
        if not isinstance(bundle, dict):
            errors.append("bundle cross-check must be an object")
        else:
            if bundle.get("bundle_hash") != bundle_hash:
                errors.append("bundle_hash != bundle record "
                              "(wrong bundle re-verified)")
            if bundle.get("merkle_root") != merkle_root:
                errors.append("merkle_root != bundle record "
                              "(stale verification)")
            if bundle.get("declared_total_members") != member_count:
                errors.append("member_count != bundle "
                              "declared_total_members")

    derived = {"total_verifications": len(rounds),
               "failed_rounds": failed,
               "next_due": next_due.isoformat() if next_due else None}
    if errors:
        return {"verdict": "invalid_archive_verify",
                "errors": errors, **derived, **base}
    if failed:
        return {"verdict": "archive_verify_failed", "errors": [],
                **derived, **base,
                "note": "复核失败已挂事故引用，不冒充健康；"
                        "真数仍 0/68。"}
    if asof_dt and next_due and asof_dt > next_due + \
            datetime.timedelta(days=GRACE_DAYS):
        return {"verdict": "archive_verify_overdue", "errors": [],
                **derived, **base,
                "note": "归档复核逾期不冒充在期；真数仍 0/68。"}
    return {"verdict": "archive_verify_valid", "errors": [],
            **derived, **base,
            "note": "复核在期≠已验收≠已翻数；真数仍 0/68。"}


def _load(path):
    if path is None:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("path", nargs="?", help="archive verify JSON")
    ap.add_argument("--bundle", help="evidence bundle JSON")
    ap.add_argument("--as-of", help="ISO timestamp")
    args = ap.parse_args(argv)
    try:
        record = _load(args.path)
        bundle = _load(args.bundle) if args.bundle else None
    except (OSError, json.JSONDecodeError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "errors": [str(exc)]},
                         ensure_ascii=False))
        return 2
    result = check_archive_verify(record, bundle=bundle,
                                  as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "archive_verify_valid" else 1


if __name__ == "__main__":
    raise SystemExit(main())
