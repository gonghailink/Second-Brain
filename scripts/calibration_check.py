#!/usr/bin/env python3
"""Validate the score-calibration register for semantic contrast.

Local only. Distinct from neighbours: score_check validates
scores, judge_check judging, quota_check capped resources.
This tool validates calibration runs -- whether a relevance
score threshold was chosen from binned predicted-vs-observed
evidence, never from feel, a single bin, or synthetic data.

Rules: run ids are semantic-calibration-<n>, unique and
strictly increasing with calibrated_at; model is one of
nvidia_rerank / nvidia_embed / exa_search / other_named (the
last needs a real model_name, others must not carry one);
owner is a known seat; dataset_hash is 64-hex and the same
model+dataset pair never registers twice (one calibration,
one record). Bins are at least three, contiguous, sorted,
covering [0, 1] exactly with no gap or overlap; each bin has
n > 0 (bool is not an int), 0 <= positives <= n, a
predicted_mean inside its bin, and observed_rate, when
declared, equal to positives/n within 0.001. Observed rates
are non-decreasing across bins (a higher score bin that is
less often relevant is miscalibration, named not hidden).
ECE is derived as sum(n_i/N * |observed_i - predicted_i|);
declared_ece, when present, matches within 0.001.
chosen_threshold lies in (0, 1]. Status draft carries no
claim; calibrated requires total_n >= 100, both positives
and negatives present, and ECE <= 0.10; rejected requires a
real reject_reason, others must not carry one.
contains_credential and contains_sealed_answer must be
explicitly False and credential fields anywhere are rejected
by name only, never echoed. Declared total/calibrated/
rejected counts, declared_total_n and calibrations_hash
(canonical JSON) must match derived values. Timestamps carry
a timezone and, with as_of given, calibrated_at is never in
the future. Absent/empty register is honest
no_calibration_record, not proof no calibration exists.
This tool never calls any model and never flips the number:
flips_true_number is always False, true number still 0/68,
contrast 0/100, price null. Synthetic never counts.
Exit 0 = register valid, 1 = invalid / no_calibration_record
/ synthetic, 2 = unreadable input.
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

RUN_ID_RE = re.compile(r"^semantic-calibration-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
MODELS = ("nvidia_rerank", "nvidia_embed", "exa_search",
          "other_named")
STATUSES = ("draft", "calibrated", "rejected")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "answer_key"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}
TOL = 0.001
EPS = 1e-9


def calibrations_hash(runs):
    raw = json.dumps(runs, sort_keys=True,
                     separators=(",", ":"),
                     ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden "
                              "(calibration records never carry "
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


def _check_bins(run, where, errors):
    """Return (total_n, positives, ece) or (None, None, None)."""
    bins = run.get("bins")
    if not isinstance(bins, list) or len(bins) < 3:
        errors.append(f"{where}.bins must be a list of at "
                      "least 3 bins")
        return None, None, None
    total_n = 0
    total_pos = 0
    weighted = 0.0
    prev_upper = None
    prev_rate = None
    ok = True
    for j, b in enumerate(bins):
        bw = f"{where}.bins[{j}]"
        if not isinstance(b, dict):
            errors.append(f"{bw} must be an object")
            ok = False
            continue
        lower = _num(b.get("lower"), f"{bw}.lower", errors)
        upper = _num(b.get("upper"), f"{bw}.upper", errors)
        pred = _num(b.get("predicted_mean"),
                    f"{bw}.predicted_mean", errors)
        n = _int(b.get("n"), f"{bw}.n", errors, 1)
        pos = _int(b.get("positives"), f"{bw}.positives",
                   errors, 0)
        if lower is None or upper is None or pred is None \
                or n is None or pos is None:
            ok = False
            continue
        if not (0.0 <= lower < upper <= 1.0):
            errors.append(f"{bw} must satisfy "
                          "0 <= lower < upper <= 1")
            ok = False
        if j == 0 and abs(lower) > EPS:
            errors.append(f"{bw}.lower must start at 0 "
                          "(bins cover [0, 1])")
            ok = False
        if prev_upper is not None \
                and abs(lower - prev_upper) > EPS:
            errors.append(f"{bw}.lower must equal previous "
                          "upper (no gap, no overlap)")
            ok = False
        prev_upper = upper
        if not (lower - EPS <= pred <= upper + EPS):
            errors.append(f"{bw}.predicted_mean outside its bin")
            ok = False
        if pos > n:
            errors.append(f"{bw}.positives exceeds n")
            ok = False
            continue
        rate = pos / n
        if b.get("observed_rate") is not None:
            declared = _num(b["observed_rate"],
                            f"{bw}.observed_rate", errors)
            if declared is not None \
                    and abs(declared - rate) > TOL:
                errors.append(f"{bw}.observed_rate != "
                              "positives/n")
                ok = False
        if prev_rate is not None and rate < prev_rate - EPS:
            errors.append(f"{bw} observed rate falls below "
                          "previous bin (miscalibration must "
                          "be named, not hidden)")
            ok = False
        prev_rate = rate
        total_n += n
        total_pos += pos
        weighted += n * abs(rate - pred)
    if prev_upper is not None and abs(prev_upper - 1.0) > EPS:
        errors.append(f"{where}.bins must end at upper 1 "
                      "(bins cover [0, 1])")
        ok = False
    if not ok or total_n == 0:
        return None, None, None
    return total_n, total_pos, weighted / total_n


def check_calibrations(record, as_of=None):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_calibration_record", "runs": 0,
             "calibrated": 0, "errors": [], **base,
             "note": "无校准登记≠没有校准；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "runs": 0, "calibrated": 0,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "runs": 0,
                "calibrated": 0, "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("calibrations never flip the true number")
    runs = record.get("calibrations")
    if runs is None or runs == []:
        if errors:
            return {"verdict": "invalid", "runs": 0,
                    "calibrated": 0, "errors": errors, **base}
        return dict(empty)
    if not isinstance(runs, list):
        return {"verdict": "invalid", "runs": 0, "calibrated": 0,
                "errors": errors + ["calibrations must be a list"],
                **base}

    as_of_dt = None
    if as_of is not None:
        as_of_dt = _ts(as_of if "T" in str(as_of)
                       else f"{as_of}T23:59:59+08:00",
                       "as_of", errors)

    seen_ids, seen_pairs = set(), set()
    prev_num, prev_at = 0, None
    counts = {s: 0 for s in STATUSES}
    grand_n = 0
    for i, run in enumerate(runs):
        where = f"calibrations[{i}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        rid = run.get("run_id")
        m = RUN_ID_RE.match(rid) if isinstance(rid, str) else None
        if not m:
            errors.append(f"{where}.run_id must be "
                          "semantic-calibration-<n>")
            continue
        num = int(m.group(1))
        if rid in seen_ids:
            errors.append(f"{where}.run_id duplicates {rid}")
        seen_ids.add(rid)
        if num <= prev_num:
            errors.append(f"{where}.run_id not strictly "
                          "increasing (register is append-ordered)")
        prev_num = max(prev_num, num)

        model = run.get("model")
        if model not in MODELS:
            errors.append(f"{where}.model must be one of {MODELS}")
        if model == "other_named":
            name = _real_text(run.get("model_name"),
                              f"{where}.model_name", errors)
        else:
            name = model
            if run.get("model_name") is not None:
                errors.append(f"{where}.model_name only for "
                              "other_named")
        dataset = run.get("dataset_hash")
        if not isinstance(dataset, str) \
                or not HASH_RE.match(dataset):
            errors.append(f"{where}.dataset_hash must be "
                          "64-hex")
            dataset = None
        pair = (name, dataset)
        if name is not None and dataset is not None:
            if pair in seen_pairs:
                errors.append(f"{where} duplicates model+dataset "
                              "(one calibration, one record)")
            seen_pairs.add(pair)
        if run.get("owner") not in OWNERS:
            errors.append(f"{where}.owner must be a known seat")
        if run.get("contains_credential") is not False:
            errors.append(f"{where}.contains_credential must be "
                          "explicitly false")
        if run.get("contains_sealed_answer") is not False:
            errors.append(f"{where}.contains_sealed_answer must "
                          "be explicitly false")

        at = _ts(run.get("calibrated_at"),
                 f"{where}.calibrated_at", errors)
        if at is not None:
            if prev_at is not None and at <= prev_at:
                errors.append(f"{where}.calibrated_at not strictly "
                              "increasing with run order")
            prev_at = at
            if as_of_dt is not None and at > as_of_dt:
                errors.append(f"{where}.calibrated_at is in the "
                              "future vs as_of")

        threshold = _num(run.get("chosen_threshold"),
                         f"{where}.chosen_threshold", errors)
        if threshold is not None \
                and not (0.0 < threshold <= 1.0):
            errors.append(f"{where}.chosen_threshold must be "
                          "in (0, 1]")

        total_n, total_pos, ece = _check_bins(run, where, errors)
        if total_n is not None:
            grand_n += total_n
            if run.get("declared_ece") is not None:
                declared = _num(run["declared_ece"],
                                f"{where}.declared_ece", errors)
                if declared is not None \
                        and abs(declared - ece) > TOL:
                    errors.append(f"{where}.declared_ece != "
                                  "derived ECE")

        status = run.get("status", "draft")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        counts[status] += 1
        if status == "calibrated":
            if total_n is not None:
                if total_n < 100:
                    errors.append(f"{where} calibrated on "
                                  f"total_n {total_n} < 100 "
                                  "(too few samples to claim "
                                  "a threshold)")
                if total_pos == 0 or total_pos == total_n:
                    errors.append(f"{where} calibrated with "
                                  "only one class present")
                if ece is not None and ece > 0.10 + EPS:
                    errors.append(f"{where} calibrated with "
                                  f"ECE {ece:.3f} > 0.10")
        if status == "rejected":
            _real_text(run.get("reject_reason"),
                       f"{where}.reject_reason", errors)
        elif run.get("reject_reason") is not None:
            errors.append(f"{where} {status} run carries "
                          "reject_reason")

    declared = {"declared_total": len(runs),
                "declared_calibrated": counts["calibrated"],
                "declared_rejected": counts["rejected"],
                "declared_total_n": grand_n}
    for field, derived in declared.items():
        if field in record and record[field] != derived:
            errors.append(f"{field} {record[field]!r} != "
                          f"derived {derived}")
    if "calibrations_hash" in record and \
            record["calibrations_hash"] != calibrations_hash(runs):
        errors.append("calibrations_hash mismatch (register "
                      "changed without rehashing)")

    if errors:
        return {"verdict": "invalid", "runs": len(runs),
                "calibrated": counts["calibrated"],
                "errors": errors, **base}
    return {"verdict": "calibrations_valid", "runs": len(runs),
            "calibrated": counts["calibrated"],
            "rejected": counts["rejected"],
            "total_n": grand_n, "errors": [], **base}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="calibration register JSON path")
    parser.add_argument("--as-of", default=None)
    args = parser.parse_args(argv)
    if not args.path:
        print(json.dumps(check_calibrations(None),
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
    result = check_calibrations(record, as_of=args.as_of)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result["verdict"] == "calibrations_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
