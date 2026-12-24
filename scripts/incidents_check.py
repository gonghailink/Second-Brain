#!/usr/bin/env python3
"""Validate the incident registry for semantic contrast. Local only.

Distinct from neighbours: blocker_check holds stage gates that
have not moved, appeal_check disputes a verdict, audit_check
reviews records, restores_check/archive_verify_check merely
carry an incident_ref on a failed drill/round. This tool
validates the incident registry itself for
semantic_contrast100: what actually went wrong (seal breach,
early unblind, data leak, collection/scoring/archive/identity
failure), who reported and owns it, whether it is open,
contained or resolved, and what root cause and corrective
action closed it -- so an incident is a named, owned, dated
fact, never quietly dropped, and "healthy" is never claimed
while a critical incident is still open.

Rules: incident ids are semantic-incident-<n>, unique, titles
unique and real; category and affected stage are real values;
seal_breach / early_unblind can never be filed as low/medium
severity. Timeline is detected <= contained <= resolved, all
timezone-carrying, none after as_of. An open incident carries
no containment/resolution fields; a contained one needs
contained_at and a real containment note and no resolution
fields; a resolved one needs resolved_at after detected_at, a
real root_cause and corrective_action, an evidence hash, and
a resolver different from the reporter (no self-closing your
own incident). Critical/high incidents must pass through
containment before resolution. Declared counts, if given,
must match derived counts verbatim; incidents_hash, if given,
must recompute from the canonical JSON of the incident list
(no silent edits). With as_of given, open/contained incidents
older than max_open_days (default 14) are reported stale_ids
-- reported, never silently aged away. Absent/empty registry
is honest no_incidents_record, which is not evidence that
nothing went wrong. This tool never opens, contains or
resolves an incident and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100, price=null. Synthetic never counts.
Exit 0 = registry valid, 1 = invalid/no_incidents_record/
synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import OWNERS
from history_check import STAGES
from ledger_check import ITEM

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
INCIDENT_ID_RE = re.compile(r"^semantic-incident-[1-9][0-9]*$")
CATEGORIES = ("seal_breach", "early_unblind", "data_leak",
              "collection_failure", "scoring_error",
              "archive_mismatch", "identity_mismatch",
              "external_outage", "process_error")
SEVERE_CATEGORIES = {"seal_breach", "early_unblind"}
SEVERITIES = ("critical", "high", "medium", "low")
STATUSES = ("open", "contained", "resolved")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
DEFAULT_MAX_OPEN_DAYS = 14
RESOLUTION_FIELDS = ("resolved_at", "root_cause",
                     "corrective_action", "evidence_hash",
                     "resolved_by")
CONTAINMENT_FIELDS = ("contained_at", "containment")


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials)")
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


def _real(value):
    return isinstance(value, str) and bool(value.strip()) \
        and value.strip().lower() not in PLACEHOLDERS


def incidents_hash(incidents):
    canonical = json.dumps(incidents, ensure_ascii=False,
                           sort_keys=True,
                           separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def check_incidents(record, as_of=None,
                    max_open_days=DEFAULT_MAX_OPEN_DAYS):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "no_incidents_record", "incidents": 0,
                "open": 0, "healthy": None, "errors": [], **base,
                "note": "无事故登记≠没出过事；真数仍 0/68。"}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "incidents": 0, "open": 0,
                "healthy": None,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted",
                "incidents": 0, "open": 0, "healthy": None,
                "errors": [], **base}
    if not isinstance(max_open_days, (int, float)) \
            or isinstance(max_open_days, bool) \
            or max_open_days <= 0:
        errors.append("max_open_days must be a positive number")
        max_open_days = DEFAULT_MAX_OPEN_DAYS
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("flips_true_number") is True:
        errors.append("incident registry must not claim "
                      "flips_true_number")
    incidents = record.get("incidents")
    if incidents is None or incidents == []:
        if errors:
            return {"verdict": "invalid", "incidents": 0,
                    "open": 0, "healthy": None,
                    "errors": errors, **base}
        return {"verdict": "no_incidents_record", "incidents": 0,
                "open": 0, "healthy": None, "errors": [], **base,
                "note": "事故登记为空≠没出过事；真数仍 0/68。"}
    if not isinstance(incidents, list) \
            or not all(isinstance(i, dict) for i in incidents):
        errors.append("incidents must be a list of objects")
        return {"verdict": "invalid", "incidents": 0, "open": 0,
                "healthy": None, "errors": errors, **base}
    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of, "as_of", errors)
    seen_ids, titles = set(), set()
    for idx, inc in enumerate(incidents):
        where = f"incidents[{idx}]"
        iid = inc.get("incident_id")
        if not isinstance(iid, str) \
                or not INCIDENT_ID_RE.match(iid):
            errors.append(f"{where}.incident_id must be "
                          "semantic-incident-<n>")
        elif iid in seen_ids:
            errors.append(f"{where}.incident_id duplicates an "
                          "earlier incident")
        else:
            seen_ids.add(iid)
        title = inc.get("title")
        if not _real(title):
            errors.append(f"{where}.title must be a real "
                          "non-placeholder string")
        elif title in titles:
            errors.append(f"{where}.title duplicates an earlier "
                          "incident (same incident recounted)")
        else:
            titles.add(title)
        category = inc.get("category")
        if category not in CATEGORIES:
            errors.append(f"{where}.category must be one of "
                          + "/".join(CATEGORIES))
        severity = inc.get("severity")
        if severity not in SEVERITIES:
            errors.append(f"{where}.severity must be one of "
                          + "/".join(SEVERITIES))
        elif category in SEVERE_CATEGORIES \
                and severity in ("medium", "low"):
            errors.append(f"{where} is {category}; severity "
                          "must be critical/high (a seal or "
                          "blind breach is never minor)")
        status = inc.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          + "/".join(STATUSES))
        if inc.get("stage") not in STAGES:
            errors.append(f"{where}.stage must be one of "
                          + "/".join(STAGES))
        for field in ("reported_by", "owner_seat"):
            if inc.get(field) not in OWNERS:
                errors.append(f"{where}.{field} must be one of "
                              + "/".join(OWNERS))
        if not _real(inc.get("description")):
            errors.append(f"{where}.description must be a real "
                          "non-placeholder string")
        detected = _ts(inc.get("detected_at"),
                       f"{where}.detected_at", errors)
        if detected and as_of_dt and detected > as_of_dt:
            errors.append(f"{where}.detected_at is after as_of "
                          "(future incident)")
        contained = None
        if inc.get("contained_at") is not None:
            contained = _ts(inc.get("contained_at"),
                            f"{where}.contained_at", errors)
            if detected and contained and contained < detected:
                errors.append(f"{where}.contained_at is before "
                              "detected_at")
            if contained and as_of_dt and contained > as_of_dt:
                errors.append(f"{where}.contained_at is after "
                              "as_of")
        if status == "open":
            carried = [f for f in CONTAINMENT_FIELDS
                       + RESOLUTION_FIELDS
                       if inc.get(f) is not None]
            if carried:
                errors.append(f"{where} is open but carries "
                              + ",".join(carried))
        elif status == "contained":
            if contained is None:
                errors.append(f"{where} is contained but has no "
                              "contained_at")
            if not _real(inc.get("containment")):
                errors.append(f"{where}.containment must be a "
                              "real non-placeholder string")
            carried = [f for f in RESOLUTION_FIELDS
                       if inc.get(f) is not None]
            if carried:
                errors.append(f"{where} is contained but "
                              "carries " + ",".join(carried))
        elif status == "resolved":
            if severity in ("critical", "high") \
                    and (contained is None
                         or not _real(inc.get("containment"))):
                errors.append(f"{where} is {severity} and "
                              "resolved without containment "
                              "first (contain, then resolve)")
            resolved = _ts(inc.get("resolved_at"),
                           f"{where}.resolved_at", errors)
            if detected and resolved and resolved <= detected:
                errors.append(f"{where}.resolved_at must be "
                              "strictly after detected_at")
            if contained and resolved and resolved < contained:
                errors.append(f"{where}.resolved_at is before "
                              "contained_at")
            if resolved and as_of_dt and resolved > as_of_dt:
                errors.append(f"{where}.resolved_at is after "
                              "as_of (future resolution)")
            for field in ("root_cause", "corrective_action"):
                if not _real(inc.get(field)):
                    errors.append(f"{where}.{field} must be a "
                                  "real non-placeholder string "
                                  "(no closing without cause "
                                  "and correction)")
            evidence = inc.get("evidence_hash")
            if not isinstance(evidence, str) \
                    or not HASH_RE.match(evidence):
                errors.append(f"{where}.evidence_hash must be "
                              "64-char lowercase sha256 hex")
            resolver = inc.get("resolved_by")
            if resolver not in OWNERS:
                errors.append(f"{where}.resolved_by must be one "
                              "of " + "/".join(OWNERS))
            elif resolver == inc.get("reported_by"):
                errors.append(f"{where}.resolved_by equals "
                              "reported_by (no self-closing "
                              "your own incident)")
        if inc.get("synthetic") is True:
            errors.append(f"{where} is synthetic; never counts")
    open_inc = [i for i in incidents if i.get("status") == "open"]
    contained_inc = [i for i in incidents
                     if i.get("status") == "contained"]
    resolved_inc = [i for i in incidents
                    if i.get("status") == "resolved"]
    critical_unresolved = [
        i for i in open_inc + contained_inc
        if i.get("severity") == "critical"]
    for field, derived in (
            ("declared_total", len(incidents)),
            ("declared_open", len(open_inc)),
            ("declared_contained", len(contained_inc)),
            ("declared_resolved", len(resolved_inc)),
            ("declared_critical_unresolved",
             len(critical_unresolved))):
        if record.get(field) is not None \
                and record.get(field) != derived:
            errors.append(f"{field} differs from the derived "
                          "count (declared counts must match "
                          "the registry verbatim; hiding an "
                          "incident breaks the count)")
    declared_hash = record.get("incidents_hash")
    if declared_hash is not None \
            and declared_hash != incidents_hash(incidents):
        errors.append("incidents_hash does not recompute from "
                      "the incident list (silent edit)")
    stale_ids = []
    if as_of_dt:
        for inc in open_inc + contained_inc:
            detected = _ts(inc.get("detected_at"),
                           "detected_at", [])
            if detected and (as_of_dt - detected).days \
                    > max_open_days:
                stale_ids.append(inc.get("incident_id"))
    healthy = not critical_unresolved
    if record.get("healthy") is True and not healthy:
        errors.append("record claims healthy while critical "
                      "incidents are unresolved")
    verdict = "invalid" if errors else "incidents_valid"
    return {"verdict": verdict, "incidents": len(incidents),
            "open": len(open_inc),
            "contained": len(contained_inc),
            "resolved": len(resolved_inc),
            "critical_unresolved": len(critical_unresolved),
            "healthy": healthy,
            "unresolved_ids": [i.get("incident_id")
                               for i in open_inc + contained_inc],
            "stale_ids": stale_ids,
            "max_open_days": max_open_days,
            "errors": errors, **base,
            "note": "事故登记校验有效≠事故已解≠已翻数；"
                    "真数仍报 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义事故登记册校验（只本地）")
    ap.add_argument("record", nargs="?", help="incidents JSON")
    ap.add_argument("--as-of", dest="as_of",
                    help="ISO timestamp for future/stale checks")
    ap.add_argument("--max-open-days", type=float,
                    default=DEFAULT_MAX_OPEN_DAYS,
                    help="unresolved-incident stale bound in days")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_incidents_record",
                          "note": "no incidents record; "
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
    result = check_incidents(record, as_of=args.as_of,
                             max_open_days=args.max_open_days)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "incidents_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
