#!/usr/bin/env python3
"""Validate semantic candidate collection files. Local only, no network.

Evidence format (CANDIDATE-PLAN 2026-12-24): one row per question
{qid, top[<=5], scores[], collected_at, route, response_hash,
 status?, retries?, synthetic?} for ours-100.jsonl / contrast-100.jsonl.
Rules: retries capped at 2, then the row must be explicitly marked
status="missing" (never fabricated); synthetic rows never count;
credential fields are rejected outright; with --blind, identity fields
are rejected and route may only be A/B (sealed stage). Completeness is
checked against --registry (registry68.json ids) or --expected N.
A complete valid file only means candidates were collected in format;
it does not score, unblind, pass, or flip the true number (0/68).
Exit 0 = complete+valid, 1 = errors/incomplete, 2 = unreadable input.
"""
import argparse
import datetime
import json
import math
import re
import sys
from pathlib import Path

ROUTES = {"A", "B", "C", "ours", "contrast"}
BLIND_ROUTES = {"A", "B"}
IDENTITY_FIELDS = {"engine", "provider", "route_name", "model", "vendor",
                   "identity", "name", "source"}
CREDENTIAL_FIELDS = {"api_key", "apikey", "token", "secret", "password",
                     "authorization", "key"}
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
MAX_RETRIES = 2
TOP_K = 5


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def validate(rows, expected_qids=None, blind=False):
    errors, warnings = [], []
    if not isinstance(rows, list):
        return {"verdict": "invalid", "errors": ["rows must be a list"],
                "warnings": [], "collected": 0, "missing": [], "synthetic": 0}
    seen, collected, missing_marked, synthetic = {}, 0, [], 0
    for i, row in enumerate(rows):
        where = f"rows[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        bad_cred = CREDENTIAL_FIELDS & set(row)
        if bad_cred:
            errors.append(f"{where} credential fields forbidden: {sorted(bad_cred)}")
        if row.get("synthetic") is True:
            synthetic += 1
            continue
        if blind:
            bad_id = IDENTITY_FIELDS & set(row)
            if bad_id:
                errors.append(f"{where} identity fields leak blind: {sorted(bad_id)}")
        qid = row.get("qid")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{where}.qid must be a non-empty string")
            continue
        qid = qid.strip()
        if qid in seen:
            errors.append(f"duplicate qid {qid}")
            continue
        seen[qid] = row
        route = row.get("route")
        allowed = BLIND_ROUTES if blind else ROUTES
        if route not in allowed:
            errors.append(f"{where}.route {route!r} not in {sorted(allowed)}")
        retries = row.get("retries", 0)
        if not isinstance(retries, int) or isinstance(retries, bool) \
                or not 0 <= retries <= MAX_RETRIES:
            errors.append(f"{where}.retries must be int 0..{MAX_RETRIES}")
            retries = 0
        status = row.get("status", "collected")
        if status not in ("collected", "missing"):
            errors.append(f"{where}.status {status!r} must be collected|missing")
            continue
        top, scores = row.get("top"), row.get("scores")
        if status == "missing":
            if retries != MAX_RETRIES:
                errors.append(f"{where} missing before retry cap {MAX_RETRIES} exhausted")
            if top not in ([], None) or scores not in ([], None):
                errors.append(f"{where} missing row must carry empty top/scores")
            missing_marked.append(qid)
            continue
        if not isinstance(top, list) or not 1 <= len(top) <= TOP_K:
            errors.append(f"{where}.top must be a list of 1..{TOP_K} doc ids")
            top = top if isinstance(top, list) else []
        if any(not isinstance(t, str) or not t.strip() for t in top):
            errors.append(f"{where}.top entries must be non-empty strings")
        if len(set(top)) != len(top):
            errors.append(f"{where}.top has duplicate doc ids")
        if not isinstance(scores, list) or len(scores) != len(top) \
                or any(not _is_number(s) for s in scores):
            errors.append(f"{where}.scores must be finite numbers, same length as top")
        elif any(scores[j] < scores[j + 1] - 1e-9 for j in range(len(scores) - 1)):
            errors.append(f"{where}.scores must be non-increasing (rank order)")
        ts = row.get("collected_at")
        try:
            parsed = datetime.datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                errors.append(f"{where}.collected_at must carry a timezone")
        except (ValueError, TypeError):
            errors.append(f"{where}.collected_at {ts!r} is not ISO datetime")
        h = row.get("response_hash")
        if not isinstance(h, str) or not HASH_RE.match(h):
            errors.append(f"{where}.response_hash must be 64-char lowercase sha256 hex")
        collected += 1
    absent = []
    if expected_qids is not None:
        absent = [q for q in expected_qids if q not in seen]
        extra = [q for q in seen if q not in set(expected_qids)]
        if extra:
            errors.append(f"qids not in registry: {extra}")
    if errors:
        verdict = "invalid"
    elif synthetic and not seen:
        verdict = "synthetic_not_counted"
    elif absent or missing_marked:
        verdict = "incomplete"
    else:
        verdict = "complete"
    return {"verdict": verdict, "errors": errors, "warnings": warnings,
            "collected": collected, "missing_marked": missing_marked,
            "absent": absent, "synthetic": synthetic,
            "expected": len(expected_qids) if expected_qids is not None else None,
            "note": "format-complete != scored != unblinded != pass; true number unchanged"}


def load_rows(path):
    text = Path(path).read_text(encoding="utf-8")
    stripped = text.strip()
    if not stripped:
        return []
    try:
        data = json.loads(stripped)
    except json.JSONDecodeError:
        return [json.loads(line) for line in stripped.splitlines() if line.strip()]
    if isinstance(data, dict):
        if "qid" in data:  # single-line JSONL
            return [data]
        for key in ("rows", "candidates", "items"):
            if isinstance(data.get(key), list):
                return data[key]
        raise ValueError("object input needs rows/candidates/items list")
    return data


def registry_qids(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return [q["id"] for q in data["questions"]]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("file")
    ap.add_argument("--registry", help="registry68.json to check completeness against")
    ap.add_argument("--expected", type=int, help="expected question count (no qid list)")
    ap.add_argument("--blind", action="store_true", help="sealed stage: route A/B only")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    try:
        rows = load_rows(args.file)
        expected = registry_qids(args.registry) if args.registry else None
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"UNREADABLE {exc}", file=sys.stderr)
        return 2
    report = validate(rows, expected, blind=args.blind)
    if args.expected is not None and expected is None \
            and report["collected"] + len(report["missing_marked"]) < args.expected \
            and report["verdict"] == "complete":
        report["verdict"] = "incomplete"
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"{report['verdict'].upper()} collected={report['collected']} "
              f"missing_marked={len(report['missing_marked'])} "
              f"absent={len(report['absent'])} synthetic={report['synthetic']} "
              f"errors={len(report['errors'])}")
        for e in report["errors"]:
            print(f"  ERROR {e}")
    return 0 if report["verdict"] == "complete" else 1


if __name__ == "__main__":
    sys.exit(main())
