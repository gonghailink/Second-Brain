#!/usr/bin/env python3
"""Validate a semantic contrast judgement dossier. Local only.

Discipline (judge roles frozen 2026-12-24): collector, judge and
seal holder are three distinct seats; a backup judge may judge only
with a recorded reason and never replaces the seal holder. Judging
happens blind (labels A/B only, identity fields rejected), after
sealing and before unblinding -- post-unblind judging is invalid
because the judge would know which side is ours. Each row judges
one question's top1 for one label: level L0-L5 (hit = L1/L2/L3,
per align_check), or a refusal row with false_accept bool.
Non-exact hits (L2/L3) and false accepts need a rationale.
Pending rows make the dossier incomplete, never a pass; hit
counts are recomputed, claims that disagree are invalid.
This tool never judges, never unblinds, never flips the true
number (0/68): judge_ready only means the dossier may proceed
to unblind_check. Synthetic records never count.
Exit 0 = judge_ready, 1 = invalid/incomplete/not_judged/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import json
import sys
from pathlib import Path

FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}
IDENTITY_FIELDS = {"source", "engine", "provider", "route",
                   "route_name", "model", "vendor", "identity",
                   "ours", "contrast", "mapping"}
LEVELS = {"L0", "L1", "L2", "L3", "L4", "L5"}
HIT_LEVELS = {"L1", "L2", "L3"}
REQUIRED = ("judge", "collector", "seal_holder", "judged_at",
            "sealed_at", "rows")


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden field "
                              "(name only, value never echoed)")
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


def _name(record, field, errors):
    v = record.get(field)
    if not isinstance(v, str) or not v.strip():
        errors.append(f"{field} must be a non-empty string")
        return None
    return v.strip()


def check_judge(record, expected_questions=None):
    errors = []
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"],
                "flips_true_number": False}
    _forbidden(record, "record", errors)
    for field in REQUIRED:
        if field not in record:
            errors.append(f"missing required field {field}")
    if record.get("price") is not None:
        errors.append("price must be null")
    judge = _name(record, "judge", errors)
    collector = _name(record, "collector", errors)
    seal_holder = _name(record, "seal_holder", errors)
    seats = [s for s in (judge, collector, seal_holder) if s]
    if len(seats) == 3 and len(set(seats)) != 3:
        errors.append("judge/collector/seal_holder must be three "
                      "distinct seats")
    backup = record.get("backup_judge")
    if backup is not None:
        if not isinstance(backup, str) or not backup.strip():
            errors.append("backup_judge must be a non-empty string")
            backup = None
        else:
            backup = backup.strip()
            if backup in seats:
                errors.append("backup_judge must differ from "
                              "judge/collector/seal_holder")
            reason = record.get("backup_reason")
            if not isinstance(reason, str) or not reason.strip():
                errors.append("backup_reason required when a "
                              "backup judge is named")
    judged_at = _ts(record.get("judged_at"), "judged_at", errors)
    sealed_at = _ts(record.get("sealed_at"), "sealed_at", errors)
    if judged_at and sealed_at and judged_at <= sealed_at:
        errors.append("judged_at must be after sealed_at "
                      "(judge the sealed set, not a draft)")
    if record.get("unblinded_at") is not None:
        unblinded_at = _ts(record.get("unblinded_at"),
                           "unblinded_at", errors)
        if judged_at and unblinded_at and judged_at >= unblinded_at:
            errors.append("judged_at must be before unblinded_at "
                          "(post-unblind judging is biased)")
    if expected_questions is None:
        expected_questions = record.get("expected_questions", 100)
    if (not isinstance(expected_questions, int)
            or isinstance(expected_questions, bool)
            or expected_questions <= 0):
        errors.append("expected_questions must be a positive int")
        expected_questions = 100
    rows = record.get("rows")
    pending = 0
    hits = {"A": 0, "B": 0}
    false_accepts = {"A": 0, "B": 0}
    judged_qids = {"A": set(), "B": set()}
    if not isinstance(rows, list):
        errors.append("rows must be a list")
        rows = []
    seen = set()
    for i, row in enumerate(rows):
        where = f"rows[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        leaked = sorted(set(row) & IDENTITY_FIELDS)
        if leaked:
            errors.append(f"{where} identity fields {leaked} "
                          "break blinding")
        qid = row.get("qid")
        label = row.get("label")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{where}.qid must be a non-empty string")
            continue
        qid = qid.strip()
        if label not in ("A", "B"):
            errors.append(f"{where}.label must be A or B (blind)")
            continue
        if (qid, label) in seen:
            errors.append(f"duplicate judgement {qid}#{label}")
            continue
        seen.add((qid, label))
        judged_by = row.get("judged_by")
        allowed = {s for s in (judge, backup) if s}
        if judged_by not in allowed:
            errors.append(f"{where}.judged_by must be the judge"
                          + (" or backup judge" if backup else ""))
        if row.get("pending") is True or (
                row.get("level") is None
                and "false_accept" not in row):
            pending += 1
            continue
        judged_qids[label].add(qid)
        if "false_accept" in row:
            fa = row["false_accept"]
            if not isinstance(fa, bool):
                errors.append(f"{where}.false_accept must be bool")
                continue
            if fa:
                false_accepts[label] += 1
                rationale = row.get("rationale")
                if not isinstance(rationale, str) \
                        or not rationale.strip():
                    errors.append(f"{where} false accept needs "
                                  "a rationale")
            continue
        level = row.get("level")
        if level not in LEVELS:
            errors.append(f"{where}.level must be L0-L5")
            continue
        if level in HIT_LEVELS:
            hits[label] += 1
        if level in ("L2", "L3"):
            rationale = row.get("rationale")
            if not isinstance(rationale, str) \
                    or not rationale.strip():
                errors.append(f"{where} {level} non-exact hit "
                              "needs a rationale")
        claim = row.get("hit_claim")
        if claim is not None and claim is not (level in HIT_LEVELS):
            errors.append(f"{where}.hit_claim disagrees with "
                          f"level {level}")
    incomplete = []
    for label in ("A", "B"):
        if len(judged_qids[label]) < expected_questions:
            incomplete.append(
                f"label {label} judged "
                f"{len(judged_qids[label])}/{expected_questions}")
    if pending:
        incomplete.append(f"{pending} pending rows")
    claim = record.get("hits_claim")
    if claim is not None:
        if not isinstance(claim, dict) \
                or set(claim) != {"A", "B"} \
                or any(not isinstance(claim[l], int)
                       or isinstance(claim[l], bool)
                       for l in ("A", "B")):
            errors.append("hits_claim must be {A: int, B: int}")
        elif claim != hits:
            errors.append(f"hits_claim {claim} != recomputed "
                          f"{hits}")
    if record.get("synthetic") is True:
        verdict = "synthetic_not_counted"
    elif errors:
        verdict = "invalid"
    elif incomplete:
        verdict = "incomplete"
    else:
        verdict = "judge_ready"
    return {"verdict": verdict, "hits": hits,
            "false_accepts": false_accepts,
            "judged": {l: len(judged_qids[l]) for l in ("A", "B")},
            "expected_questions": expected_questions,
            "pending": pending, "incomplete": incomplete,
            "errors": errors, "flips_true_number": False,
            "note": "判定就绪≠揭盲≠过线≠翻真数；仍待揭盲与"
                    "指挥官验收，不自销 0/68。"}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("record", nargs="?", help="judgement record JSON")
    p.add_argument("--expected", type=int,
                   help="expected questions per label")
    args = p.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_judged",
                          "note": "no judgement record; "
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
    result = check_judge(record,
                         expected_questions=args.expected)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "judge_ready" else 1


if __name__ == "__main__":
    sys.exit(main())
