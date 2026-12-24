#!/usr/bin/env python3
"""Validate the mismatch case register. Local only.

Distinct from neighbours: verify_check records independent
verification events and reports a latest mismatch, align_check
judges per-question level/version mismatches, blocker_check
tracks stage blockers. This tool validates the case register
for mismatches themselves -- every mismatch that surfaces in
semantic_contrast100 (hash, count, level, version, identity,
score or bytes) is opened as a case with a named owner, and
is only closed with evidence by a seat other than the owner.
A case is never silently dropped: open/triaged cases make
the verdict mismatch_open, an open case older than
max_open_days (default 30) is mismatch_stale, critical cases
can never be waived nor closed as explained_benign, waiving
is chair-only with a real reason, and a resolved case needs
a disposition, a real resolution, an evidence hash and a
resolver independent of the owner. Expected and observed
must actually differ (a case whose two sides agree is not a
mismatch), hash cases carry both hashes verbatim differing,
and replaying the identical case is an error. Declared
total/open/resolved/waived/critical_open counts match the
derived counts verbatim. Optional verify cross-check: every
unresolved verify mismatch must be referenced by a case
source_ref, and no case referencing a still-unresolved
verify mismatch may claim resolved. Absent register is
honest no_mismatch_record, which is not evidence there was
no mismatch. This tool never resolves anything and never
flips the number: flips_true_number is always False, true
number still 0/68, contrast 0/100. Synthetic never counts.
Exit 0 = mismatch valid (all cases closed), 1 = invalid/
open/stale/no_mismatch_record/synthetic, 2 = unreadable.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ledger_check import ITEM
from transfer_check import SEATS
from verify_check import check_verify

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
CASE_ID_RE = re.compile(r"^semantic-mismatch-([1-9][0-9]*)$")
VERIFY_ID_RE = re.compile(r"^semantic-verify-([1-9][0-9]*)$")
CATEGORIES = {"hash", "count", "level", "version", "identity",
              "score", "bytes"}
SEVERITIES = {"critical", "major", "minor"}
STATUSES = {"open", "triaged", "resolved", "waived"}
DISPOSITIONS = {"corrected", "rerun_match", "explained_benign",
                "superseded"}
CHAIR = "deeprhys-chair"
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "contents", "plaintext"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_OPEN_DAYS = 30


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (no key "
                              "content/credentials/contents)")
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


def check_mismatch(record, verify_record=None, as_of=None,
                   max_open_days=DEFAULT_MAX_OPEN_DAYS):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_mismatch_record", "errors": [], **base,
                "note": "无不一致案件登记≠没有不一致；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "errors": [], **base}
    if not isinstance(max_open_days, (int, float)) \
            or isinstance(max_open_days, bool) \
            or max_open_days <= 0:
        errors.append("max_open_days must be a positive number")
        max_open_days = DEFAULT_MAX_OPEN_DAYS
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("mismatch record must not claim "
                      "flips_true_number")
    cases = record.get("cases")
    if not isinstance(cases, list) or not cases:
        errors.append("cases must be a non-empty list")
        cases = cases if isinstance(cases, list) else []
    seen_ids = set()
    seen_replay = set()
    counts = {"open": 0, "triaged": 0, "resolved": 0, "waived": 0}
    critical_open = 0
    open_ids = []
    stale = []
    by_source_ref = {}
    for i, case in enumerate(cases):
        where = f"cases[{i}]"
        if not isinstance(case, dict):
            errors.append(f"{where} must be an object")
            continue
        cid = case.get("mismatch_id")
        if not isinstance(cid, str) or not CASE_ID_RE.match(cid):
            errors.append(f"{where}.mismatch_id must be "
                          "semantic-mismatch-<n>")
        elif cid in seen_ids:
            errors.append(f"{where}.mismatch_id duplicate {cid}")
        else:
            seen_ids.add(cid)
        category = case.get("category")
        if category not in CATEGORIES:
            errors.append(f"{where}.category must be one of "
                          f"{sorted(CATEGORIES)}")
        if not _real_text(case.get("subject")):
            errors.append(f"{where}.subject must be real text")
        expected = case.get("expected")
        observed = case.get("observed")
        if not _real_text(expected):
            errors.append(f"{where}.expected must be real text")
        if not _real_text(observed):
            errors.append(f"{where}.observed must be real text")
        if _real_text(expected) and _real_text(observed) \
                and expected.strip() == observed.strip():
            errors.append(f"{where} expected == observed "
                          "(not a mismatch)")
        if category == "hash":
            eh = _hash(case.get("expected_hash"),
                       f"{where}.expected_hash", errors)
            oh = _hash(case.get("observed_hash"),
                       f"{where}.observed_hash", errors)
            if eh and oh and eh == oh:
                errors.append(f"{where} hash case but hashes equal")
        severity = case.get("severity")
        if severity not in SEVERITIES:
            errors.append(f"{where}.severity must be one of "
                          f"{sorted(SEVERITIES)}")
        status = case.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{sorted(STATUSES)}")
        else:
            counts[status] += 1
        reporter = case.get("reporter")
        if reporter not in SEATS:
            errors.append(f"{where}.reporter must be a known seat")
        owner = case.get("owner")
        if owner not in SEATS:
            errors.append(f"{where}.owner must be a known seat")
        source_ref = case.get("source_ref")
        if source_ref is not None:
            if not isinstance(source_ref, str) \
                    or not VERIFY_ID_RE.match(source_ref):
                errors.append(f"{where}.source_ref must be "
                              "semantic-verify-<n> or null")
            else:
                by_source_ref.setdefault(source_ref, []).append(case)
        opened_at = _ts(case.get("opened_at"),
                        f"{where}.opened_at", errors)
        if opened_at and as_of_dt and opened_at > as_of_dt:
            errors.append(f"{where}.opened_at is after as_of (future)")
        replay = (category, case.get("subject"),
                  expected, observed)
        if replay in seen_replay:
            errors.append(f"{where} identical mismatch case replayed")
        seen_replay.add(replay)
        if status in ("open", "triaged"):
            open_ids.append(cid)
            if severity == "critical":
                critical_open += 1
            for field in ("resolved_at", "resolution",
                          "evidence_hash", "resolved_by",
                          "disposition", "waived_at", "waived_by",
                          "waive_reason"):
                if case.get(field) is not None:
                    errors.append(f"{where} {status} carries {field}")
            if status == "triaged":
                if not _real_text(case.get("triage_note")):
                    errors.append(f"{where}.triage_note must be "
                                  "real text")
                triaged_at = _ts(case.get("triaged_at"),
                                 f"{where}.triaged_at", errors)
                if triaged_at and opened_at \
                        and triaged_at < opened_at:
                    errors.append(f"{where}.triaged_at before opened_at")
            if as_of_dt and opened_at and as_of_dt - opened_at \
                    > datetime.timedelta(days=max_open_days):
                stale.append(cid)
        elif status == "resolved":
            disposition = case.get("disposition")
            if disposition not in DISPOSITIONS:
                errors.append(f"{where}.disposition must be one of "
                              f"{sorted(DISPOSITIONS)}")
            if severity == "critical" \
                    and disposition == "explained_benign":
                errors.append(f"{where} critical mismatch never "
                              "closed as explained_benign")
            if not _real_text(case.get("resolution")):
                errors.append(f"{where}.resolution must be real text")
            _hash(case.get("evidence_hash"),
                  f"{where}.evidence_hash", errors)
            resolved_by = case.get("resolved_by")
            if resolved_by not in SEATS:
                errors.append(f"{where}.resolved_by must be a "
                              "known seat")
            elif resolved_by == owner:
                errors.append(f"{where} resolved by owner "
                              "(not independent)")
            resolved_at = _ts(case.get("resolved_at"),
                              f"{where}.resolved_at", errors)
            if resolved_at and opened_at \
                    and resolved_at <= opened_at:
                errors.append(f"{where}.resolved_at must be after "
                              "opened_at")
            if resolved_at and as_of_dt and resolved_at > as_of_dt:
                errors.append(f"{where}.resolved_at is after as_of "
                              "(future)")
        elif status == "waived":
            if severity == "critical":
                errors.append(f"{where} critical mismatch never waived")
            if case.get("waived_by") != CHAIR:
                errors.append(f"{where} waived only by {CHAIR}")
            if not _real_text(case.get("waive_reason")):
                errors.append(f"{where}.waive_reason must be real text")
            waived_at = _ts(case.get("waived_at"),
                            f"{where}.waived_at", errors)
            if waived_at and opened_at and waived_at <= opened_at:
                errors.append(f"{where}.waived_at must be after "
                              "opened_at")
    for field, derived in (("declared_total", len(cases)),
                           ("declared_open",
                            counts["open"] + counts["triaged"]),
                           ("declared_resolved", counts["resolved"]),
                           ("declared_waived", counts["waived"]),
                           ("declared_critical_open", critical_open)):
        if field in record and record[field] != derived:
            errors.append(f"{field} {record[field]!r} != derived "
                          f"{derived}")
    if verify_record is not None:
        vres = check_verify(verify_record, as_of=as_of)
        if vres["verdict"] == "invalid":
            errors.append("verify cross-check record is invalid")
        for vid in vres.get("unresolved_mismatch", []):
            linked = by_source_ref.get(vid, [])
            if not linked:
                errors.append(f"verify mismatch {vid} has no "
                              "mismatch case (source_ref)")
            for case in linked:
                if case.get("status") == "resolved":
                    errors.append(f"case {case.get('mismatch_id')} "
                                  f"resolved but verify {vid} still "
                                  "unresolved mismatch")
    if errors:
        verdict = "invalid"
    elif stale:
        verdict = "mismatch_stale"
    elif open_ids:
        verdict = "mismatch_open"
    else:
        verdict = "mismatch_valid"
    return {"verdict": verdict, "errors": errors, **base,
            "cases": len(cases), "counts": counts,
            "critical_open": critical_open,
            "open_cases": sorted(x for x in open_ids if x),
            "stale_open": sorted(x for x in stale if x)}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义不一致案件登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="mismatch JSON")
    ap.add_argument("--verify", help="verify record JSON to "
                                     "cross-check")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp; later cases future, "
                         "old open cases stale")
    ap.add_argument("--max-open-days", type=int,
                    default=DEFAULT_MAX_OPEN_DAYS)
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_mismatch_record",
                          "cases": 0,
                          "note": "no mismatch record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
        verify = None
        if args.verify:
            verify = json.loads(Path(args.verify).read_text(
                encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)}, ensure_ascii=False))
        return 2
    result = check_mismatch(record, verify_record=verify,
                            as_of=args.as_of,
                            max_open_days=args.max_open_days)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "mismatch_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
