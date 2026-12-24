#!/usr/bin/env python3
"""Validate the inter-rater agreement (Cohen's kappa) register.

Local only. Distinct from neighbours: judge is who judged,
precision/recall are retrieval shares, calibration is score
honesty; this validates only agreement between two binary
relevance raters beyond chance -- declared_kappa must equal
(po - pe) / (1 - pe) derived from the 2x2 counts both_yes /
a_only / b_only / both_no, so a high raw agreement on a skewed
label set cannot masquerade as real agreement. Degenerate
marginals (pe == 1, kappa undefined) are rejected, never
declared as 1. Register carries counts/hashes only, never query
text/sealed answers. Run ids semantic-kappa-<n> unique strictly
increasing; case_ref real unique; measured_at tz-aware
non-decreasing. meets_target true requires derived >= target
and n >= 30; false hiding a met target rejected. Same labelset
hash registered once only. failed/skipped need reason, metrics
null, verdict kappa_attention. Counts and kappa_hash derived.
Empty is no_kappa_record. flips_true_number always False, true
0/68, contrast 0/100, price null, synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention,
2 unreadable.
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
RUN_ID_RE = re.compile(r"^semantic-kappa-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_N_FOR_TARGET = 30
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def kappa_hash(runs):
    raw = json.dumps(runs, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def derive_kappa(both_yes, a_only, b_only, both_no):
    n = both_yes + a_only + b_only + both_no
    if n <= 0:
        return None
    po = (both_yes + both_no) / n
    pe = ((both_yes + a_only) * (both_yes + b_only)
          + (b_only + both_no) * (a_only + both_no)) / (n * n)
    if pe >= 1.0:
        return None
    return (po - pe) / (1.0 - pe)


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


def check_kappa(record):
    errors = []
    attention = []
    if record is None:
        return _result("no_kappa_record", [], [])
    if not isinstance(record, dict):
        return _result("kappa_invalid",
                       ["record must be an object"], [])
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
        return _result("kappa_invalid", errors, attention)
    if not runs:
        if errors:
            return _result("kappa_invalid", errors, attention)
        return _result("no_kappa_record", [], [])

    seen_ids = set()
    seen_cases = set()
    seen_labelsets = set()
    last_num = 0
    last_time = None
    counts = {s: 0 for s in STATUSES}
    for i, run in enumerate(runs):
        where = f"runs[{i}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        run_id = run.get("run_id")
        match = RUN_ID_RE.match(run_id) if isinstance(
            run_id, str) else None
        if not match:
            errors.append(f"{where}.run_id must be semantic-kappa-<n>")
        else:
            num = int(match.group(1))
            if run_id in seen_ids:
                errors.append(f"{where}.run_id duplicated")
            if num <= last_num:
                errors.append(f"{where}.run_id not strictly increasing")
            seen_ids.add(run_id)
            last_num = max(last_num, num)
        case_ref = _real_text(run.get("case_ref"),
                              f"{where}.case_ref", errors)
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
        metric_fields = ("both_yes", "a_only", "b_only", "both_no",
                         "declared_kappa", "target_kappa",
                         "meets_target", "labelset_hash")
        if status in ("failed", "skipped"):
            _real_text(run.get("reason"), f"{where}.reason", errors)
            for field in metric_fields:
                if run.get(field) is not None:
                    errors.append(
                        f"{where}.{field} must be null when {status}")
            attention.append(run_id)
            continue
        if run.get("reason") is not None:
            errors.append(f"{where}.reason must be null when completed")
        cells = {}
        cells_ok = True
        for name in ("both_yes", "a_only", "b_only", "both_no"):
            value = run.get(name)
            if not _is_int(value) or value < 0:
                errors.append(
                    f"{where}.{name} must be a non-negative int")
                cells_ok = False
            else:
                cells[name] = value
        derived = None
        n = 0
        if cells_ok:
            n = sum(cells.values())
            if n <= 0:
                errors.append(f"{where} 2x2 counts must sum > 0")
            else:
                derived = derive_kappa(cells["both_yes"],
                                       cells["a_only"],
                                       cells["b_only"],
                                       cells["both_no"])
                if derived is None:
                    errors.append(
                        f"{where} degenerate marginals: kappa "
                        "undefined, must not be declared")
        declared = run.get("declared_kappa")
        if not _is_num(declared) or not -1 <= declared <= 1:
            errors.append(f"{where}.declared_kappa must be in [-1, 1]")
        elif derived is not None and abs(declared - derived) > TOL:
            errors.append(
                f"{where}.declared_kappa does not match derived")
        target = run.get("target_kappa")
        if not _is_num(target) or not 0 < target <= 1:
            errors.append(f"{where}.target_kappa must be in (0, 1]")
            target = None
        meets = run.get("meets_target")
        if not isinstance(meets, bool):
            errors.append(f"{where}.meets_target must be bool")
        elif derived is not None and target is not None:
            enough = n >= MIN_N_FOR_TARGET
            if meets and not (derived >= target and enough):
                errors.append(
                    f"{where} claims meets_target without kappa "
                    f">= target on >= {MIN_N_FOR_TARGET} items")
            if not meets and derived >= target and enough:
                errors.append(f"{where} hides a met target as not met")
        lhash = run.get("labelset_hash")
        if not isinstance(lhash, str) or not HASH_RE.match(lhash):
            errors.append(f"{where}.labelset_hash must be 64-hex")
        else:
            if lhash in seen_labelsets:
                errors.append(
                    f"{where} same labelset registered twice")
            seen_labelsets.add(lhash)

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
    if record.get("kappa_hash") != kappa_hash(runs):
        errors.append("kappa_hash does not match derived hash")
    if errors:
        return _result("kappa_invalid", errors, attention)
    if attention:
        return _result("kappa_attention", [], attention)
    return _result("kappa_valid", [], [])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="kappa register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_kappa(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "kappa_unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None},
                         ensure_ascii=False))
        return 2
    result = check_kappa(record)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "kappa_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
