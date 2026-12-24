#!/usr/bin/env python3
"""Validate the pairwise AUC register.

Local only. Distinct from neighbours: precision/recall/hit-rate
count top-k outcomes, mrr/ndcg/map grade rank positions; this
validates only pairwise separation -- a relevant item should
outscore an irrelevant one. Declared AUC must equal
(concordant + 0.5*tied) / (positives*negatives), and
concordant+tied+discordant must equal positives*negatives, so
pair counts cannot be inflated. Register carries counts/hashes
only, never query text/sealed answers. Run ids semantic-auc-<n>
unique strictly increasing; case_ref real unique; measured_at
tz-aware non-decreasing. meets_target true requires derived
>= target with >=10 positives and >=10 negatives; false hiding
a met target rejected. failed/skipped need reason, metrics
null, verdict auc_attention. Counts and auc_hash derived.
Empty is no_auc_record. flips_true_number always False, true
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
RUN_ID_RE = re.compile(r"^semantic-auc-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
MIN_EACH_CLASS = 10
TOL = 0.001
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "query_text", "raw_query", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def auc_hash(runs):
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


def check_auc(record):
    errors = []
    attention = []
    if record is None:
        return _result("no_auc_record", [], [])
    if not isinstance(record, dict):
        return _result("auc_invalid",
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
        return _result("auc_invalid", errors, attention)
    if not runs:
        if errors:
            return _result("auc_invalid", errors, attention)
        return _result("no_auc_record", [], [])

    seen_ids = set()
    seen_cases = set()
    seen_hashes = set()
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
            errors.append(f"{where}.run_id must be semantic-auc-<n>")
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
        metric_fields = ("positive_total", "negative_total",
                         "concordant_pairs", "tied_pairs",
                         "discordant_pairs", "declared_auc",
                         "target_auc", "meets_target",
                         "query_set_hash")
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
        pos = run.get("positive_total")
        neg = run.get("negative_total")
        conc = run.get("concordant_pairs")
        tied = run.get("tied_pairs")
        disc = run.get("discordant_pairs")
        for name, value in (("positive_total", pos),
                            ("negative_total", neg)):
            if not _is_int(value) or value <= 0:
                errors.append(f"{where}.{name} must be a positive int")
        for name, value in (("concordant_pairs", conc),
                            ("tied_pairs", tied),
                            ("discordant_pairs", disc)):
            if not _is_int(value) or value < 0:
                errors.append(
                    f"{where}.{name} must be a non-negative int")
        derived = None
        if all(_is_int(v) for v in (pos, neg, conc, tied, disc)) \
                and pos > 0 and neg > 0 \
                and min(conc, tied, disc) >= 0:
            pairs = pos * neg
            if conc + tied + disc != pairs:
                errors.append(
                    f"{where} pair counts must sum to "
                    f"positive_total*negative_total")
            else:
                derived = (conc + 0.5 * tied) / pairs
        declared = run.get("declared_auc")
        if not _is_num(declared) or not 0 <= declared <= 1:
            errors.append(f"{where}.declared_auc must be in [0, 1]")
        elif derived is not None and abs(declared - derived) > TOL:
            errors.append(
                f"{where}.declared_auc does not match derived")
        target = run.get("target_auc")
        if not _is_num(target) or not 0.5 < target <= 1:
            errors.append(f"{where}.target_auc must be in (0.5, 1]")
            target = None
        meets = run.get("meets_target")
        if not isinstance(meets, bool):
            errors.append(f"{where}.meets_target must be bool")
        elif derived is not None and target is not None \
                and _is_int(pos) and _is_int(neg):
            enough = pos >= MIN_EACH_CLASS and neg >= MIN_EACH_CLASS
            if meets and not (derived >= target and enough):
                errors.append(
                    f"{where} claims meets_target without AUC "
                    f">= target on >= {MIN_EACH_CLASS} per class")
            if not meets and derived >= target and enough:
                errors.append(f"{where} hides a met target as not met")
        qhash = run.get("query_set_hash")
        if not isinstance(qhash, str) or not HASH_RE.match(qhash):
            errors.append(f"{where}.query_set_hash must be 64-hex")
        else:
            if qhash in seen_hashes:
                errors.append(
                    f"{where} same query set registered twice")
            seen_hashes.add(qhash)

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
    if record.get("auc_hash") != auc_hash(runs):
        errors.append("auc_hash does not match derived hash")
    if errors:
        return _result("auc_invalid", errors, attention)
    if attention:
        return _result("auc_attention", [], attention)
    return _result("auc_valid", [], [])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="AUC register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_auc(None), ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "auc_unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "true_number": "0/68",
                          "contrast": "0/100", "price": None},
                         ensure_ascii=False))
        return 2
    result = check_auc(record)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "auc_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
