#!/usr/bin/env python3
"""Validate restore drills of archived semantic evidence. Local only.

Distinct from neighbours: seal_archive_check validates copies
kept alive (hash-only integrity, never restored),
archive_verify_check periodic hash re-verification rounds
(never restores), bundle_check the physical bundle at
handover. This tool validates actual restore drills: every
archived copy location is periodically restored into an
isolated scratch target (never over an archive copy), the
restored bytes hash back to the artifact hash verbatim, the
contents are never opened (a drill must never unblind), the
scratch target is cleaned up afterwards, and the driller is
never the archiver. A location never drilled, or whose last
successful drill is older than interval+grace at as_of, is
honest restores_incomplete naming the locations; a latest
drill that failed (with an incident reference) is
restores_failed, never rounded up to healthy. Declared drill
count / last drill time must match the derived values and
restores_hash must recompute. Absent record is honest
no_restores_record, never evidence anything is restorable.
This tool never restores, opens or deletes anything and
never flips the number: flips_true_number is always False,
true number still 0/68, contrast 0/100, price=null.
Synthetic never counts. Exit 0 = restores valid and in date,
1 = invalid/incomplete/failed/absent/synthetic,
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
RESTORES_ID = "semantic-restores-1"
MIN_INTERVAL_DAYS = 7
MAX_INTERVAL_DAYS = 90
GRACE_DAYS = 7
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext", "gold_answer", "mapping",
             "route_mapping", "private_key", "a_is", "b_is"}
TOP_FIELDS = {"restores_id", "item", "artifact_hash",
              "artifact_bytes", "archived_at", "archived_by",
              "interval_days", "copy_locations", "as_of",
              "declared_total_drills",
              "declared_last_drill_at", "restores_hash",
              "price", "synthetic", "flips_true_number",
              "drills"}
DRILL_FIELDS = {"drilled_at", "drilled_by", "source_location",
                "target_location", "restored_hash",
                "restored_bytes", "contents_opened", "result",
                "incident_ref", "cleaned_up"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def restores_digest(record):
    body = {k: v for k, v in record.items()
            if k != "restores_hash"}
    raw = json.dumps(body, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash "
                              "only, no key content/"
                              "credentials/mapping)")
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


def _real(value):
    return isinstance(value, str) and bool(value.strip()) \
        and value.strip().lower() not in PLACEHOLDERS


def check_restores(record):
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None or record == {}:
        return {"verdict": "no_restores_record", "errors": [],
                **base,
                "note": "无恢复演练登记≠副本可恢复；"
                        "真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
    errors = []
    _forbidden(record, "record", errors)
    extra = set(record) - TOP_FIELDS
    if extra:
        errors.append("unknown top fields: "
                      + ",".join(sorted(extra)))
    if record.get("restores_id") != RESTORES_ID:
        errors.append(f"restores_id must be {RESTORES_ID}")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("restores record must not claim "
                      "flips_true_number")
    artifact_hash = record.get("artifact_hash")
    if not isinstance(artifact_hash, str) \
            or not HASH_RE.match(artifact_hash):
        errors.append("artifact_hash must be 64 lowercase hex")
    artifact_bytes = record.get("artifact_bytes")
    if not isinstance(artifact_bytes, int) \
            or isinstance(artifact_bytes, bool) \
            or artifact_bytes <= 0:
        errors.append("artifact_bytes must be a positive int")
    archived_at = _ts(record.get("archived_at"),
                      "archived_at", errors)
    archived_by = record.get("archived_by")
    if archived_by not in SEATS:
        errors.append("archived_by must be a known seat")
    interval = record.get("interval_days")
    if not isinstance(interval, int) \
            or isinstance(interval, bool) \
            or not MIN_INTERVAL_DAYS <= interval \
            <= MAX_INTERVAL_DAYS:
        errors.append("interval_days must be an int in "
                      f"{MIN_INTERVAL_DAYS}.."
                      f"{MAX_INTERVAL_DAYS}")
        interval = None
    locations = record.get("copy_locations")
    if not isinstance(locations, list) \
            or len(locations) < 2 \
            or not all(_real(x) for x in locations) \
            or len(set(locations)) != len(locations):
        errors.append("copy_locations must list at least two "
                      "distinct real location ids")
        locations = []
    as_of = _ts(record.get("as_of"), "as_of", errors)
    if archived_at and as_of and archived_at > as_of:
        errors.append("archived_at is after as_of")
    drills = record.get("drills")
    if drills is None:
        drills = []
    if not isinstance(drills, list) \
            or not all(isinstance(d, dict) for d in drills):
        errors.append("drills must be a list of objects")
        drills = []
    last_at = None
    last_success = {}
    latest_result = {}
    prev_success = {}
    for idx, drill in enumerate(drills):
        where = f"drills[{idx}]"
        extra = set(drill) - DRILL_FIELDS
        if extra:
            errors.append(f"{where} unknown fields: "
                          + ",".join(sorted(extra)))
        at = _ts(drill.get("drilled_at"),
                 f"{where}.drilled_at", errors)
        if at and archived_at and at < archived_at:
            errors.append(f"{where}.drilled_at is before "
                          "archived_at")
        if at and as_of and at > as_of:
            errors.append(f"{where}.drilled_at is after as_of "
                          "(future drill)")
        if at and last_at and at <= last_at:
            errors.append(f"{where}.drilled_at must strictly "
                          "increase (drills are chronological)")
        if at:
            last_at = at
        by = drill.get("drilled_by")
        if by not in SEATS:
            errors.append(f"{where}.drilled_by must be a "
                          "known seat")
        elif by == archived_by:
            errors.append(f"{where}.drilled_by is the "
                          "archiver (restore drills need an "
                          "independent seat)")
        source = drill.get("source_location")
        if source not in locations:
            errors.append(f"{where}.source_location is not "
                          "an archived copy location")
        target = drill.get("target_location")
        if not _real(target):
            errors.append(f"{where}.target_location must be "
                          "a real scratch location id")
        elif target == source or target in locations:
            errors.append(f"{where}.target_location must be "
                          "isolated scratch, never an archive "
                          "copy location (a drill must not "
                          "overwrite the archive)")
        if drill.get("contents_opened") is not False:
            errors.append(f"{where}.contents_opened must be "
                          "false (a restore drill must never "
                          "unblind)")
        if drill.get("cleaned_up") is not True:
            errors.append(f"{where}.cleaned_up must be true "
                          "(scratch restore is removed after "
                          "the drill)")
        result = drill.get("result")
        if result not in ("pass", "fail"):
            errors.append(f"{where}.result must be pass/fail")
        elif result == "pass":
            if drill.get("restored_hash") != artifact_hash:
                errors.append(f"{where} claims pass but "
                              "restored_hash does not match "
                              "artifact_hash verbatim")
            if drill.get("restored_bytes") != artifact_bytes:
                errors.append(f"{where} claims pass but "
                              "restored_bytes does not match "
                              "artifact_bytes")
            if drill.get("incident_ref") is not None:
                errors.append(f"{where} pass drill carries an "
                              "incident_ref")
            if at and source in locations:
                if interval and source in prev_success:
                    gap = (at - prev_success[source]).days
                    if gap > interval + GRACE_DAYS:
                        errors.append(
                            f"{where} successful drill gap "
                            f"for {source} is {gap}d, over "
                            f"interval+grace "
                            f"{interval + GRACE_DAYS}d "
                            "(missed drill window)")
                prev_success[source] = at
                last_success[source] = at
        else:
            if not _real(drill.get("incident_ref")):
                errors.append(f"{where} failed drill must "
                              "carry a real incident_ref")
            if drill.get("restored_hash") == artifact_hash \
                    and drill.get("restored_bytes") \
                    == artifact_bytes:
                errors.append(f"{where} claims fail but the "
                              "restored hash/bytes match "
                              "(contradictory drill result)")
        if source in locations:
            latest_result[source] = result
    if record.get("declared_total_drills") is not None \
            and record["declared_total_drills"] != len(drills):
        errors.append("declared_total_drills drifts from "
                      "the derived drill count")
    declared_last = record.get("declared_last_drill_at")
    derived_last = drills[-1].get("drilled_at") if drills \
        else None
    if declared_last is not None \
            and declared_last != derived_last:
        errors.append("declared_last_drill_at drifts from "
                      "the last drill verbatim")
    if record.get("restores_hash") != restores_digest(record):
        errors.append("restores_hash does not recompute "
                      "(record altered after sealing)")
    never = [loc for loc in locations
             if loc not in last_success]
    stale = []
    if interval and as_of:
        bound = datetime.timedelta(days=interval + GRACE_DAYS)
        stale = [loc for loc in locations
                 if loc in last_success
                 and as_of - last_success[loc] > bound]
    failed = [loc for loc in locations
              if latest_result.get(loc) == "fail"]
    if errors:
        verdict = "invalid"
    elif failed:
        verdict = "restores_failed"
    elif never or stale:
        verdict = "restores_incomplete"
    else:
        verdict = "restores_valid"
    return {"verdict": verdict, "drills": len(drills),
            "never_drilled": never, "stale_locations": stale,
            "failed_locations": failed,
            "last_success": {
                loc: dt.isoformat()
                for loc, dt in last_success.items()},
            "errors": errors, **base,
            "note": "恢复演练对版≠已验收≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义副本恢复演练校验（只本地）")
    ap.add_argument("record", nargs="?", help="restores JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_restores_record",
                          "note": "no restores record; "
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
    result = check_restores(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "restores_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
