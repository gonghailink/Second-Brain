#!/usr/bin/env python3
"""Validate a semantic contrast blind-scoring record. Local only.

Distinct from neighbours: blind_score computes A/B metrics, blind_check
validates the blind package, judge_check validates judging discipline,
unblind_check validates unblinding. This tool only validates the
archived scoring record before unblinding: frozen threshold, scorer
seat separation, timing, hash labels, and internal arithmetic of the
per-label counts/rates/gap/per-question wins (optionally cross-checked
against a blind_score result). A valid record is still blind: verdict
is only score_ready (complete, pending unblind) / incomplete / invalid
/ synthetic_not_counted / not_scored. It never declares pass/fail,
never unblinds, and never flips the true number (0/68, contrast 0/100).
Exit 0 = score_ready, 1 = incomplete/invalid/not_scored/synthetic,
2 = unreadable input.
"""
import argparse
import datetime
import json
import math
import re
import sys
from pathlib import Path

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
FROZEN_THRESHOLD = 0.40
LABELS = ("A", "B")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content",
             "mapping", "identity", "engine", "provider", "route",
             "route_name", "model", "vendor", "ours_label",
             "contrast_label"}
COUNT_FIELDS = ("submitted", "answerable", "top1_hits", "top5_hits",
                "cross_lang_total", "cross_lang_top1_hits",
                "refusal_total", "false_accepts")
RATE_FIELDS = (("top1_rate", "top1_hits", "answerable"),
               ("top5_rate", "top5_hits", "answerable"),
               ("cross_lang_top1_rate", "cross_lang_top1_hits",
                "cross_lang_total"),
               ("far", "false_accepts", "refusal_total"))


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden in a blind "
                              "scoring record (identity/credential)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors, required=True):
    if value is None and not required:
        return None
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


def _count(value, field, errors):
    if not isinstance(value, int) or isinstance(value, bool) or value < 0:
        errors.append(f"{field} must be a non-negative integer")
        return None
    return value


def _check_label(label, row, errors):
    where = f"per_label.{label}"
    if not isinstance(row, dict):
        errors.append(f"{where} must be an object")
        return None
    counts = {}
    for field in COUNT_FIELDS:
        counts[field] = _count(row.get(field), f"{where}.{field}", errors)
    missing = row.get("missing")
    if (not isinstance(missing, list)
            or any(not isinstance(q, str) or not q.strip() for q in missing)):
        errors.append(f"{where}.missing must be a list of qids")
        missing = []
    elif len(set(missing)) != len(missing):
        errors.append(f"{where}.missing has duplicates")
    counts["missing"] = missing
    if None in counts.values():
        return counts
    if counts["top5_hits"] < counts["top1_hits"]:
        errors.append(f"{where}.top5_hits must be >= top1_hits")
    for hit, total in (("top1_hits", "answerable"),
                       ("top5_hits", "answerable"),
                       ("cross_lang_top1_hits", "cross_lang_total"),
                       ("false_accepts", "refusal_total")):
        if counts[hit] > counts[total]:
            errors.append(f"{where}.{hit} exceeds {total}")
    if counts["cross_lang_total"] > counts["answerable"]:
        errors.append(f"{where}.cross_lang_total exceeds answerable")
    if counts["cross_lang_top1_hits"] > counts["top1_hits"]:
        errors.append(f"{where}.cross_lang_top1_hits exceeds top1_hits")
    denom = counts["answerable"] + counts["refusal_total"]
    if counts["submitted"] + len(missing) != denom:
        errors.append(f"{where}.submitted + missing must equal "
                      "answerable + refusal_total")
    for rate, hit, total in RATE_FIELDS:
        value = row.get(rate)
        expected = (counts[hit] / counts[total]) if counts[total] else None
        if expected is None:
            if value is not None:
                errors.append(f"{where}.{rate} must be null when "
                              f"{total} is 0")
        elif (not isinstance(value, (int, float))
              or isinstance(value, bool) or not math.isfinite(value)
              or abs(value - expected) > 1e-9):
            errors.append(f"{where}.{rate} does not recompute from "
                          f"{hit}/{total}")
    return counts


