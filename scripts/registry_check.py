#!/usr/bin/env python3
"""Validate semantic registry68.json. Local only; no network, no mutation.

Checks structure, counts, ids, required labels (source/date/calibre),
category/status vocabularies, date format, duplicate questions, and
that meta.true_number is not inflated beyond pending rows.
Exit 0 = valid, 1 = validation errors, 2 = unreadable/invalid JSON.
"""
import argparse
import collections
import datetime
import json
import re
import sys
from pathlib import Path

REQUIRED_ROW_FIELDS = ("id", "origin_qid", "question", "category", "source", "date", "calibre", "status")
LABELS_REQUIRED = ("source", "date", "calibre")
ALLOWED_STATUS = {"pending", "collected", "scored", "accepted", "refused"}
ID_RE = re.compile(r"^Q\d{2,3}$")
TRUE_RE = re.compile(r"^(\d+)/(\d+)$")


def validate(data):
    errors, warnings = [], []
    if not isinstance(data, dict):
        return ["root must be an object"], warnings
    meta, questions = data.get("meta"), data.get("questions")
    if not isinstance(meta, dict):
        errors.append("meta must be an object"); meta = {}
    if not isinstance(questions, list):
        errors.append("questions must be a list"); questions = []

    target = meta.get("target_questions")
    filled = meta.get("filled")
    if not isinstance(target, int) or target <= 0:
        errors.append("meta.target_questions must be a positive int")
    elif len(questions) != target:
        errors.append(f"questions count {len(questions)} != target_questions {target}")
    if filled != len(questions):
        errors.append(f"meta.filled {filled!r} != questions count {len(questions)}")
    if list(meta.get("labels_required") or []) != list(LABELS_REQUIRED):
        errors.append(f"meta.labels_required must be {list(LABELS_REQUIRED)}")

    ids, origins, texts = [], [], []
    categories = collections.Counter()
    statuses = collections.Counter()
    for i, row in enumerate(questions):
        where = f"questions[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object"); continue
        for field in REQUIRED_ROW_FIELDS:
            value = row.get(field)
            if not isinstance(value, str) or not value.strip():
                errors.append(f"{where}.{field} must be a non-empty string")
        extra = sorted(set(row) - set(REQUIRED_ROW_FIELDS))
        if extra:
            warnings.append(f"{where} extra fields {extra}")
        rid = row.get("id", "")
        if isinstance(rid, str) and rid and not ID_RE.match(rid):
            errors.append(f"{where}.id {rid!r} does not match Q<digits>")
        ids.append(rid); origins.append(row.get("origin_qid", ""))
        texts.append((row.get("question") or "").strip())
        categories[row.get("category", "")] += 1
        status = row.get("status", "")
        statuses[status] += 1
        if status and status not in ALLOWED_STATUS:
            errors.append(f"{where}.status {status!r} not in {sorted(ALLOWED_STATUS)}")
        date = row.get("date", "")
        if isinstance(date, str) and date:
            try:
                datetime.date.fromisoformat(date)
            except ValueError:
                errors.append(f"{where}.date {date!r} is not ISO YYYY-MM-DD")

    for name, values in (("id", ids), ("origin_qid", origins), ("question", texts)):
        dupes = [v for v, n in collections.Counter(values).items() if v and n > 1]
        if dupes:
            errors.append(f"duplicate {name}: {sorted(dupes)}")
    expected_ids = [f"Q{i:02d}" for i in range(1, len(questions) + 1)]
    if ids != expected_ids:
        errors.append("ids must be sequential Q01.. in order")

    true_number = meta.get("true_number", "")
    match = TRUE_RE.match(true_number) if isinstance(true_number, str) else None
    if not match:
        errors.append("meta.true_number must look like '<done>/<target>'")
    else:
        done, denom = int(match.group(1)), int(match.group(2))
        if isinstance(target, int) and denom != target:
            errors.append(f"true_number denominator {denom} != target {target}")
        accepted = statuses.get("accepted", 0)
        if done != accepted:
            errors.append(f"true_number done {done} != accepted rows {accepted} (no inflating)")
    return errors, warnings


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    default = Path(__file__).resolve().parent.parent / "registry68.json"
    parser.add_argument("path", nargs="?", default=str(default))
    parser.add_argument("--json", action="store_true", help="emit JSON report")
    args = parser.parse_args(argv)
    try:
        data = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        print(f"ERROR unreadable registry: {exc}", file=sys.stderr)
        return 2
    errors, warnings = validate(data)
    questions = data.get("questions") if isinstance(data, dict) else []
    report = {
        "path": args.path,
        "questions": len(questions) if isinstance(questions, list) else 0,
        "categories": dict(collections.Counter(
            r.get("category", "") for r in questions if isinstance(r, dict))),
        "statuses": dict(collections.Counter(
            r.get("status", "") for r in questions if isinstance(r, dict))),
        "errors": errors, "warnings": warnings,
        "verdict": "PASS" if not errors else "FAIL",
    }
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"{report['verdict']} questions={report['questions']} "
              f"categories={len(report['categories'])} statuses={report['statuses']} "
              f"errors={len(errors)} warnings={len(warnings)}")
        for e in errors: print(f"  ERROR {e}")
        for w in warnings: print(f"  WARN {w}")
    return 0 if not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
