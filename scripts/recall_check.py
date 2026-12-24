#!/usr/bin/env python3
"""Validate the recall@k register for semantic contrast.

Local only. Distinct from neighbours: score_check validates
relevance scores, calibration_check why a threshold was chosen,
rerank_check the rerank stage; this tool validates recall@k
claims -- of all relevant documents, how many actually came
back in the top k. Recall is derived, never declared into
existence: retrieved_relevant / relevant_total must match the
declared recall, retrieved can never exceed k or the relevant
total, and a meets_target claim needs enough relevant documents
to mean anything. The register carries counts and hashes only,
never query text or sealed answers.

Rules: run ids are semantic-recall-<n>, unique and strictly
increasing; case_ref is real text and unique; measured_at is
non-decreasing in register order and must carry a timezone.
Status completed: k and relevant_total are positive ints,
retrieved_relevant is an int in [0, min(k, relevant_total)],
declared_recall equals retrieved/relevant_total (tol 0.001),
target_recall is in (0, 1], query_set_hash is 64-hex and unique
per k. meets_target true requires derived recall >= target and
relevant_total >= 20; meets_target false requires derived
recall < target or relevant_total < 20 (no hiding a pass, no
claiming one on a tiny sample). Status failed/skipped: a
real-text reason is required and the metric fields must be
null; such runs are named and the verdict is recall_attention,
never valid. Declared total/completed/failed/skipped counts
and recall_hash (canonical JSON of the run list) must match
derived values. Absent/empty register is honest
no_recall_record, not proof recall is good.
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
RUN_ID_RE = re.compile(r"^semantic-recall-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_RELEVANT_FOR_TARGET = 20
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def recall_hash(runs):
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


def check_recall(record):
    errors = []
    attention = []
    if record is None:
        return _result("no_recall_record", [], [])
    if not isinstance(record, dict):
        return _result("recall_invalid",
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
        return _result("recall_invalid", errors, attention)
    if not runs:
        if errors:
            return _result("recall_invalid", errors, attention)
        return _result("no_recall_record", [], [])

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
            errors.append(f"{where}.run_id must be semantic-recall-<n>")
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
        metric_fields = ("k", "relevant_total", "retrieved_relevant",
                         "declared_recall", "target_recall",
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
        total = run.get("relevant_total")
        got = run.get("retrieved_relevant")
        for name, value in (("k", k), ("relevant_total", total)):
            if not _is_int(value) or value <= 0:
                errors.append(f"{where}.{name} must be a positive int")
        if not _is_int(got) or got < 0:
            errors.append(
                f"{where}.retrieved_relevant must be a non-negative int")
        derived = None
        if _is_int(k) and _is_int(total) and _is_int(got) \
                and k > 0 and total > 0 and got >= 0:
            if got > min(k, total):
                errors.append(
                    f"{where}.retrieved_relevant exceeds min(k, total)")
            derived = got / total
        declared = run.get("declared_recall")
        if not _is_num(declared) or not 0 <= declared <= 1:
            errors.append(f"{where}.declared_recall must be in [0, 1]")
        elif derived is not None and abs(declared - derived) > 0.001:
            errors.append(
                f"{where}.declared_recall does not match derived recall")
        target = run.get("target_recall")
        if not _is_num(target) or not 0 < target <= 1:
            errors.append(f"{where}.target_recall must be in (0, 1]")
            target = None
        meets = run.get("meets_target")
        if not isinstance(meets, bool):
            errors.append(f"{where}.meets_target must be bool")
        elif derived is not None and target is not None \
                and _is_int(total):
            enough = total >= MIN_RELEVANT_FOR_TARGET
            if meets and not (derived >= target and enough):
                errors.append(
                    f"{where} claims meets_target without recall "
                    f">= target on >= {MIN_RELEVANT_FOR_TARGET} relevant")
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
    if record.get("recall_hash") != recall_hash(runs):
        errors.append("recall_hash does not match derived hash")
    if errors:
        return _result("recall_invalid", errors, attention)
    if attention:
        return _result("recall_attention", [], attention)
    return _result("recall_valid", [], [])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="recall register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_recall(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "recall_unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None},
                         ensure_ascii=False))
        return 2
    result = check_recall(record)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "recall_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