def check_score(record, blind_result=None, expected=100):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "not_scored", "errors": [], **base}
    if not isinstance(record, dict):
        return {"verdict": "invalid",
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    threshold = record.get("threshold")
    if threshold != FROZEN_THRESHOLD:
        errors.append("threshold must be the frozen 0.40 "
                      "(drift after seeing scores is invalid)")
    scorer = record.get("scorer")
    if not isinstance(scorer, str) or not scorer.strip():
        errors.append("scorer must be a non-empty string")
        scorer = None
    for seat in ("collector", "seal_holder", "prepared_by", "judge"):
        other = record.get(seat)
        if other is not None and scorer and other == scorer:
            errors.append(f"scorer must differ from {seat} "
                          "(known-mapping seats cannot score)")
    for field in ("blind_package_hash", "gold_hash", "result_hash"):
        value = record.get(field)
        if not isinstance(value, str) or not HASH_RE.match(value):
            errors.append(f"{field} must be 64-char lowercase sha256 hex")
    if len({record.get(f) for f in
            ("blind_package_hash", "gold_hash", "result_hash")}) < 3:
        errors.append("blind_package/gold/result hashes must differ")
    scored_at = _ts(record.get("scored_at"), "scored_at", errors)
    sealed_at = _ts(record.get("sealed_at"), "sealed_at", errors,
                    required=False)
    if scored_at and sealed_at and scored_at < sealed_at:
        errors.append("scored_at must not precede sealed_at")
    if record.get("unblinded_at") is not None:
        errors.append("unblinded_at present: a scoring record is "
                      "pre-unblind; use unblind_check for that record")
    gold_questions = _count(record.get("gold_questions"),
                            "gold_questions", errors)
    answerable = _count(record.get("answerable"), "answerable", errors)
    refusal = _count(record.get("refusal"), "refusal", errors)
    excluded = record.get("excluded_missing_corpus")
    if (not isinstance(excluded, list)
            or any(not isinstance(q, str) or not q.strip()
                   for q in excluded)):
        errors.append("excluded_missing_corpus must be a list of qids")
        excluded = []
    elif len(set(excluded)) != len(excluded):
        errors.append("excluded_missing_corpus has duplicates")
    if None not in (gold_questions, answerable, refusal):
        if answerable + refusal + len(excluded) != gold_questions:
            errors.append("answerable + refusal + excluded must equal "
                          "gold_questions")
        if expected is not None and gold_questions != expected:
            errors.append(f"gold_questions must equal expected {expected}")
    per_label = record.get("per_label")
    counts = {}
    if not isinstance(per_label, dict) or set(per_label) != set(LABELS):
        errors.append("per_label must have exactly labels A and B")
        per_label = per_label if isinstance(per_label, dict) else {}
    for label in LABELS:
        if label in per_label:
            counts[label] = _check_label(label, per_label[label], errors)
    complete = None
    if len(counts) == 2 and all(
            c and None not in [c[f] for f in COUNT_FIELDS]
            for c in counts.values()):
        a, b = counts["A"], counts["B"]
        for field in ("answerable", "cross_lang_total", "refusal_total"):
            if a[field] != b[field]:
                errors.append(f"per_label denominators differ on {field}")
            if answerable is not None and field == "answerable" \
                    and a[field] != answerable:
                errors.append("per_label answerable must equal record "
                              "answerable")
            if refusal is not None and field == "refusal_total" \
                    and a[field] != refusal:
                errors.append("per_label refusal_total must equal "
                              "record refusal")
        gap = record.get("top1_gap")
        if gap != abs(a["top1_hits"] - b["top1_hits"]):
            errors.append("top1_gap does not recompute from per_label")
        wins = record.get("per_question_top1")
        if not isinstance(wins, dict) or set(wins) != {"A", "B", "tie",
                                                        "neither"}:
            errors.append("per_question_top1 must have A/B/tie/neither")
        else:
            w = {k: _count(wins.get(k), f"per_question_top1.{k}", errors)
                 for k in wins}
            if None not in w.values():
                if sum(w.values()) != a["answerable"]:
                    errors.append("per_question_top1 must sum to answerable")
                if w["A"] + w["tie"] != a["top1_hits"]:
                    errors.append("per_question A + tie must equal "
                                  "A top1_hits")
                if w["B"] + w["tie"] != b["top1_hits"]:
                    errors.append("per_question B + tie must equal "
                                  "B top1_hits")
        complete = not a["missing"] and not b["missing"]
        if record.get("complete") is not complete:
            errors.append("complete flag does not match missing lists")
        expected_verdict = "pending_unblind" if complete else "incomplete"
        if record.get("verdict") != expected_verdict:
            errors.append(f"record verdict must be {expected_verdict} "
                          "(blind scoring never declares pass/fail)")
    if blind_result is not None:
        if not isinstance(blind_result, dict):
            errors.append("blind_result must be an object")
        else:
            for field in ("threshold", "gold_questions", "answerable",
                          "refusal", "top1_gap", "per_question_top1",
                          "per_label", "verdict", "complete"):
                if record.get(field) != blind_result.get(field):
                    errors.append(f"record.{field} differs from "
                                  "blind_result (archive drift)")
    if errors:
        verdict = "invalid"
    elif not complete:
        verdict = "incomplete"
    else:
        verdict = "score_ready"
    return {"verdict": verdict, "complete": bool(complete) and not errors,
            "errors": errors, **base}


def main(argv=None):
    ap = argparse.ArgumentParser(description="语义盲分记录校验（只本地）")
    ap.add_argument("record", nargs="?", help="scoring record JSON")
    ap.add_argument("--blind-result", help="blind_score output JSON")
    ap.add_argument("--expected", type=int, default=100)
    args = ap.parse_args(argv)
    if not args.record:
        print("not_scored contrast=0/100 true=0/68")
        return 1
    try:
        record = json.loads(Path(args.record).read_text(encoding="utf-8"))
        blind = (json.loads(Path(args.blind_result).read_text(
            encoding="utf-8")) if args.blind_result else None)
    except (OSError, ValueError) as exc:
        print(json.dumps({"ok": False, "error": str(exc)},
                         ensure_ascii=False))
        return 2
    report = check_score(record, blind, expected=args.expected)
    report["ok"] = report["verdict"] == "score_ready"
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
