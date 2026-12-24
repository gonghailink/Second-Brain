#!/usr/bin/env python3
"""Validate the rerank-run register for semantic contrast.

Local only. Distinct from neighbours: score_check validates
relevance scores, calibration_check why a threshold was chosen,
route_check which retrieval route ran; this tool validates the
rerank stage itself -- a reranker may only reorder the candidate
set it was given. It must never drop a candidate, invent one, or
duplicate one (truncation to top-k is a separate stage and must
not hide inside a rerank record), its scores must be
non-increasing along the output order, and tied scores must keep
the original retrieval order (stable tie-break), so equal-scored
documents are never shuffled arbitrarily between runs.

Rules: run ids are semantic-rerank-<n>, unique and strictly
increasing; case_ref is real text and unique; ran_at is
non-decreasing in register order and must carry a timezone.
Status completed: input_doc_refs holds at least two unique real
doc refs in retrieval order; output is a list of
{doc_ref, score} forming an exact permutation of the input --
dropped, added and duplicated docs are named. Scores are finite
numbers (bool is not a number), non-increasing along the output,
ties preserving input order. declared_moved (docs whose rank
changed) and declared_top1_changed, when declared, must
recompute exactly. Status failed/skipped: a real-text reason is
required and output must be null -- a failed rerank must not
carry a ranking it never produced; such runs are named and the
verdict is rerank_attention, never valid. Declared total /
completed / failed / skipped counts and rerank_hash (canonical
JSON of the run list) must match derived values. Absent/empty
register is honest no_rerank_record, not proof reranking works.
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
from datetime import datetime, timezone
from pathlib import Path

ITEM = "semantic_contrast100"
RUN_ID_RE = re.compile(r"^semantic-rerank-([1-9][0-9]*)$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
STATUSES = ("completed", "failed", "skipped")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def rerank_hash(runs):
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
    return value


def _timestamp(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO date or datetime")
        return None
    text = value.strip()
    try:
        if DATE_RE.match(text):
            return datetime.strptime(text, "%Y-%m-%d").replace(
                tzinfo=timezone.utc)
        parsed = datetime.fromisoformat(
            text.replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not a valid ISO timestamp")
        return None
    if parsed.tzinfo is None:
        errors.append(f"{field} datetime must carry a timezone")
        return None
    return parsed.astimezone(timezone.utc)


def _check_completed(run, where, errors):
    inputs = run.get("input_doc_refs")
    if not isinstance(inputs, list) or len(inputs) < 2:
        errors.append(f"{where}.input_doc_refs must list at "
                      "least two candidates (reranking one "
                      "document proves nothing)")
        return
    seen_in = set()
    for j, ref in enumerate(inputs):
        if _real_text(ref, f"{where}.input_doc_refs[{j}]",
                      errors) is None:
            continue
        if ref in seen_in:
            errors.append(f"{where}.input_doc_refs duplicates "
                          f"{ref}")
        seen_in.add(ref)
    output = run.get("output")
    if not isinstance(output, list) or not output:
        errors.append(f"{where}.output must be a non-empty list "
                      "for a completed rerank")
        return
    out_refs = []
    scores = []
    for j, item in enumerate(output):
        owhere = f"{where}.output[{j}]"
        if not isinstance(item, dict):
            errors.append(f"{owhere} must be an object")
            continue
        ref = _real_text(item.get("doc_ref"),
                         f"{owhere}.doc_ref", errors)
        score = item.get("score")
        if isinstance(score, bool) \
                or not isinstance(score, (int, float)) \
                or not math.isfinite(score):
            errors.append(f"{owhere}.score must be a finite "
                          "number")
            score = None
        if ref is not None:
            out_refs.append(ref)
            scores.append(score)
    dupes = sorted({r for r in out_refs
                    if out_refs.count(r) > 1})
    if dupes:
        errors.append(f"{where}.output duplicates {dupes} "
                      "(a reranker never duplicates a doc)")
    dropped = [r for r in inputs if r not in out_refs]
    if dropped:
        errors.append(f"{where}.output dropped {dropped} "
                      "(rerank reorders only; truncation is a "
                      "separate stage, never hidden here)")
    added = [r for r in out_refs if r not in seen_in]
    if added:
        errors.append(f"{where}.output invented {added} "
                      "(not in the candidate set)")
    if dupes or dropped or added:
        return
    for j in range(1, len(scores)):
        if scores[j] is None or scores[j - 1] is None:
            continue
        if scores[j] > scores[j - 1]:
            errors.append(f"{where}.output scores increase at "
                          f"position {j} ({scores[j - 1]} -> "
                          f"{scores[j]}); output order must be "
                          "non-increasing")
        elif scores[j] == scores[j - 1]:
            prev_ref, ref = out_refs[j - 1], out_refs[j]
            if inputs.index(prev_ref) > inputs.index(ref):
                errors.append(
                    f"{where}.output tie at position {j} "
                    f"({prev_ref} before {ref}) breaks the "
                    "stable tie-break: equal scores keep "
                    "retrieval order")
    moved = sum(1 for j, ref in enumerate(out_refs)
                if inputs.index(ref) != j)
    declared_moved = run.get("declared_moved")
    if declared_moved is not None and (
            isinstance(declared_moved, bool)
            or declared_moved != moved):
        errors.append(f"{where}.declared_moved "
                      f"{declared_moved!r} does not recompute "
                      f"(derived {moved})")
    top1_changed = bool(out_refs) and out_refs[0] != inputs[0]
    declared_top1 = run.get("declared_top1_changed")
    if declared_top1 is not None \
            and declared_top1 is not top1_changed:
        errors.append(f"{where}.declared_top1_changed "
                      f"{declared_top1!r} does not recompute "
                      f"(derived {top1_changed})")


def check_rerank(record):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_rerank_record", "runs": 0,
             "completed": 0, "failed": 0, "skipped": 0,
             "attention_ids": [], "errors": [], **base,
             "note": "无重排登记≠重排可用；真数仍 0/68。"}
    if record is None:
        return dict(empty)
    if not isinstance(record, dict):
        return {"verdict": "invalid", "runs": 0, "completed": 0,
                "failed": 0, "skipped": 0, "attention_ids": [],
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "runs": 0,
                "completed": 0, "failed": 0, "skipped": 0,
                "attention_ids": [], "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("item") not in (None, ITEM):
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("flips_true_number") is True:
        errors.append("rerank never flips the true number")
    runs = record.get("runs")
    if runs is None or runs == []:
        if errors:
            return {"verdict": "invalid", "runs": 0,
                    "completed": 0, "failed": 0, "skipped": 0,
                    "attention_ids": [], "errors": errors,
                    **base}
        return dict(empty)
    if not isinstance(runs, list):
        return {"verdict": "invalid", "runs": 0, "completed": 0,
                "failed": 0, "skipped": 0, "attention_ids": [],
                "errors": errors + ["runs must be a list"],
                **base}

    seen_ids = set()
    seen_refs = set()
    prev_num = 0
    prev_ran = None
    completed = failed = skipped = 0
    attention_ids = []
    for i, run in enumerate(runs):
        where = f"runs[{i}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        rid = run.get("run_id")
        m = RUN_ID_RE.match(rid) if isinstance(rid, str) else None
        if not m:
            errors.append(f"{where}.run_id must be "
                          "semantic-rerank-<n>")
            continue
        num = int(m.group(1))
        if rid in seen_ids:
            errors.append(f"{where}.run_id duplicates {rid}")
        seen_ids.add(rid)
        if num <= prev_num:
            errors.append(f"{where}.run_id not strictly "
                          "increasing")
        prev_num = max(prev_num, num)
        ref = _real_text(run.get("case_ref"),
                         f"{where}.case_ref", errors)
        if ref is not None:
            if ref in seen_refs:
                errors.append(f"{where}.case_ref duplicates "
                              f"{ref}")
            seen_refs.add(ref)
        _real_text(run.get("reranker"),
                   f"{where}.reranker", errors)
        if run.get("contains_credential") is not False:
            errors.append(f"{where}.contains_credential must "
                          "be explicitly false")
        if run.get("contains_sealed_answer") is not False:
            errors.append(f"{where}.contains_sealed_answer "
                          "must be explicitly false")
        ran = _timestamp(run.get("ran_at"),
                         f"{where}.ran_at", errors)
        if ran is not None:
            if prev_ran is not None and ran < prev_ran:
                errors.append(f"{where}.ran_at goes backwards "
                              "in register order")
            prev_ran = ran
        latency = run.get("latency_ms")
        if latency is not None and (
                isinstance(latency, bool)
                or not isinstance(latency, int)
                or latency < 0):
            errors.append(f"{where}.latency_ms must be a "
                          "non-negative integer")
        status = run.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of "
                          f"{STATUSES}")
            continue
        if status == "completed":
            completed += 1
            if run.get("reason") is not None:
                errors.append(f"{where} completed run must not "
                              "carry a failure/skip reason")
            _check_completed(run, where, errors)
        else:
            if status == "failed":
                failed += 1
            else:
                skipped += 1
            attention_ids.append(rid)
            _real_text(run.get("reason"),
                       f"{where}.reason", errors)
            if run.get("output") is not None:
                errors.append(f"{where} {status} run must "
                              "carry null output (no ranking "
                              "it never produced)")

    for field, derived in (("declared_total", len(runs)),
                           ("declared_completed", completed),
                           ("declared_failed", failed),
                           ("declared_skipped", skipped)):
        claimed = record.get(field)
        if claimed is not None and (
                isinstance(claimed, bool)
                or claimed != derived):
            errors.append(f"{field} differs from the derived "
                          "count (hiding a failed rerank "
                          "breaks the count)")
    declared_hash = record.get("rerank_hash")
    if declared_hash is not None and \
            declared_hash != rerank_hash(runs):
        errors.append("rerank_hash does not recompute from "
                      "the run list (silent edit)")
    if errors:
        verdict = "invalid"
    elif attention_ids:
        verdict = "rerank_attention"
    else:
        verdict = "rerank_valid"
    return {"verdict": verdict, "runs": len(runs),
            "completed": completed, "failed": failed,
            "skipped": skipped,
            "attention_ids": attention_ids,
            "errors": errors, **base,
            "note": "重排登记对版≠已重排≠已翻数；"
                    "真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义重排运行登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="rerank JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_rerank_record",
                          "note": "no rerank record; "
                                  "contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(
            encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable",
                          "error": str(exc)},
                         ensure_ascii=False))
        return 2
    result = check_rerank(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "rerank_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
