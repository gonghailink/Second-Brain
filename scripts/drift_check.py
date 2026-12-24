#!/usr/bin/env python3
"""Validate the semantic drift (PSI) register.

Local only. Distinct from neighbours: freshness is data age,
embedding is vector production, calibration is score honesty;
this validates only distribution drift between a baseline and a
current window -- declared PSI must equal the derived
sum((actual-expected)*ln(actual/expected)) over buckets, bucket
shares each in (0,1] and summing to 1, drift_alert must match
derived PSI versus threshold in both directions (no hiding a
drift, no false alarm). Register carries shares/hashes only,
never query text/sealed answers. Run ids semantic-drift-<n>
unique strictly increasing; case_ref real unique; measured_at
tz-aware non-decreasing; baseline/current hashes 64-hex, same
pair never registered twice. failed/skipped need reason,
metrics null, verdict drift_attention. Counts and drift_hash
derived. Empty is no_drift_record. flips_true_number always
False, true 0/68, contrast 0/100, price null, synthetic never
counts. Exit 0 valid, 1 invalid/no record/synthetic/attention,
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
RUN_ID_RE = re.compile(r"^semantic-drift-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def drift_hash(runs):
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


def _derived_psi(buckets, where, errors):
    if not isinstance(buckets, list) or not 2 <= len(buckets) <= 50:
        errors.append(f"{where}.buckets must be a list of 2..50")
        return None
    exp_sum = 0.0
    act_sum = 0.0
    psi = 0.0
    ok = True
    for j, bucket in enumerate(buckets):
        bw = f"{where}.buckets[{j}]"
        if not isinstance(bucket, dict):
            errors.append(f"{bw} must be an object")
            ok = False
            continue
        exp = bucket.get("expected_share")
        act = bucket.get("actual_share")
        for name, value in (("expected_share", exp),
                            ("actual_share", act)):
            if not _is_num(value) or not 0 < value <= 1:
                errors.append(f"{bw}.{name} must be in (0, 1]")
                ok = False
        if _is_num(exp) and _is_num(act) and exp > 0 and act > 0:
            exp_sum += exp
            act_sum += act
            psi += (act - exp) * math.log(act / exp)
    if not ok:
        return None
    if abs(exp_sum - 1.0) > TOL:
        errors.append(f"{where} expected shares must sum to 1")
        return None
    if abs(act_sum - 1.0) > TOL:
        errors.append(f"{where} actual shares must sum to 1")
        return None
    return psi


def check_drift(record):
    errors = []
    attention = []
    if record is None:
        return _result("no_drift_record", [], [])
    if not isinstance(record, dict):
        return _result("drift_invalid",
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
        return _result("drift_invalid", errors, attention)
    if not runs:
        if errors:
            return _result("drift_invalid", errors, attention)
        return _result("no_drift_record", [], [])

    seen_ids = set()
    seen_cases = set()
    seen_pairs = set()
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
            errors.append(f"{where}.run_id must be semantic-drift-<n>")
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
        metric_fields = ("buckets", "declared_psi", "psi_threshold",
                         "drift_alert", "sample_size",
                         "baseline_hash", "current_hash")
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
        derived = _derived_psi(run.get("buckets"), where, errors)
        declared = run.get("declared_psi")
        if not _is_num(declared) or declared < 0:
            errors.append(f"{where}.declared_psi must be >= 0")
        elif derived is not None and abs(declared - derived) > TOL:
            errors.append(
                f"{where}.declared_psi does not match derived PSI")
        threshold = run.get("psi_threshold")
        if not _is_num(threshold) or not 0 < threshold <= 1:
            errors.append(f"{where}.psi_threshold must be in (0, 1]")
            threshold = None
        alert = run.get("drift_alert")
        if not isinstance(alert, bool):
            errors.append(f"{where}.drift_alert must be bool")
        elif derived is not None and threshold is not None:
            if alert and not derived > threshold:
                errors.append(
                    f"{where} claims drift_alert but PSI <= threshold")
            if not alert and derived > threshold:
                errors.append(f"{where} hides drift as no alert")
        sample = run.get("sample_size")
        if not _is_int(sample) or sample <= 0:
            errors.append(f"{where}.sample_size must be a positive int")
        hashes = []
        for field in ("baseline_hash", "current_hash"):
            value = run.get(field)
            if not isinstance(value, str) or not HASH_RE.match(value):
                errors.append(f"{where}.{field} must be 64-hex")
                value = None
            hashes.append(value)
        if all(hashes):
            if hashes[0] == hashes[1] and derived is not None \
                    and derived > TOL:
                errors.append(
                    f"{where} same baseline/current hash but PSI > 0")
            pair = tuple(hashes)
            if pair in seen_pairs:
                errors.append(
                    f"{where} same baseline/current pair twice")
            seen_pairs.add(pair)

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
    if record.get("drift_hash") != drift_hash(runs):
        errors.append("drift_hash does not match derived hash")
    if errors:
        return _result("drift_invalid", errors, attention)
    if attention:
        return _result("drift_attention", [], attention)
    return _result("drift_valid", [], [])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="drift register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_drift(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "drift_unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None},
                         ensure_ascii=False))
        return 2
    result = check_drift(record)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "drift_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
