#!/usr/bin/env python3
"""Validate the mean reciprocal rank (MRR) register.

Local only. Distinct from neighbours: precision_check validates
the relevant share of the top k, recall_check how many relevant
documents came back, score_check relevance scores, rerank_check
the rerank stage; this tool validates MRR claims -- how high
the first relevant result ranks, averaged over queries. MRR is
derived, never declared into existence: reciprocal_rank_sum /
queries_total must match the declared MRR, and the sum is
sandwiched by the hit counts (each hit@1 contributes exactly 1,
a hit within k but not at rank 1 contributes at most 1/2 and at
least 1/k, a miss contributes 0), so an inflated sum cannot
hide behind plausible-looking hit counts. The register carries
counts and hashes only, never query text or sealed answers.

Rules: run ids are semantic-mrr-<n>, unique and strictly
increasing; case_ref is real text and unique; measured_at is
non-decreasing in register order and must carry a timezone.
Status completed: k and queries_total are positive ints,
hits_at_1 and hits_within_k are ints with
0 <= hits_at_1 <= hits_within_k <= queries_total,
reciprocal_rank_sum is a finite number in
[hits_at_1 + (hits_within_k - hits_at_1) / k,
 hits_at_1 + (hits_within_k - hits_at_1) / 2]
(tol 0.001), declared_mrr equals sum / queries_total
(tol 0.001), target_mrr is in (0, 1], query_set_hash is
64-hex and unique per k. meets_target true requires derived
MRR >= target and queries_total >= 20; meets_target false
requires derived MRR < target or queries_total < 20 (no hiding
a pass, no claiming one on a tiny sample). Status
failed/skipped: a real-text reason is required and the metric
fields must be null; such runs are named and the verdict is
mrr_attention, never valid. Declared total/completed/failed/
skipped counts and mrr_hash (canonical JSON of the run list)
must match derived values. Absent/empty register is honest
no_mrr_record, not proof ranking is good.
flips_true_number always False, true number still 0/68,
contrast 0/100, price null. Synthetic never counts.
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
RUN_ID_RE = re.compile(r"^semantic-mrr-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_QUERIES_FOR_TARGET = 20
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def mrr_hash(runs):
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


def check_mrr(record):
    errors = []
    attention = []
    if record is None:
        return _result("no_mrr_record", [], [])
    if not isinstance(record, dict):
        return _result("mrr_invalid",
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
        return _result("mrr_invalid", errors, attention)
    if not runs:
        if errors:
            return _result("mrr_invalid", errors, attention)
        return _result("no_mrr_record", [], [])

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
        match = RUN_ID_RE.match(run_id) if isinstance(
            run_id, str) else None
        if not match:
            errors.append(f"{where}.run_id must be semantic-mrr-<n>")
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
        metric_fields = ("k", "queries_total", "hits_at_1",
                         "hits_within_k", "reciprocal_rank_sum",
                         "declared_mrr", "target_mrr",
                         "meets_target", "query_set_hash")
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
        k = run.get("k")
        total = run.get("queries_total")
        hit1 = run.get("hits_at_1")
        hitk = run.get("hits_within_k")
        rr_sum = run.get("reciprocal_rank_sum")
        for name, value in (("k", k), ("queries_total", total)):
            if not _is_int(value) or value <= 0:
                errors.append(f"{where}.{name} must be a positive int")
        for name, value in (("hits_at_1", hit1),
                            ("hits_within_k", hitk)):
            if not _is_int(value) or value < 0:
                errors.append(
                    f"{where}.{name} must be a non-negative int")
        counts_ok = (_is_int(k) and _is_int(total)
                     and _is_int(hit1) and _is_int(hitk)
                     and k > 0 and total > 0
                     and hit1 >= 0 and hitk >= 0)
        if counts_ok and not hit1 <= hitk <= total:
            errors.append(
                f"{where} must satisfy hits_at_1 <= hits_within_k "
                f"<= queries_total")
            counts_ok = False
        if not _is_num(rr_sum) or rr_sum < 0:
            errors.append(
                f"{where}.reciprocal_rank_sum must be a "
                f"non-negative finite number")
            rr_sum = None
        derived = None
        if counts_ok and rr_sum is not None:
            lower = hit1 + (hitk - hit1) / k
            upper = hit1 + (hitk - hit1) / 2
            if rr_sum < lower - TOL or rr_sum > upper + TOL:
                errors.append(
                    f"{where}.reciprocal_rank_sum outside hit-count "
                    f"bounds [{lower:.4f}, {upper:.4f}]")
            derived = rr_sum / total
        declared = run.get("declared_mrr")
        if not _is_num(declared) or not 0 <= declared <= 1:
            errors.append(f"{where}.declared_mrr must be in [0, 1]")
        elif derived is not None and abs(declared - derived) > TOL:
            errors.append(
                f"{where}.declared_mrr does not match derived MRR")
        target = run.get("target_mrr")
        if not _is_num(target) or not 0 < target <= 1:
            errors.append(f"{where}.target_mrr must be in (0, 1]")
            target = None
        meets = run.get("meets_target")
        if not isinstance(meets, bool):
            errors.append(f"{where}.meets_target must be bool")
        elif derived is not None and target is not None \
                and _is_int(total):
            enough = total >= MIN_QUERIES_FOR_TARGET
            if meets and not (derived >= target and enough):
                errors.append(
                    f"{where} claims meets_target without MRR "
                    f">= target on >= {MIN_QUERIES_FOR_TARGET} queries")
            if not meets and derived >= target and enough:
                errors.append(
                    f"{where} hides a met target as not met")
        qhash = run.get("query_set_hash")
        if not isinstance(qhash, str) or not HASH_RE.match(qhash):
            errors.append(f"{where}.query_set_hash must be 64-hex")
        elif _is_int(k):
            if (qhash, k) in seen_hash_k:
                errors.append(
                    f"{where} same query set and k registered twice")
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
    if record.get("mrr_hash") != mrr_hash(runs):
        errors.append("mrr_hash does not match derived hash")
    if errors:
        return _result("mrr_invalid", errors, attention)
    if attention:
        return _result("mrr_attention", [], attention)
    return _result("mrr_valid", [], [])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="MRR register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_mrr(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "mrr_unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None},
                         ensure_ascii=False))
        return 2
    result = check_mrr(record)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "mrr_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
