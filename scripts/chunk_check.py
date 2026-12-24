#!/usr/bin/env python3
"""Validate the document-chunking register for semantic contrast.

Local only. Distinct from neighbours: dedup_check validates
duplicate documents, rerank_check the rerank stage, freshness_check
source age; this tool validates the chunking stage itself -- how a
source document was split before embedding. A chunker must cover
the whole source: first chunk starts at 0, last chunk ends exactly
at source_length_chars (a dropped tail is named, never silently
unsearchable), consecutive chunks leave no gap, overlap never
exceeds the declared maximum, every chunk makes progress (no
duplicate chunk re-ingested), and no chunk exceeds the declared
chunk size. Chunks carry offsets and a content hash only, never
raw text, so the register cannot leak the corpus it describes.

Rules: run ids are semantic-chunk-<n>, unique and strictly
increasing; (doc_ref, chunker_version) pairs are unique -- the
same document re-chunked by a new version is a new run, the same
version twice is double ingestion. chunked_at is non-decreasing
in register order and must carry a timezone. Status completed:
source_length_chars, chunk_size_chars and max_overlap_chars are
positive/valid integers with max_overlap < chunk_size; chunks is
a non-empty list with sequential index from 0, integer offsets
0 <= start < end <= source_length, length <= chunk_size, first
start 0, last end == source_length, next start > previous start
and next end > previous end, gap (next start > previous end)
named, overlap (previous end - next start) <= max_overlap.
chunk_hash is 64-hex and unique across the run. token_count is
all-or-none across chunks; declared_chunk_count,
declared_total_chunk_chars and declared_total_tokens, when
declared, must recompute exactly. Status failed/skipped: a
real-text reason is required and chunks must be null -- a failed
chunking must not carry chunks it never produced; such runs are
named and the verdict is chunk_attention, never valid. Declared
total / completed / failed / skipped counts and chunk_register_hash
(canonical JSON of the run list) must match derived values.
Absent/empty register is honest no_chunk_record, not proof
chunking works. flips_true_number always False, true number
still 0/68, contrast 0/100, price null. Synthetic never counts.
Exit 0 valid, 1 invalid/no record/synthetic/attention,
2 unreadable.
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ITEM = "semantic_contrast100"
RUN_ID_RE = re.compile(r"^semantic-chunk-([1-9][0-9]*)$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HASH_RE = re.compile(r"^[0-9a-f]{64}$")
STATUSES = ("completed", "failed", "skipped")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "sealed_answer"}
RAW_TEXT_FIELDS = {"text", "content", "raw_text", "body"}
PLACEHOLDERS = {"todo", "tbd", "pending", "n/a", "none", "-",
                "待定", "待补"}


def chunk_hash(runs):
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


def _int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def _check_completed(run, where, errors):
    source_len = run.get("source_length_chars")
    chunk_size = run.get("chunk_size_chars")
    max_overlap = run.get("max_overlap_chars")
    config_ok = True
    if not _int(source_len) or source_len <= 0:
        errors.append(f"{where}.source_length_chars must be a "
                      "positive integer")
        config_ok = False
    if not _int(chunk_size) or chunk_size <= 0:
        errors.append(f"{where}.chunk_size_chars must be a "
                      "positive integer")
        config_ok = False
    if not _int(max_overlap) or max_overlap < 0:
        errors.append(f"{where}.max_overlap_chars must be a "
                      "non-negative integer")
        config_ok = False
    if config_ok and max_overlap >= chunk_size:
        errors.append(f"{where}.max_overlap_chars must be "
                      "smaller than chunk_size_chars (overlap "
                      "at or above chunk size never advances)")
        config_ok = False
    chunks = run.get("chunks")
    if not isinstance(chunks, list) or not chunks:
        errors.append(f"{where}.chunks must be a non-empty list "
                      "for a completed chunking")
        return
    seen_hashes = set()
    spans = []
    total_chars = 0
    token_counts = []
    for j, chunk in enumerate(chunks):
        cwhere = f"{where}.chunks[{j}]"
        if not isinstance(chunk, dict):
            errors.append(f"{cwhere} must be an object")
            continue
        for field in RAW_TEXT_FIELDS:
            if field in chunk:
                errors.append(f"{cwhere}.{field} raw text must "
                              "not ride in the register "
                              "(offsets and hash only)")
        if chunk.get("index") != j or isinstance(
                chunk.get("index"), bool):
            errors.append(f"{cwhere}.index must be {j} "
                          "(sequential from 0)")
        start, end = chunk.get("start"), chunk.get("end")
        if not _int(start) or not _int(end):
            errors.append(f"{cwhere}.start/end must be integers")
            continue
        if start < 0 or end <= start:
            errors.append(f"{cwhere} span [{start},{end}) is "
                          "empty or negative")
            continue
        if config_ok and end > source_len:
            errors.append(f"{cwhere} end {end} exceeds "
                          f"source_length_chars {source_len}")
        if config_ok and end - start > chunk_size:
            errors.append(f"{cwhere} length {end - start} "
                          f"exceeds chunk_size_chars "
                          f"{chunk_size}")
        spans.append((start, end))
        total_chars += end - start
        chash = chunk.get("chunk_hash")
        if not isinstance(chash, str) or not HASH_RE.match(chash):
            errors.append(f"{cwhere}.chunk_hash must be "
                          "64-hex")
        elif chash in seen_hashes:
            errors.append(f"{cwhere}.chunk_hash duplicates an "
                          "earlier chunk (same content "
                          "re-ingested)")
        else:
            seen_hashes.add(chash)
        tokens = chunk.get("token_count")
        if tokens is not None:
            if not _int(tokens) or tokens <= 0:
                errors.append(f"{cwhere}.token_count must be "
                              "a positive integer")
            else:
                token_counts.append(tokens)
    if len(spans) != len(chunks):
        return
    if spans[0][0] != 0:
        errors.append(f"{where}.chunks[0] starts at "
                      f"{spans[0][0]}, not 0 (head of the "
                      "source would be unsearchable)")
    if config_ok and spans[-1][1] != source_len:
        errors.append(f"{where} last chunk ends at "
                      f"{spans[-1][1]}, not source_length_chars "
                      f"{source_len} (dropped tail is named, "
                      "never silently unsearchable)")
    for j in range(1, len(spans)):
        prev_start, prev_end = spans[j - 1]
        start, end = spans[j]
        if start <= prev_start or end <= prev_end:
            errors.append(f"{where}.chunks[{j}] makes no "
                          "progress over the previous chunk "
                          "(duplicate or backwards span)")
        if start > prev_end:
            errors.append(f"{where}.chunks[{j}] leaves a gap "
                          f"[{prev_end},{start}) uncovered")
        elif config_ok and prev_end - start > max_overlap:
            errors.append(f"{where}.chunks[{j}] overlap "
                          f"{prev_end - start} exceeds "
                          f"max_overlap_chars {max_overlap}")
    if token_counts and len(token_counts) != len(chunks):
        errors.append(f"{where} token_count is all-or-none "
                      "across chunks (partial token counts "
                      "cannot be totalled honestly)")
    declared_count = run.get("declared_chunk_count")
    if declared_count is not None and (
            isinstance(declared_count, bool)
            or declared_count != len(chunks)):
        errors.append(f"{where}.declared_chunk_count "
                      f"{declared_count!r} does not recompute "
                      f"(derived {len(chunks)})")
    declared_chars = run.get("declared_total_chunk_chars")
    if declared_chars is not None and (
            isinstance(declared_chars, bool)
            or declared_chars != total_chars):
        errors.append(f"{where}.declared_total_chunk_chars "
                      f"{declared_chars!r} does not recompute "
                      f"(derived {total_chars})")
    declared_tokens = run.get("declared_total_tokens")
    if declared_tokens is not None:
        derived_tokens = (sum(token_counts)
                          if len(token_counts) == len(chunks)
                          else None)
        if isinstance(declared_tokens, bool) \
                or declared_tokens != derived_tokens:
            errors.append(f"{where}.declared_total_tokens "
                          f"{declared_tokens!r} does not "
                          f"recompute (derived "
                          f"{derived_tokens})")


def check_chunk(record):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    empty = {"verdict": "no_chunk_record", "runs": 0,
             "completed": 0, "failed": 0, "skipped": 0,
             "attention_ids": [], "errors": [], **base,
             "note": "无切块登记≠切块可用；真数仍 0/68。"}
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
        errors.append("chunking never flips the true number")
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
    seen_pairs = set()
    prev_num = 0
    prev_at = None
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
                          "semantic-chunk-<n>")
            continue
        num = int(m.group(1))
        if rid in seen_ids:
            errors.append(f"{where}.run_id duplicates {rid}")
        seen_ids.add(rid)
        if num <= prev_num:
            errors.append(f"{where}.run_id not strictly "
                          "increasing")
        prev_num = max(prev_num, num)
        doc_ref = _real_text(run.get("doc_ref"),
                             f"{where}.doc_ref", errors)
        version = _real_text(run.get("chunker_version"),
                             f"{where}.chunker_version", errors)
        if doc_ref is not None and version is not None:
            pair = (doc_ref, version)
            if pair in seen_pairs:
                errors.append(f"{where} doc_ref+chunker_version "
                              f"{pair} already chunked (double "
                              "ingestion)")
            seen_pairs.add(pair)
        if run.get("contains_credential") is not False:
            errors.append(f"{where}.contains_credential must "
                          "be explicitly false")
        if run.get("contains_sealed_answer") is not False:
            errors.append(f"{where}.contains_sealed_answer "
                          "must be explicitly false")
        at = _timestamp(run.get("chunked_at"),
                        f"{where}.chunked_at", errors)
        if at is not None:
            if prev_at is not None and at < prev_at:
                errors.append(f"{where}.chunked_at goes "
                              "backwards in register order")
            prev_at = at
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
            if run.get("chunks") is not None:
                errors.append(f"{where} {status} run must "
                              "carry null chunks (no chunks "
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
                          "count (hiding a failed chunking "
                          "breaks the count)")
    declared_hash = record.get("chunk_register_hash")
    if declared_hash is not None and \
            declared_hash != chunk_hash(runs):
        errors.append("chunk_register_hash does not recompute from "
                      "the run list (silent edit)")
    if errors:
        verdict = "invalid"
    elif attention_ids:
        verdict = "chunk_attention"
    else:
        verdict = "chunk_valid"
    return {"verdict": verdict, "runs": len(runs),
            "completed": completed, "failed": failed,
            "skipped": skipped,
            "attention_ids": attention_ids,
            "errors": errors, **base,
            "note": "切块登记对版≠已切块≠已翻数；"
                    "真数仍 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(
        description="语义文档切块登记校验（只本地）")
    ap.add_argument("record", nargs="?", help="chunk JSON")
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "no_chunk_record",
                          "note": "no chunk record; "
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
    result = check_chunk(record)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "chunk_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
