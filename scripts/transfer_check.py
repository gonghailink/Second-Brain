#!/usr/bin/env python3
"""Validate custody transfers for semantic contrast. Local only.

Distinct from neighbours: owner_check validates who owns each
stage (including ownership handovers), seal_check the sealed
package itself, blind_check the blind response set. This tool
validates the chain of custody of the physical artifacts of
semantic_contrast100 -- sealed package, blind responses, scores,
candidate set, evidence bundle -- as they move seat to seat:
who sent what (hash + bytes) to whom, when, whether the
recipient acknowledged with a read-back hash equal to the
artifact hash, and whether the seal stayed intact and contents
unexposed in transit.

Rules: transfer ids are semantic-transfer-<n>, unique; seats
are the frozen role seats and sender != recipient; per artifact
hash the chain is continuous (next sender is the previous
recipient), bytes never change for one hash, and send times
strictly increase -- a gap or a byte change is a broken chain,
never silently re-based. Acknowledged transfers need
acknowledged_at at/after sent_at and received_hash verbatim
equal to artifact_hash (read-back, not trust); pending ones
carry neither and make the verdict transfer_pending, never
transfers_valid. Sealed kinds require seal_intact true, every
transfer requires contents_exposed false, and pinned routing
holds: sealed_package only to sentinel (seal holder),
blind_responses never to liudi-seat (the informed collector),
scores only to deeprhys-chair. Purpose must be real text.
Declared transfer / acknowledged counts, if given, match the
derived counts verbatim. With as_of given, later timestamps
are future-dated. Absent record is honest no_transfer, which
is not evidence anything was handed over. This tool never
transfers, acknowledges or opens anything and never flips the
number: flips_true_number is always False, true number still
0/68, contrast 0/100. Synthetic never counts. Exit 0 =
transfers valid, 1 = invalid/pending/no_transfer/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
TRANSFER_ID_RE = re.compile(r"^semantic-transfer-([1-9][0-9]*)$")
SEATS = {"liudi-seat", "sentinel", "deeprhys-chair", "55b-backup"}
KINDS = {"sealed_package", "blind_responses", "scores",
         "candidate_set", "evidence_bundle"}
SEALED_KINDS = {"sealed_package", "blind_responses"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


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


def check_transfers(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_transfer", "transfers": 0,
                "errors": [], **base,
                "note": "无移交记录≠已移交；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "transfers": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "transfers": 0,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("transfer record must not claim "
                      "flips_true_number")
    asof_dt = None
    if as_of is not None:
        asof_dt = _ts(as_of, "as_of", errors)
    transfers = record.get("transfers")
    if transfers is None or transfers == []:
        if errors:
            return {"verdict": "invalid", "transfers": 0,
                    "errors": errors, **base}
        return {"verdict": "no_transfer", "transfers": 0,
                "errors": [], **base,
                "note": "无移交记录≠已移交；真数仍 0/68。"}
    if not isinstance(transfers, list):
        errors.append("transfers must be a list")
        transfers = []

    seen_ids, seen_replays = set(), set()
    chains = {}
    acknowledged = 0
    pending = []
    for i, t in enumerate(transfers):
        where = f"transfers[{i}]"
        if not isinstance(t, dict):
            errors.append(f"{where} must be an object")
            continue
        tid = t.get("transfer_id")
        if not isinstance(tid, str) or not TRANSFER_ID_RE.match(tid):
            errors.append(f"{where}.transfer_id must be "
                          "semantic-transfer-<n>")
        elif tid in seen_ids:
            errors.append(f"{where}.transfer_id duplicate {tid}")
        seen_ids.add(tid)
        kind = t.get("artifact_kind")
        if kind not in KINDS:
            errors.append(f"{where}.artifact_kind must be one of "
                          f"{sorted(KINDS)}")
        ahash = _hash(t.get("artifact_hash"),
                      f"{where}.artifact_hash", errors)
        nbytes = t.get("artifact_bytes")
        if (not isinstance(nbytes, int) or isinstance(nbytes, bool)
                or nbytes <= 0):
            errors.append(f"{where}.artifact_bytes must be a "
                          "positive integer")
            nbytes = None
        frm, to = t.get("from_seat"), t.get("to_seat")
        for name, seat in (("from_seat", frm), ("to_seat", to)):
            if seat not in SEATS:
                errors.append(f"{where}.{name} must be a frozen "
                              f"role seat, got {seat!r}")
        if frm is not None and frm == to:
            errors.append(f"{where} sender and recipient must differ")
        if kind == "sealed_package" and to != "sentinel":
            errors.append(f"{where} sealed_package goes only to "
                          "sentinel (seal holder)")
        if kind == "blind_responses" and to == "liudi-seat":
            errors.append(f"{where} blind_responses never go to "
                          "liudi-seat (informed collector)")
        if kind == "scores" and to != "deeprhys-chair":
            errors.append(f"{where} scores go only to deeprhys-chair")
        purpose = t.get("purpose")
        if (not isinstance(purpose, str)
                or purpose.strip().lower() in PLACEHOLDERS
                or len(purpose.strip()) < 4):
            errors.append(f"{where}.purpose must be real text")
        if t.get("contents_exposed") is not False:
            errors.append(f"{where}.contents_exposed must be "
                          "explicitly false")
        if kind in SEALED_KINDS and t.get("seal_intact") is not True:
            errors.append(f"{where}.seal_intact must be explicitly "
                          "true for sealed kinds")
        sent = _ts(t.get("sent_at"), f"{where}.sent_at", errors)
        status = t.get("status")
        if status not in ("acknowledged", "pending"):
            errors.append(f"{where}.status must be acknowledged "
                          "or pending")
        ack_raw = t.get("acknowledged_at")
        recv_raw = t.get("received_hash")
        if status == "acknowledged":
            acknowledged += 1
            ack = _ts(ack_raw, f"{where}.acknowledged_at", errors)
            recv = _hash(recv_raw, f"{where}.received_hash", errors)
            if ack and sent and ack < sent:
                errors.append(f"{where} acknowledged before sent")
            if recv and ahash and recv != ahash:
                errors.append(f"{where}.received_hash != "
                              "artifact_hash (read-back mismatch)")
            if asof_dt and ack and ack > asof_dt:
                errors.append(f"{where}.acknowledged_at after as_of")
        elif status == "pending":
            pending.append(tid)
            if ack_raw is not None or recv_raw is not None:
                errors.append(f"{where} pending carries no "
                              "acknowledgement yet")
        if asof_dt and sent and sent > asof_dt:
            errors.append(f"{where}.sent_at after as_of")
        replay = (ahash, frm, to, t.get("sent_at"))
        if replay in seen_replays:
            errors.append(f"{where} duplicate transfer replay")
        seen_replays.add(replay)
        if ahash:
            chains.setdefault(ahash, []).append(
                (i, frm, to, nbytes, sent))

    for ahash, links in chains.items():
        for prev, cur in zip(links, links[1:]):
            pi, _pf, pto, pbytes, psent = prev
            ci, cfrm, _cto, cbytes, csent = cur
            if cfrm != pto:
                errors.append(
                    f"transfers[{ci}] chain gap for artifact "
                    f"{ahash[:8]}: sender {cfrm!r} != previous "
                    f"recipient {pto!r} (transfers[{pi}])")
            if pbytes is not None and cbytes is not None \
                    and pbytes != cbytes:
                errors.append(
                    f"transfers[{ci}] artifact_bytes changed for "
                    f"same hash {ahash[:8]}")
            if psent and csent and csent <= psent:
                errors.append(
                    f"transfers[{ci}] sent_at not strictly after "
                    f"previous link transfers[{pi}]")

    for field, derived in (
            ("declared_transfer_count", len(transfers)),
            ("declared_acknowledged_count", acknowledged)):
        declared = record.get(field)
        if declared is not None and declared != derived:
            errors.append(f"{field} {declared!r} != derived {derived}")

    if errors:
        verdict = "invalid"
    elif pending:
        verdict = "transfer_pending"
    else:
        verdict = "transfers_valid"
    return {"verdict": verdict, "transfers": len(transfers),
            "acknowledged": acknowledged, "pending": pending,
            "artifacts": len(chains), "errors": errors, **base,
            "note": "移交链校验有效≠本件已移交/已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义实物移交链校验（只本地）")
    ap.add_argument("record", nargs="?", help="transfer JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp; later transfers are "
                         "future-dated")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_transfer", "transfers": 0,
                          "note": "no transfer record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_transfers(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "transfers_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
