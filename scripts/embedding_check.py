#!/usr/bin/env python3
"""Validate the embedding-run register for semantic contrast.

Local only. Distinct from neighbours: chunk_check validates how
documents were split, rerank_check the rerank stage, score_check
relevance scores; this tool validates embedding runs themselves --
the vectors a model produced for a case must match the declared
dimension, must not be zero vectors, and if the run claims
normalised vectors their sampled norms must actually be ~1.
The register never carries raw vectors: offsets/hashes/norms
only, so it cannot leak the corpus it describes.

Rules: run ids are semantic-embedding-<n>, unique and strictly
increasing; case_ref is real text and unique; embedded_at is
non-decreasing in register order and must carry a timezone.
Status completed: model is real text, dimension is a positive
int (>=8), vector_count is a positive int, sample_norms is a
non-empty list of finite positive numbers no longer than
vector_count, zero_vector_count is 0, input_hash is 64-hex and
unique per model. If normalized is true every sampled norm must
lie in [0.99, 1.01]; if false, norms must not all be ~1 while
claiming unnormalised is allowed (no claim either way is made).
Status failed/skipped: a real-text reason is required and
sample_norms must be null -- a failed embedding must not carry
norms it never produced; such runs are named and the verdict is
embedding_attention, never valid. Declared total / completed /
failed / skipped counts and embedding_hash (canonical JSON of
the run list) must match derived values. Absent/empty register
is honest no_embedding_record, not proof embedding works.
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
RUN_ID_RE = re.compile(r"^semantic-embedding-([1-9][0-9]*)$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer",
             "vector", "vectors", "embedding", "embeddings",
             "embedding_values", "raw_vector"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def embedding_hash(runs):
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


def _parse_time(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp")
        return None
    text = value.strip()
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not a valid ISO timestamp")
        return None
    if parsed.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return parsed


def _result(verdict, errors, attention_ids=None):
    return {
        "item": ITEM,
        "verdict": verdict,
        "errors": errors,
        "attention_ids": attention_ids or [],
        "true_number": "0/68",
        "contrast": "0/100",
        "flips_true_number": False,
        "price": None,
    }


def check_embedding(record):
    errors = []
    if record is None:
        return _result("no_embedding_record",
                       ["no embedding register supplied"])
    if not isinstance(record, dict):
        return _result("embedding_invalid",
                       ["register must be an object"])
    _forbidden(record, "register", errors)
    if record.get("item") != ITEM:
        errors.append(f"item must be {ITEM}")
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("synthetic") is True:
        errors.append("synthetic register never counts")
    if record.get("flips_true_number") is True:
        errors.append("flips_true_number claim is not allowed")
    runs = record.get("runs")
    if not isinstance(runs, list) or not runs:
        errors.append("runs must be a non-empty list")
        return _result("no_embedding_record", errors)

    seen_ids = set()
    seen_cases = set()
    seen_model_hash = set()
    last_number = 0
    last_time = None
    counts = {"completed": 0, "failed": 0, "skipped": 0}
    attention_ids = []

    for index, run in enumerate(runs):
        where = f"runs[{index}]"
        if not isinstance(run, dict):
            errors.append(f"{where} must be an object")
            continue
        run_id = run.get("run_id")
        match = RUN_ID_RE.match(run_id) if isinstance(run_id, str) else None
        if not match:
            errors.append(f"{where}.run_id must be semantic-embedding-<n>")
        else:
            number = int(match.group(1))
            if run_id in seen_ids:
                errors.append(f"{where}.run_id duplicates {run_id}")
            seen_ids.add(run_id)
            if number <= last_number:
                errors.append(f"{where}.run_id is not strictly increasing")
            last_number = max(last_number, number)
        case_ref = _real_text(run.get("case_ref"),
                              f"{where}.case_ref", errors)
        if case_ref is not None:
            if case_ref in seen_cases:
                errors.append(f"{where}.case_ref duplicates {case_ref}")
            seen_cases.add(case_ref)
        embedded_at = _parse_time(run.get("embedded_at"),
                                  f"{where}.embedded_at", errors)
        if embedded_at is not None:
            if last_time is not None and embedded_at < last_time:
                errors.append(f"{where}.embedded_at goes backwards")
            last_time = embedded_at
        for flag in ("contains_credential", "contains_sealed_answer"):
            if run.get(flag) is not False:
                errors.append(f"{where}.{flag} must be explicit false")
        status = run.get("status")
        if status not in STATUSES:
            errors.append(f"{where}.status must be one of {STATUSES}")
            continue
        counts[status] += 1
        if status in ("failed", "skipped"):
            attention_ids.append(run_id)
            _real_text(run.get("reason"), f"{where}.reason", errors)
            if run.get("sample_norms") is not None:
                errors.append(
                    f"{where}.sample_norms must be null when {status}")
            continue
        # completed
        if run.get("reason") is not None:
            errors.append(f"{where}.reason must be null when completed")
        model = _real_text(run.get("model"), f"{where}.model", errors)
        dimension = run.get("dimension")
        if not _is_int(dimension) or dimension < 8:
            errors.append(f"{where}.dimension must be an int >= 8")
        vector_count = run.get("vector_count")
        if not _is_int(vector_count) or vector_count < 1:
            errors.append(f"{where}.vector_count must be a positive int")
        zero_count = run.get("zero_vector_count")
        if not _is_int(zero_count) or zero_count != 0:
            errors.append(
                f"{where}.zero_vector_count must be 0 when completed")
        input_hash = run.get("input_hash")
        if not isinstance(input_hash, str) or not HASH_RE.match(input_hash):
            errors.append(f"{where}.input_hash must be 64-hex")
        elif model is not None:
            pair = (model, input_hash)
            if pair in seen_model_hash:
                errors.append(
                    f"{where} duplicates model+input_hash embedding")
            seen_model_hash.add(pair)
        normalized = run.get("normalized")
        if not isinstance(normalized, bool):
            errors.append(f"{where}.normalized must be explicit bool")
        norms = run.get("sample_norms")
        if not isinstance(norms, list) or not norms:
            errors.append(f"{where}.sample_norms must be non-empty")
        else:
            if _is_int(vector_count) and len(norms) > vector_count:
                errors.append(
                    f"{where}.sample_norms longer than vector_count")
            for pos, norm in enumerate(norms):
                if (isinstance(norm, bool)
                        or not isinstance(norm, (int, float))
                        or not math.isfinite(norm) or norm <= 0):
                    errors.append(
                        f"{where}.sample_norms[{pos}] must be finite > 0")
                elif normalized is True and not 0.99 <= norm <= 1.01:
                    errors.append(
                        f"{where}.sample_norms[{pos}]={norm} "
                        "contradicts normalized claim")

    declared = {
        "declared_total": len(runs),
        "declared_completed": counts["completed"],
        "declared_failed": counts["failed"],
        "declared_skipped": counts["skipped"],
    }
    for field, expected in declared.items():
        value = record.get(field)
        if not _is_int(value) or value != expected:
            errors.append(f"{field} must equal derived {expected}")
    if record.get("embedding_hash") != embedding_hash(runs):
        errors.append("embedding_hash does not recompute")

    if errors:
        return _result("embedding_invalid", errors, attention_ids)
    if attention_ids:
        return _result("embedding_attention", [], attention_ids)
    return _result("embedding_valid", [], attention_ids)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?",
                        help="embedding register JSON; omit for dry run")
    args = parser.parse_args(argv)
    if not args.path:
        result = check_embedding(None)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 1
    try:
        record = json.loads(Path(args.path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        print(json.dumps(_result("embedding_unreadable", [str(exc)]),
                         ensure_ascii=False, indent=2))
        return 2
    result = check_embedding(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "embedding_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
