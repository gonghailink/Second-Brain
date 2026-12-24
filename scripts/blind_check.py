#!/usr/bin/env python3
"""Validate a semantic A/B blind package before scoring/judging. Local only.

Gate position: after seal_check (seal manifest) and before blind_score /
judge_check. seal_check proves the seal package shape; this tool proves
the de-identified package actually handed to the scorer/judge is blind:
exactly labels A and B over the same question set, rows carry only
{qid, top, scores, status?} (identity, gold, mapping and credential
fields anywhere in the package break blinding and are rejected by field
name only, values never echoed), the preparer/collector/seal holder --
who know or could know the mapping -- never score or judge, and no
scored_at/judged_at/unblinded_at may exist yet (a package that was
already scored or unblinded is not a blind package). Same-qid rows
sharing a response_hash across sides, or A/B rows identical on every
question, mean one side was copied, not collected. Rows explicitly
marked status="missing" and short question sets are incomplete, never
silently complete. This tool never scores, never judges, never
unblinds, never reads a seal key, and never flips the true number
(0/68, contrast 0/100): blind_ready only means the package may proceed
to blind_score. Synthetic packages never count.
Exit 0 = blind_ready, 1 = invalid/incomplete/not_prepared/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import json
import math
import re
import sys
from pathlib import Path

LABELS = ("A", "B")
ROW_FIELDS = {"qid", "top", "scores", "status", "response_hash"}
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
IDENTITY_FIELDS = {"source", "engine", "provider", "route", "route_name",
                   "model", "vendor", "identity", "name", "ours",
                   "contrast", "mapping", "a_is", "b_is", "ours_route",
                   "contrast_route", "gold", "gold_id", "answer",
                   "collected_at", "collector_route"}
LEAK_WORDS = ("ours", "contrast", "exa", "bm25", "nemotron")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
REQUIRED = ("sealed_at", "prepared_at", "prepared_by", "collector",
            "seal_holder", "scorer", "labels")
TOP_K = 5


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) \
        and math.isfinite(v)


def _scan(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} credential field forbidden "
                              "(field name only, value not echoed)")
            elif k in IDENTITY_FIELDS:
                errors.append(f"{where}.{k} identity/gold field breaks "
                              "blinding")
            _scan(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _scan(v, f"{where}[{i}]", errors)


def _person(pkg, field, errors):
    v = pkg.get(field)
    if not isinstance(v, str) or not v.strip():
        errors.append(f"{field} must be a non-empty string")
        return None
    return v.strip()


def _ts(pkg, field, errors):
    v = pkg.get(field)
    try:
        parsed = datetime.datetime.fromisoformat(str(v).replace("Z", "+00:00"))
    except (ValueError, TypeError):
        errors.append(f"{field} {v!r} is not ISO datetime")
        return None
    if parsed.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return parsed


def _validate_side(label, rows_in, errors):
    rows, missing = {}, []
    if not isinstance(rows_in, list):
        errors.append(f"labels.{label} must be a list of rows")
        return rows, missing
    for i, row in enumerate(rows_in):
        where = f"labels.{label}[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        extra = sorted(set(row) - ROW_FIELDS)
        if extra:
            errors.append(f"{where} fields {extra} not in blind row "
                          f"whitelist {sorted(ROW_FIELDS)}")
        qid = row.get("qid")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{where}.qid must be a non-empty string")
            continue
        if qid in rows:
            errors.append(f"duplicate {label} qid {qid}")
            continue
        status = row.get("status")
        if status not in (None, "ok", "missing"):
            errors.append(f"{where}.status {status!r} must be ok/missing")
        top = row.get("top")
        if not isinstance(top, list) or len(top) > TOP_K or \
                any(not isinstance(t, str) or not t.strip() for t in top):
            errors.append(f"{where}.top must be a list of <={TOP_K} doc ids")
            top = []
        if len(set(top)) != len(top):
            errors.append(f"{where}.top has duplicates")
        scores = row.get("scores", [])
        if not isinstance(scores, list) or len(scores) != len(top) or \
                any(not _is_number(s) for s in scores):
            errors.append(f"{where}.scores must be finite numbers "
                          "matching top length")
            scores = []
        if any(scores[j] < scores[j + 1] for j in range(len(scores) - 1)):
            errors.append(f"{where}.scores not non-increasing: "
                          "top is not in ranked order")
        if status == "missing":
            if top:
                errors.append(f"{where} marked missing but top non-empty")
            missing.append(qid)
        elif not top:
            errors.append(f"{where}.top empty but not marked missing")
        h = row.get("response_hash")
        if h is not None and (not isinstance(h, str) or not HASH_RE.match(h)):
            errors.append(f"{where}.response_hash must be 64-char "
                          "lowercase sha256 hex")
        rows[qid] = {"top": list(top), "scores": list(scores),
                     "status": status, "response_hash": h}
    return rows, missing


def validate(pkg, expected=100):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100"}
    if not isinstance(pkg, dict) or not pkg:
        return {**base, "verdict": "not_prepared",
                "errors": ["no blind package record"],
                "note": "not_prepared != blind_ready; true number unchanged"}
    _scan(pkg, "package", errors)
    if pkg.get("price") is not None:
        errors.append("price must be null")
    if pkg.get("synthetic") is True:
        return {**base, "verdict": "synthetic_not_counted", "errors": errors,
                "note": "synthetic blind package never counts"}
    for field in REQUIRED:
        if field not in pkg:
            errors.append(f"missing required field {field}")
    for field in ("scored_at", "judged_at", "unblinded_at", "opened_at"):
        if pkg.get(field) is not None:
            errors.append(f"{field} already set: package is not blind "
                          "any more, re-seal a fresh package")
    sealed_at = _ts(pkg, "sealed_at", errors) if "sealed_at" in pkg else None
    prepared_at = _ts(pkg, "prepared_at", errors) \
        if "prepared_at" in pkg else None
    if sealed_at and prepared_at and prepared_at < sealed_at:
        errors.append("prepared_at before sealed_at: blind package "
                      "cannot precede the seal")
    people = {f: _person(pkg, f, errors)
              for f in ("prepared_by", "collector", "seal_holder", "scorer")}
    judge = pkg.get("judge")
    if judge is not None:
        if not isinstance(judge, str) or not judge.strip():
            errors.append("judge must be a non-empty string when present")
            judge = None
        else:
            judge = judge.strip()
    knowers = {k: v for k, v in people.items()
               if k != "scorer" and v}
    for role, person in knowers.items():
        if people["scorer"] and person == people["scorer"]:
            errors.append(f"{role} must differ from scorer "
                          "(knows or could know the mapping)")
        if judge and person == judge:
            errors.append(f"{role} must differ from judge "
                          "(knows or could know the mapping)")
    if people["scorer"] and judge and people["scorer"] == judge:
        errors.append("scorer must differ from judge")
    pkg_id = pkg.get("package_id")
    if pkg_id is not None and isinstance(pkg_id, str):
        leaked = [w for w in LEAK_WORDS if w in pkg_id.lower()]
        if leaked:
            errors.append(f"package_id {pkg_id!r} leaks route identity "
                          f"{leaked}")
    labels = pkg.get("labels")
    sides, missing = {}, {}
    if not isinstance(labels, dict) or set(labels) != set(LABELS):
        errors.append("labels must have exactly A and B")
        labels = labels if isinstance(labels, dict) else {}
    for label in LABELS:
        sides[label], missing[label] = _validate_side(
            label, labels.get(label), errors)
    a_qids, b_qids = set(sides["A"]), set(sides["B"])
    if a_qids != b_qids:
        errors.append(f"A/B question sets differ: only_a="
                      f"{sorted(a_qids - b_qids)[:5]} only_b="
                      f"{sorted(b_qids - a_qids)[:5]}")
    shared = a_qids & b_qids
    same_hash = sorted(q for q in shared
                       if sides["A"][q]["response_hash"]
                       and sides["A"][q]["response_hash"]
                       == sides["B"][q]["response_hash"])
    if same_hash:
        errors.append(f"same response_hash both sides on {same_hash[:5]}: "
                      "one raw response cannot be both routes")
    identical = [q for q in shared
                 if sides["A"][q]["top"] == sides["B"][q]["top"]
                 and sides["A"][q]["scores"] == sides["B"][q]["scores"]
                 and sides["A"][q]["top"]]
    if shared and len(identical) == len(shared):
        errors.append("A and B rows identical on every question: "
                      "one side was copied, not collected")
    incomplete = []
    if expected is not None and len(shared) < expected:
        incomplete.append(f"questions {len(shared)}/{expected}")
    for label in LABELS:
        if missing[label]:
            incomplete.append(f"{label} missing rows {sorted(missing[label])}")
    if errors:
        verdict = "invalid"
    elif incomplete:
        verdict = "incomplete"
    else:
        verdict = "blind_ready"
    return {**base, "verdict": verdict, "errors": errors,
            "incomplete": incomplete, "questions": len(shared),
            "expected": expected,
            "missing": {k: sorted(v) for k, v in missing.items()},
            "identical_rows": len(identical),
            "note": "blind_ready != scored != judged != unblinded != "
                    "pass; true number unchanged"}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("package", nargs="?",
                    help="blind package JSON; omit for current-state smoke")
    ap.add_argument("--expected", type=int, default=100,
                    help="expected questions per side (default 100)")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)
    if not args.package:
        print(f"not_prepared contrast=0/100 true=0/68")
        return 1
    try:
        pkg = json.loads(Path(args.package).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(f"UNREADABLE {exc}", file=sys.stderr)
        return 2
    report = validate(pkg, expected=args.expected)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"{report['verdict'].upper()} questions="
              f"{report.get('questions')}/{args.expected} "
              f"errors={len(report['errors'])} true=0/68")
        for e in report["errors"]:
            print(f"  ERROR {e}")
        for e in report.get("incomplete", []):
            print(f"  INCOMPLETE {e}")
    return 0 if report["verdict"] == "blind_ready" else 1


if __name__ == "__main__":
    sys.exit(main())
