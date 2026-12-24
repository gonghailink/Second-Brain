#!/usr/bin/env python3
"""Validate current custody holdings for semantic contrast. Local only.

Distinct from neighbours: transfer_check validates the chain of
movements seat to seat, seal_check the sealed package itself,
owner_check who owns each stage. This tool validates the present
custody register of semantic_contrast100 artifacts -- sealed
package, blind responses, scores, candidate set, evidence
bundle -- who holds each artifact right now, since when, in what
storage class, with what access list, and whether the holding
was re-verified by read-back hash recently enough to still
count as held rather than merely remembered.

Rules: custody ids are semantic-custody-<n>, unique; at most
one active (held or in_transit) holding per artifact hash --
two active holders is dual custody and never silently merged;
bytes are fixed per hash across holdings. Pinned holding holds:
sealed_package is held only by sentinel (seal holder),
blind_responses never by liudi-seat (informed collector),
scores only by deeprhys-chair. Sealed kinds require
seal_intact true, access limited to the holder alone, and
storage never github_shelf; every holding requires
contents_exposed false and an access list of known seats that
includes the holder and never exposes blind_responses to
liudi-seat. A held artifact needs last_verified_at at/after
held_since with verified_hash verbatim equal to artifact_hash
(read-back, not trust); with as_of given, verification older
than max_verify_days (default 7) is reported stale_custody by
id and the verdict is custody_stale, never custody_valid.
in_transit holdings name a distinct in_transit_to seat and
make the verdict custody_in_transit; released holdings carry
released_at after held_since and a distinct released_to, and
do not count as held. Declared held / sealed-held counts, if
given, match the derived counts verbatim. An optional transfer
record cross-check requires it to be transfers_valid or
transfer_pending, the current holder of a held artifact to be
the last acknowledged recipient of that hash, and an artifact
with a pending transfer to be in_transit to that recipient --
custody and movement must agree, neither is re-based to fit
the other. Absent register is honest no_custody_record, which
is not evidence anything is held. This tool never takes,
releases or verifies custody and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100. Synthetic never counts. Exit 0 = custody
valid, 1 = invalid/stale/in_transit/no_custody_record/
synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM
from transfer_check import KINDS, SEALED_KINDS, SEATS, \
    check_transfers

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
CUSTODY_ID_RE = re.compile(r"^semantic-custody-([1-9][0-9]*)$")
STATUSES = ("held", "in_transit", "released")
STORAGE = ("seat_local", "github_shelf", "r2_cold")
PINNED_HOLDER = {"sealed_package": "sentinel",
                 "scores": "deeprhys-chair"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext"}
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


def check_custody(record, transfer_record=None, as_of=None,
                  max_verify_days=DEFAULT_MAX_VERIFY_DAYS):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_custody_record", "holdings": 0,
                "held": 0, "errors": [], **base,
                "note": "无持有登记≠已持有；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "holdings": 0, "held": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "holdings": 0,
                "held": 0, "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("custody record must not claim "
                      "flips_true_number")
    if (not isinstance(max_verify_days, int)
            or isinstance(max_verify_days, bool)
            or max_verify_days <= 0):
        errors.append("max_verify_days must be a positive integer")
        max_verify_days = DEFAULT_MAX_VERIFY_DAYS
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    holdings = record.get("holdings")
    if holdings is None or holdings == []:
        if errors:
            return {"verdict": "invalid", "holdings": 0, "held": 0,
                    "errors": errors, **base}
        return {"verdict": "no_custody_record", "holdings": 0,
                "held": 0, "errors": [], **base,
                "note": "无持有登记≠已持有；真数仍 0/68。"}
    if not isinstance(holdings, list):
        errors.append("holdings must be a list")
        holdings = []

    seen_ids = set()
    active = {}
    bytes_by_hash = {}
    held = sealed_held = 0
    in_transit, stale = [], []
    current = {}
    for i, h in enumerate(holdings):
        where = f"holdings[{i}]"
        if not isinstance(h, dict):
            errors.append(f"{where} must be an object")
            continue
        cid = h.get("custody_id")
        if not isinstance(cid, str) or not CUSTODY_ID_RE.match(cid):
            errors.append(f"{where}.custody_id must be "
                          "semantic-custody-<n>")
        elif cid in seen_ids:
            errors.append(f"{where}.custody_id duplicate {cid}")
        seen_ids.add(cid)
        kind = h.get("artifact_kind")
        if kind not in KINDS:
            errors.append(f"{where}.artifact_kind must be one of "
                          f"{sorted(KINDS)}")
        ahash = _hash(h.get("artifact_hash"),
                      f"{where}.artifact_hash", errors)
        nbytes = h.get("artifact_bytes")
        if (not isinstance(nbytes, int) or isinstance(nbytes, bool)
                or nbytes <= 0):
            errors.append(f"{where}.artifact_bytes must be a "
                          "positive integer")
            nbytes = None
        if ahash and nbytes is not None:
            if bytes_by_hash.setdefault(ahash, nbytes) != nbytes:
                errors.append(f"{where} artifact_bytes changed for "
                              f"same hash {ahash[:8]}")
        holder = h.get("holder")
        if holder not in SEATS:
            errors.append(f"{where}.holder must be a frozen role "
                          f"seat, got {holder!r}")
        status = h.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of {STATUSES}")
        if status in ("held", "in_transit"):
            if ahash:
                if ahash in active:
                    errors.append(
                        f"{where} dual custody for artifact "
                        f"{ahash[:8]}: already active in "
                        f"{active[ahash]}")
                else:
                    active[ahash] = cid
                    current[ahash] = h
            pinned = PINNED_HOLDER.get(kind)
            if status == "held" and pinned and holder != pinned:
                errors.append(f"{where} {kind} is held only by "
                              f"{pinned}, got {holder!r}")
            if (status == "held" and kind == "blind_responses"
                    and holder == "liudi-seat"):
                errors.append(f"{where} blind_responses never held "
                              "by liudi-seat (informed collector)")
        storage = h.get("storage")
        if storage not in STORAGE:
            errors.append(f"{where}.storage must be one of {STORAGE}")
        if kind in SEALED_KINDS and storage == "github_shelf":
            errors.append(f"{where} sealed kinds are never stored "
                          "on github_shelf")
        if h.get("contents_exposed") is not False:
            errors.append(f"{where}.contents_exposed must be "
                          "explicitly false")
        if kind in SEALED_KINDS:
            if h.get("seal_intact") is not True:
                errors.append(f"{where}.seal_intact must be "
                              "explicitly true for sealed kinds")
        elif h.get("seal_intact") is False:
            errors.append(f"{where}.seal_intact false on a "
                          "non-sealed kind is a broken-seal claim "
                          "with no seal to break")
        access = h.get("access")
        if not isinstance(access, list) or not access:
            errors.append(f"{where}.access must be a non-empty list")
            access = []
        if len(set(map(str, access))) != len(access):
            errors.append(f"{where}.access has duplicates")
        for seat in access:
            if seat not in SEATS:
                errors.append(f"{where}.access seat {seat!r} is not "
                              "a frozen role seat")
        if holder in SEATS and holder not in access:
            errors.append(f"{where}.access must include the holder")
        if kind in SEALED_KINDS and access != [holder]:
            errors.append(f"{where} sealed kinds: access is the "
                          "holder alone, nobody else")
        if kind == "blind_responses" and "liudi-seat" in access:
            errors.append(f"{where} blind_responses access never "
                          "includes liudi-seat")
        since = _ts(h.get("held_since"), f"{where}.held_since",
                    errors)
        if asof_dt and since and since > asof_dt:
            errors.append(f"{where}.held_since after as_of")
        if status == "held":
            held += 1
            if kind in SEALED_KINDS:
                sealed_held += 1
            if h.get("in_transit_to") is not None:
                errors.append(f"{where} held carries no "
                              "in_transit_to")
            if h.get("released_at") is not None:
                errors.append(f"{where} held carries no released_at")
            verified = _ts(h.get("last_verified_at"),
                           f"{where}.last_verified_at", errors)
            vhash = _hash(h.get("verified_hash"),
                          f"{where}.verified_hash", errors)
            if vhash and ahash and vhash != ahash:
                errors.append(f"{where}.verified_hash != "
                              "artifact_hash (read-back mismatch)")
            if verified and since and verified < since:
                errors.append(f"{where} verified before held_since")
            if asof_dt and verified:
                if verified > asof_dt:
                    errors.append(f"{where}.last_verified_at after "
                                  "as_of")
                elif (asof_dt - verified).days > max_verify_days:
                    stale.append(cid)
        elif status == "in_transit":
            in_transit.append(cid)
            to = h.get("in_transit_to")
            if to not in SEATS:
                errors.append(f"{where}.in_transit_to must be a "
                              "frozen role seat")
            elif to == holder:
                errors.append(f"{where} in transit to its own holder "
                              "is not a transfer")
            pinned = PINNED_HOLDER.get(kind)
            if pinned and to != pinned:
                errors.append(f"{where} {kind} goes only to {pinned}")
            if kind == "blind_responses" and to == "liudi-seat":
                errors.append(f"{where} blind_responses never go to "
                              "liudi-seat")
        elif status == "released":
            rel = _ts(h.get("released_at"), f"{where}.released_at",
                      errors)
            if rel and since and rel <= since:
                errors.append(f"{where} released_at not after "
                              "held_since")
            to = h.get("released_to")
            if to not in SEATS:
                errors.append(f"{where}.released_to must be a frozen "
                              "role seat")
            elif to == holder:
                errors.append(f"{where} released to its own holder "
                              "is not a release")

    for field, derived in (("declared_held_count", held),
                           ("declared_sealed_held_count", sealed_held)):
        declared = record.get(field)
        if declared is not None and declared != derived:
            errors.append(f"{field} {declared!r} != derived {derived}")

    if transfer_record is not None:
        tres = check_transfers(transfer_record, as_of=as_of)
        if tres["verdict"] not in ("transfers_valid",
                                   "transfer_pending"):
            errors.append("transfer record verdict "
                          f"{tres['verdict']} cannot cross-check "
                          "custody")
        else:
            last_ack, pending_to = {}, {}
            for t in transfer_record.get("transfers") or []:
                if t.get("status") == "acknowledged":
                    last_ack[t.get("artifact_hash")] = t.get("to_seat")
                elif t.get("status") == "pending":
                    pending_to[t.get("artifact_hash")] = \
                        t.get("to_seat")
            for ahash, h in current.items():
                if ahash in pending_to:
                    if not (h.get("status") == "in_transit"
                            and h.get("in_transit_to")
                            == pending_to[ahash]):
                        errors.append(
                            f"custody {h.get('custody_id')} artifact "
                            f"{ahash[:8]} has a pending transfer to "
                            f"{pending_to[ahash]!r} but custody is "
                            "not in_transit to that seat")
                elif ahash in last_ack:
                    if h.get("holder") != last_ack[ahash]:
                        errors.append(
                            f"custody {h.get('custody_id')} holder "
                            f"{h.get('holder')!r} != last "
                            "acknowledged recipient "
                            f"{last_ack[ahash]!r} for artifact "
                            f"{ahash[:8]}")

    if errors:
        verdict = "invalid"
    elif in_transit:
        verdict = "custody_in_transit"
    elif stale:
        verdict = "custody_stale"
    else:
        verdict = "custody_valid"
    return {"verdict": verdict, "holdings": len(holdings),
            "held": held, "sealed_held": sealed_held,
            "in_transit": in_transit, "stale_custody": stale,
            "errors": errors, **base,
            "note": "持有登记校验有效≠本件已持有/已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义实物当前持有登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="custody JSON")
    ap.add_argument("--transfers", help="transfer record JSON to "
                                        "cross-check")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp; later holdings are "
                         "future-dated, old verifications stale")
    ap.add_argument("--max-verify-days", type=int,
                    default=DEFAULT_MAX_VERIFY_DAYS)
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_custody_record",
                          "holdings": 0,
                          "note": "no custody record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        transfers = None
        if args.transfers:
            transfers = json.loads(Path(args.transfers).read_text(
                encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_custody(record, transfer_record=transfers,
                           as_of=args.as_of,
                           max_verify_days=args.max_verify_days)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "custody_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
