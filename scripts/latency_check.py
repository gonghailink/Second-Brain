#!/usr/bin/env python3
"""Validate the latency register for semantic contrast.

Local only. Distinct from neighbours: quota_check caps
resources, freshness_check ages data, calibration_check
justifies score thresholds. This tool validates latency
measurements -- whether a p95 budget claim rests on enough
real samples with errors and timeouts counted, never on a
handful of fast calls with failures quietly dropped.

Rules: run ids are semantic-latency-<n>, unique and strictly
increasing with measured_at; stage is embed / search /
rerank / end_to_end / other_named (the last needs a real
stage_name, others must not carry one); environment is
production_like / staging / local; owner is a known seat;
query_set_hash is 64-hex. sample_n >= 1 (bool is not an
int), 0 <= timeouts <= errors <= sample_n (timeouts are a
subset of errors, never hidden outside them), and a declared
error_rate matches errors/sample_n within 0.001. Percentiles
p50 <= p95 <= p99, all > 0; min_ms <= p50 and max_ms >= p99
when declared. budget_p95_ms > 0 is required -- a latency
number without a budget is decoration. warmup_excluded is an
explicit bool; excluded warmup declares warmup_n >= 1, kept
warmup declares none. Status draft claims nothing;
within_budget requires production_like environment,
sample_n >= 100, p95 <= budget, and error_rate <= 0.01;
over_budget requires p95 > budget or error_rate > 0.01 plus
a real over_reason (a run inside budget may not wear the
over label, and an over run may not hide). contains_
credential and contains_sealed_answer are explicitly False;
credential fields anywhere are rejected by name only, never
echoed. Declared counts, declared_total_samples and
latency_hash (canonical JSON) match derived values.
Timestamps carry a timezone and, with as_of, are never in
the future. Absent/empty register is honest
no_latency_record, not proof latency is fine. This tool
never calls any model and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100, price null. Synthetic never counts.
Exit 0 = register valid, 1 = invalid / no_latency_record /
synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from blocker_check import OWNERS
from ledger_check import ITEM

RUN_ID_RE = re.compile(r"^semantic-latency-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STAGES = ("embed", "search", "rerank", "end_to_end",
          "other_named")
ENVIRONMENTS = ("production_like", "staging", "local")
STATUSES = ("draft", "within_budget", "over_budget")
FORBIDDEN = {"api_key", "apikey", "token", "secret",
             "password", "authorization", "seal_key",
             "sealed_answer", "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
TOL = 0.001
MAX_ERROR_RATE = 0.01
MIN_CLAIM_SAMPLES = 100


def latency_hash(runs):
    raw = json.dumps(runs, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden "
                              "(latency records never carry "
                              "credentials)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _real_text(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be non-empty text")
        return None
    if value.strip().lower() in PLACEHOLDERS:
        errors.append(f"{field} is a placeholder, not real text")
        return None
    return value.strip()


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


def _int(value, field, errors, minimum):
    if isinstance(value, bool) or not isinstance(value, int):
        errors.append(f"{field} must be an int (bool is not "
                      "an int)")
        return None
    if value < minimum:
        errors.append(f"{field} must be >= {minimum}")
        return None
    return value


def _num(value, field, errors):
    if isinstance(value, bool) or not isinstance(
            value, (int, float)):
        errors.append(f"{field} must be a number (bool is not "
                      "a number)")
        return None
    return float(value)


def check_latency(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_latency_record", "runs": 0,
             "within_budget": 0, "errors": [], **base,
             "note": "无延迟登记≠延迟达标；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "runs": 0,
                "within_budget": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "runs": 0,
                "within_budget": 0, "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("latency never flips the true number")
    runs = record.get("latency_runs")
    if runs is None or runs == []:
        if errors:
            return {"verdict": "invalid", "runs": 0,
                    "within_budget": 0, "errors": errors, **base}
        return dict(empty)
    if not isinstance(runs, list):
        return {"verdict": "invalid", "runs": 0,
                "within_budget": 0,
                "errors": errors + ["latency_runs must be a list"],
                **base}

    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of if "T" in str(as_of)
                       else f"{as_of}T23:59:59+08:00",
                       "as_of", errors)

    seen_ids = set()
    prev_num, prev_at = 0, None
    counts = {s: 0 for s in STATUSES}
    total_samples = 0
    for i, run in enumerate(runs):
        where = f"latency_runs[{i}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        rid = run.get("run_id")
        m = RUN_ID_RE.match(rid) if isinstance(rid, str) else None
        if not m:
            errors.append(f"{where}.run_id must be "
                          "semantic-latency-<n>")
            continue
        num = int(m.group(1))
        if rid in seen_ids:
            errors.append(f"{where}.run_id duplicates {rid}")
        seen_ids.add(rid)
        if num <= prev_num:
            errors.append(f"{where}.run_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        stage = run.get("stage")
        if stage not in STAGES:
            errors.append(f"{where}.stage must be one of {STAGES}")
        if stage == "other_named":
            _real_text(run.get("stage_name"),
                       f"{where}.stage_name", errors)
        elif run.get("stage_name") is not None:
            errors.append(f"{where}.stage_name only for "
                          "other_named")
        env = run.get("environment")
        if env not in ENVIRONMENTS:
            errors.append(f"{where}.environment must be one of "
                          f"{ENVIRONMENTS}")
        qhash = run.get("query_set_hash")
        if not isinstance(qhash, str) or not HASH_RE.match(qhash):
            errors.append(f"{where}.query_set_hash must be 64-hex")
        if run.get("owner") not in OWNERS:
            errors.append(f"{where}.owner must be a known seat")
        if run.get("contains_credential") is not False:
            errors.append(f"{where}.contains_credential must be "
                          "explicitly false")
        if run.get("contains_sealed_answer") is not False:
            errors.append(f"{where}.contains_sealed_answer must "
                          "be explicitly false")

        at = _ts(run.get("measured_at"),
                 f"{where}.measured_at", errors)
        if at is not None:
            if prev_at is not None and at <= prev_at:
                errors.append(f"{where}.measured_at not strictly "
                              "increasing with run order")
            prev_at = at
            if as_of_dt is not None and at > as_of_dt:
                errors.append(f"{where}.measured_at is in the "
                              "future vs as_of")

        n = _int(run.get("sample_n"), f"{where}.sample_n",
                 errors, 1)
        errs = _int(run.get("errors"), f"{where}.errors",
                    errors, 0)
        timeouts = _int(run.get("timeouts"),
                        f"{where}.timeouts", errors, 0)
        error_rate = None
        if n is not None:
            total_samples += n
            if errs is not None:
                if errs > n:
                    errors.append(f"{where}.errors exceeds "
                                  "sample_n")
                else:
                    error_rate = errs / n
                    if run.get("declared_error_rate") is not None:
                        declared = _num(
                            run["declared_error_rate"],
                            f"{where}.declared_error_rate", errors)
                        if declared is not None and abs(
                                declared - error_rate) > TOL:
                            errors.append(
                                f"{where}.declared_error_rate != "
                                "errors/sample_n")
            if timeouts is not None and errs is not None \
                    and timeouts > errs:
                errors.append(f"{where}.timeouts exceeds errors "
                              "(timeouts are a subset of errors, "
                              "never hidden outside them)")

        p50 = _num(run.get("p50_ms"), f"{where}.p50_ms", errors)
        p95 = _num(run.get("p95_ms"), f"{where}.p95_ms", errors)
        p99 = _num(run.get("p99_ms"), f"{where}.p99_ms", errors)
        budget = _num(run.get("budget_p95_ms"),
                      f"{where}.budget_p95_ms", errors)
        for name, val in (("p50_ms", p50), ("p95_ms", p95),
                          ("p99_ms", p99),
                          ("budget_p95_ms", budget)):
            if val is not None and val <= 0:
                errors.append(f"{where}.{name} must be > 0")
        if None not in (p50, p95, p99) \
                and not (p50 <= p95 <= p99):
            errors.append(f"{where} percentiles must satisfy "
                          "p50 <= p95 <= p99")
        if run.get("min_ms") is not None:
            mn = _num(run["min_ms"], f"{where}.min_ms", errors)
            if mn is not None and p50 is not None and mn > p50:
                errors.append(f"{where}.min_ms exceeds p50_ms")
        if run.get("max_ms") is not None:
            mx = _num(run["max_ms"], f"{where}.max_ms", errors)
            if mx is not None and p99 is not None and mx < p99:
                errors.append(f"{where}.max_ms below p99_ms")

        warm = run.get("warmup_excluded")
        if not isinstance(warm, bool):
            errors.append(f"{where}.warmup_excluded must be an "
                          "explicit bool")
        elif warm:
            _int(run.get("warmup_n"), f"{where}.warmup_n",
                 errors, 1)
        elif run.get("warmup_n") not in (None, 0):
            errors.append(f"{where}.warmup_n declared but "
                          "warmup not excluded")

        status = run.get("status", "draft")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        counts[status] += 1
        over = (p95 is not None and budget is not None
                and p95 > budget) or (
                error_rate is not None
                and error_rate > MAX_ERROR_RATE)
        if status == "within_budget":
            if env != "production_like":
                errors.append(f"{where} within_budget claimed "
                              f"from {env} (only production_like "
                              "counts)")
            if n is not None and n < MIN_CLAIM_SAMPLES:
                errors.append(f"{where} within_budget on "
                              f"sample_n {n} < "
                              f"{MIN_CLAIM_SAMPLES} (too few "
                              "samples to claim p95)")
            if over:
                errors.append(f"{where} within_budget but p95/"
                              "error_rate is over budget")
            if run.get("over_reason") is not None:
                errors.append(f"{where} within_budget run "
                              "carries over_reason")
        elif status == "over_budget":
            if not over:
                errors.append(f"{where} over_budget but p95 and "
                              "error_rate are inside budget "
                              "(label must match numbers)")
            _real_text(run.get("over_reason"),
                       f"{where}.over_reason", errors)
        elif run.get("over_reason") is not None:
            errors.append(f"{where} draft run carries over_reason")

    declared = {"declared_total": len(runs),
                "declared_within_budget":
                    counts["within_budget"],
                "declared_over_budget": counts["over_budget"],
                "declared_total_samples": total_samples}
    for field, derived in declared.items():
        if field in record and record[field] != derived:
            errors.append(f"{field} {record[field]!r} != "
                          f"derived {derived}")
    if "latency_hash" in record and \
            record["latency_hash"] != latency_hash(runs):
        errors.append("latency_hash mismatch (register changed "
                      "without rehashing)")

    if errors:
        return {"verdict": "invalid", "runs": len(runs),
                "within_budget": counts["within_budget"],
                "errors": errors, **base}
    return {"verdict": "latency_valid", "runs": len(runs),
            "within_budget": counts["within_budget"],
            "over_budget": counts["over_budget"],
            "total_samples": total_samples, "errors": [], **base}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="latency register JSON path")
    parser.add_argument("--as-of", default=None)
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_latency(None),
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc),
                          "flips_true_number": False,
                          "price": None}, ensure_ascii=False))
        return 2
    result = check_latency(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "latency_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
