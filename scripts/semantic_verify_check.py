#!/usr/bin/env python3
"""Validate independent verification events. Local only.

Distinct from neighbours: custody_check validates who holds each
artifact now (holder read-back), transfer_check the movement
chain, snapshot/current the quoted state. This tool validates
the independent verification register itself -- each event where
a seat other than the holder re-read / re-hashed / recounted an
artifact of semantic_contrast100 and recorded match, mismatch
or inconclusive. Self-verification by the holder never counts
as independent. Sealed kinds are verified hash-only with
contents_exposed false; blind_responses are never verified by
liudi-seat (informed collector). A match requires the observed
hash verbatim equal to the artifact hash; a mismatch requires
an observed hash that differs plus a named escalation seat, and
the latest event per artifact decides -- an unresolved latest
mismatch is verify_mismatch, never verify_valid; inconclusive
requires no observed hash and a real reason, and likewise
never passes. Replaying the identical event (artifact, verifier,
time, observed hash) is an error, bytes are fixed per hash, and
declared total/match/mismatch/inconclusive counts match the
derived counts verbatim. With as_of given, future events are
invalid and an artifact whose latest match is older than
max_verify_days (default 7) is reported stale_verify by hash.
Optional custody cross-check: the custody record must itself
check custody_valid, every verified artifact must be currently
held with the same bytes, and the verifier must differ from
the current holder. Absent register is honest
no_verify_record, which is not evidence anything was verified.
This tool never verifies anything and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = verify valid,
1 = invalid/mismatch/inconclusive/stale/no_verify_record/
synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from custody_check import check_custody
from ledger_check import ITEM
from transfer_check import KINDS, SEALED_KINDS, SEATS

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
VERIFY_ID_RE = re.compile(r"^semantic-verify-([1-9][0-9]*)$")
METHODS = {"readback_hash", "recount", "replay", "cross_check"}
RESULTS = {"match", "mismatch", "inconclusive"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_VERIFY_DAYS = 7


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials/contents)")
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


def _hash(value, field, errors):
    if not isinstance(value, str) or not HASH_RE.match(value):
        errors.append(f"{field} must be 64-char lowercase sha256 hex")
        return None
    return value


def _real_text(value):
    return isinstance(value, str) and value.strip() \
        and value.strip().lower() not in PLACEHOLDERS


def check_verify(record, custody_record=None, as_of=None,
                 max_verify_days=DEFAULT_MAX_VERIFY_DAYS):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_verify_record", "errors": [], **base,
                "note": "无复核登记≠已复核；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
    if not isinstance(max_verify_days, (int, float)) \
            or isinstance(max_verify_days, bool) \
            or max_verify_days <= 0:
        errors.append("max_verify_days must be a positive number")
        max_verify_days = DEFAULT_MAX_VERIFY_DAYS
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("verify record must not claim flips_true_number")
    events = record.get("verifications")
    if not isinstance(events, list) or not events:
        errors.append("verifications must be a non-empty list")
        events = events if isinstance(events, list) else []
    seen_ids = set()
    seen_replay = set()
    bytes_by_hash = {}
    counts = {"match": 0, "mismatch": 0, "inconclusive": 0}
    latest = {}
    for i, ev in enumerate(events):
        where = f"verifications[{i}]"
        if not isinstance(ev, dict):
            errors.append(f"{where} must be an object")
            continue
        vid = ev.get("verify_id")
        if not isinstance(vid, str) or not VERIFY_ID_RE.match(vid):
            errors.append(f"{where}.verify_id must be semantic-verify-<n>")
        elif vid in seen_ids:
            errors.append(f"{where}.verify_id duplicate {vid}")
        else:
            seen_ids.add(vid)
        kind = ev.get("kind")
        if kind not in KINDS:
            errors.append(f"{where}.kind must be one of {sorted(KINDS)}")
        ahash = _hash(ev.get("artifact_hash"),
                      f"{where}.artifact_hash", errors)
        nbytes = ev.get("bytes")
        if not isinstance(nbytes, int) or isinstance(nbytes, bool) \
                or nbytes <= 0:
            errors.append(f"{where}.bytes must be a positive integer")
            nbytes = None
        if ahash and nbytes is not None:
            if bytes_by_hash.setdefault(ahash, nbytes) != nbytes:
                errors.append(f"{where} bytes drift for same artifact_hash")
        verifier = ev.get("verifier")
        if verifier not in SEATS:
            errors.append(f"{where}.verifier must be a known seat")
        holder = ev.get("holder")
        if holder not in SEATS:
            errors.append(f"{where}.holder must be a known seat")
        if verifier in SEATS and holder in SEATS \
                and verifier == holder:
            errors.append(f"{where} self-verification by holder "
                          "is not independent")
        if kind == "blind_responses" and verifier == "liudi-seat":
            errors.append(f"{where} blind_responses never verified "
                          "by liudi-seat")
        method = ev.get("method")
        if method not in METHODS:
            errors.append(f"{where}.method must be one of {sorted(METHODS)}")
        if kind in SEALED_KINDS and method != "readback_hash":
            errors.append(f"{where} sealed kind verified hash-only "
                          "(readback_hash)")
        if ev.get("contents_exposed") is not False:
            errors.append(f"{where}.contents_exposed must be false")
        result = ev.get("result")
        if result not in RESULTS:
            errors.append(f"{where}.result must be one of {sorted(RESULTS)}")
        else:
            counts[result] += 1
        observed = ev.get("observed_hash")
        if result == "match":
            observed = _hash(observed, f"{where}.observed_hash", errors)
            if observed and ahash and observed != ahash:
                errors.append(f"{where} match but observed_hash differs")
        elif result == "mismatch":
            observed = _hash(observed, f"{where}.observed_hash", errors)
            if observed and ahash and observed == ahash:
                errors.append(f"{where} mismatch but observed_hash equal")
            esc = ev.get("escalate_to")
            if esc not in SEATS:
                errors.append(f"{where}.escalate_to must be a known seat")
            elif esc == verifier:
                errors.append(f"{where} mismatch escalated to verifier "
                              "themselves")
            if not _real_text(ev.get("reason")):
                errors.append(f"{where}.reason must be real text")
        elif result == "inconclusive":
            if observed is not None:
                errors.append(f"{where} inconclusive carries observed_hash")
            if not _real_text(ev.get("reason")):
                errors.append(f"{where}.reason must be real text")
        verified_at = _ts(ev.get("verified_at"),
                          f"{where}.verified_at", errors)
        if verified_at and as_of_dt and verified_at > as_of_dt:
            errors.append(f"{where}.verified_at is after as_of (future)")
        replay = (ahash, verifier, ev.get("verified_at"), observed)
        if ahash and replay in seen_replay:
            errors.append(f"{where} identical verification replayed")
        seen_replay.add(replay)
        if ahash and verified_at and result in RESULTS:
            prev = latest.get(ahash)
            if prev is None or verified_at >= prev[0]:
                latest[ahash] = (verified_at, result, vid)
    for field, derived in (("declared_total", len(events)),
                           ("declared_match", counts["match"]),
                           ("declared_mismatch", counts["mismatch"]),
                           ("declared_inconclusive",
                            counts["inconclusive"])):
        if field in record and record[field] != derived:
            errors.append(f"{field} {record[field]!r} != derived {derived}")
    if custody_record is not None:
        cres = check_custody(custody_record, as_of=as_of)
        if cres["verdict"] != "custody_valid":
            errors.append(f"custody cross-check verdict "
                          f"{cres['verdict']} != custody_valid")
        held = {}
        if isinstance(custody_record, dict):
            for h in custody_record.get("holdings", []) or []:
                if isinstance(h, dict) and h.get("status") == "held":
                    held[h.get("artifact_hash")] = h
        for i, ev in enumerate(events):
            if not isinstance(ev, dict):
                continue
            h = held.get(ev.get("artifact_hash"))
            if h is None:
                errors.append(f"verifications[{i}] artifact not "
                              "currently held in custody record")
                continue
            if h.get("artifact_bytes") != ev.get("bytes"):
                errors.append(f"verifications[{i}] bytes != custody bytes")
            if h.get("holder") != ev.get("holder"):
                errors.append(f"verifications[{i}] holder != custody holder")
            if h.get("holder") == ev.get("verifier"):
                errors.append(f"verifications[{i}] verifier is current "
                              "holder (not independent)")
    stale = []
    if as_of_dt:
        limit = datetime.timedelta(days=max_verify_days)
        for ahash, (when, result, vid) in sorted(latest.items()):
            if result == "match" and as_of_dt - when > limit:
                stale.append(ahash)
    unresolved_mismatch = sorted(
        vid for _, result, vid in latest.values()
        if result == "mismatch")
    unresolved_inconclusive = sorted(
        vid for _, result, vid in latest.values()
        if result == "inconclusive")
    if errors:
        verdict = "invalid"
    elif unresolved_mismatch:
        verdict = "verify_mismatch"
    elif unresolved_inconclusive:
        verdict = "verify_inconclusive"
    elif stale:
        verdict = "verify_stale"
    else:
        verdict = "verify_valid"
    return {"verdict": verdict, "errors": errors, **base,
            "verifications": len(events), "counts": counts,
            "artifacts": len(latest),
            "unresolved_mismatch": unresolved_mismatch,
            "unresolved_inconclusive": unresolved_inconclusive,
            "stale_verify": stale}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义独立复核登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="verify JSON")
    ap.add_argument("--custody", help="custody record JSON to cross-check")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp; later events future, "
                         "old matches stale")
    ap.add_argument("--max-verify-days", type=int,
                    default=DEFAULT_MAX_VERIFY_DAYS)
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_verify_record",
                          "verifications": 0,
                          "note": "no verify record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        custody = None
        if args.custody:
            custody = json.loads(Path(args.custody).read_text(
                encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_verify(record, custody_record=custody,
                          as_of=args.as_of,
                          max_verify_days=args.max_verify_days)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "verify_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
