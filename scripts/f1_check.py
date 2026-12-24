#!/usr/bin/env python3
"""Validate the F1 register.

Local only. Distinct from neighbours: precision is relevant share
returned, recall is relevant found share, hit_rate is any-hit per
query, mrr/ndcg/map grade ranking; this validates only the
harmonic balance of precision and recall from confusion counts --
declared precision/recall/F1 must equal values derived from
tp/fp/fn (F1 = 2tp/(2tp+fp+fn)), never self-declared. Register
carries counts/hashes only, never query text/sealed answers.
Run ids semantic-f1-<n> unique strictly increasing; case_ref
real unique; measured_at tz-aware non-decreasing. meets_target
true requires derived F1 >= target and queries >= 20; false
hiding a met target rejected. failed/skipped need reason,
metrics null, verdict f1_attention. Counts and f1_hash derived.
Empty is no_f1_record. flips_true_number always False, true
0/68, contrast 0/100, price null, synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention, 2 unreadable.
"""
import argparse
import hashlib
import json
import math
import re
import sys
from datetime import datetime
from pathlib import Path

ITEM = "semantic_contrast100"
RUN_ID_RE = re.compile(r"^semantic-f1-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_QUERIES_FOR_TARGET = 20
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def f1_hash(runs):
    raw = json.dumps(runs, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden field")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _real_text(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be real text")
        return None
    if value.strip().lower() in PLACEHOLDERS:
        errors.append(f"{field} is a placeholder, not real text")
        return None
    return value.strip()


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _is_num(value):
    return (isinstance(value, (int, float))
            and not isinstance(value, bool)
            and math.isfinite(value))


def _parse_time(value, field, errors):
    if not isinstance(value, str):
        errors.append(f"{field} must be an ISO timestamp")
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not a valid ISO timestamp")
        return None
    if parsed.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return parsed


def _result(verdict, errors, attention):
    return {"item": ITEM, "verdict": verdict, "errors": errors,
            "attention_ids": attention,
            "flips_true_number": False,
            "true_number": "0/68", "contrast": "0/100",
            "price": None}


def check_f1(record):
    errors = []
    attention = []
    if record is None:
        return _result("no_f1_record", [], [])
    if not isinstance(record, dict):
        return _result("f1_invalid", ["record must be an object"], [])
    _forbidden(record, "record", errors)
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("synthetic") is True:
        errors.append("synthetic register never counts")
    if record.get("flips_true_number") is True:
        errors.append("flips_true_number must not be claimed")
    runs = record.get("runs")
    if not isinstance(runs, list):
        errors.append("runs must be a list")
        return _result("f1_invalid", errors, attention)
    if not runs:
        if errors:
            return _result("f1_invalid", errors, attention)
        return _result("no_f1_record", [], [])

    seen_ids = set()
    seen_cases = set()
    seen_hash_k = set()
    last_num = 0
    last_time = None
    counts = {s: 0 for s in STATUSES}
    for i, run in enumerate(runs):
        where = f"runs[{i}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        run_id = run.get("run_id")
        match = RUN_ID_RE.match(run_id) if isinstance(run_id, str) else None
        if not match:
            errors.append(f"{where}.run_id must be semantic-f1-<n>")
        else:
            num = int(match.group(1))
            if run_id in seen_ids:
                errors.append(f"{where}.run_id duplicated")
            if num <= last_num:
                errors.append(f"{where}.run_id not strictly increasing")
            seen_ids.add(run_id)
            last_num = max(last_num, num)
        case_ref = _real_text(run.get("case_ref"), f"{where}.case_ref", errors)
        if case_ref is not None:
            if case_ref in seen_cases:
                errors.append(f"{where}.case_ref duplicated")
            seen_cases.add(case_ref)
        measured = _parse_time(run.get("measured_at"),
                               f"{where}.measured_at", errors)
        if measured is not None:
            if last_time is not None and measured < last_time:
                errors.append(f"{where}.measured_at goes backwards")
            last_time = measured
        for flag in ("contains_credential", "contains_sealed_answer"):
            if run.get(flag) is not False:
                errors.append(f"{where}.{flag} must be explicit false")
        status = run.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of {STATUSES}")
            continue
        counts[status] += 1
        metric_fields = ("k", "queries_total", "tp", "fp", "fn",
                         "declared_precision", "declared_recall",
                         "declared_f1", "target_f1", "meets_target",
                         "query_set_hash")
        if status in ("failed", "skipped"):
            _real_text(run.get("reason"), f"{where}.reason", errors)
            for field in metric_fields:
                if run.get(field) is not None:
                    errors.append(f"{where}.{field} must be null when {status}")
            attention.append(run_id)
            continue
        if run.get("reason") is not None:
            errors.append(f"{where}.reason must be null when completed")
        k = run.get("k")
        total = run.get("queries_total")
        tp, fp, fn = run.get("tp"), run.get("fp"), run.get("fn")
        for name, value in (("k", k), ("queries_total", total)):
            if not _is_int(value) or value <= 0:
                errors.append(f"{where}.{name} must be a positive int")
        for name, value in (("tp", tp), ("fp", fp), ("fn", fn)):
            if not _is_int(value) or value < 0:
                errors.append(f"{where}.{name} must be a non-negative int")
        derived = {}
        if all(_is_int(v) and v >= 0 for v in (tp, fp, fn)):
            if tp + fp + fn == 0:
                errors.append(f"{where} tp+fp+fn must be > 0, no evidence")
            else:
                # Precision undefined when nothing returned: honest 0
                # only if fn>0 (missed everything); recall likewise.
                derived["declared_precision"] = (
                    tp / (tp + fp) if tp + fp > 0 else 0.0)
                derived["declared_recall"] = (
                    tp / (tp + fn) if tp + fn > 0 else 0.0)
                denom = 2 * tp + fp + fn
                derived["declared_f1"] = 2 * tp / denom if denom else 0.0
            if _is_int(total) and _is_int(k) and total > 0 and k > 0:
                if tp + fp > total * k:
                    errors.append(
                        f"{where}.tp+fp exceeds queries_total*k returned cap")
        for field, expected in derived.items():
            declared = run.get(field)
            if not _is_num(declared) or not 0 <= declared <= 1:
                errors.append(f"{where}.{field} must be in [0, 1]")
            elif abs(declared - expected) > TOL:
                errors.append(f"{where}.{field} does not match derived")
        # F1 cannot exceed either component's harmonic bound: it must
        # lie between precision and recall (inclusive, tolerance).
        if len(derived) == 3:
            lo = min(derived["declared_precision"],
                     derived["declared_recall"])
            hi = max(derived["declared_precision"],
                     derived["declared_recall"])
            if not lo - TOL <= derived["declared_f1"] <= hi + TOL:
                errors.append(f"{where}.derived f1 outside precision/recall")
        target = run.get("target_f1")
        if not _is_num(target) or not 0 < target <= 1:
            errors.append(f"{where}.target_f1 must be in (0, 1]")
            target = None
        meets = run.get("meets_target")
        f1 = derived.get("declared_f1")
        if not isinstance(meets, bool):
            errors.append(f"{where}.meets_target must be bool")
        elif f1 is not None and target is not None and _is_int(total):
            enough = total >= MIN_QUERIES_FOR_TARGET
            if meets and not (f1 >= target and enough):
                errors.append(
                    f"{where} claims meets_target without f1 >= target "
                    f"on >= {MIN_QUERIES_FOR_TARGET} queries")
            if not meets and f1 >= target and enough:
                errors.append(f"{where} hides a met target as not met")
        qhash = run.get("query_set_hash")
        if not isinstance(qhash, str) or not HASH_RE.match(qhash):
            errors.append(f"{where}.query_set_hash must be 64-hex")
        elif _is_int(k):
            if (qhash, k) in seen_hash_k:
                errors.append(f"{where} same query set and k registered twice")
            seen_hash_k.add((qhash, k))

    declared_counts = {
        "declared_total": len(runs),
        "declared_completed": counts["completed"],
        "declared_failed": counts["failed"],
        "declared_skipped": counts["skipped"],
    }
    for field, expected in declared_counts.items():
        value = record.get(field)
        if not _is_int(value) or value != expected:
            errors.append(f"{field} must equal derived {expected}")
    if record.get("f1_hash") != f1_hash(runs):
        errors.append("f1_hash does not match derived hash")
    if errors:
        return _result("f1_invalid", errors, attention)
    if attention:
        return _result("f1_attention", [], attention)
    return _result("f1_valid", [], [])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="F1 register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_f1(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "f1_unreadable", "error": str(exc),
                          "flips_true_number": False,
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None},
                         ensure_ascii=False))
        return 2
    result = check_f1(record)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "f1_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
