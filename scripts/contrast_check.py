#!/usr/bin/env python3
"""Validate the contrast side of semantic contrast-100. Local only.

Discipline (CANDIDATE-PLAN 2026-12-24, contrast route decision):
route A = Exa official API via gw read-only whitelist, route B = Exa
official MCP via gw whitelist -- both need a new key, which is a
credential reserved domain: key approval + gw whitelist registration
must be recorded before collection counts. Route C = substitute
contrast (rerank-only / BM25 baseline): the pass-line definition of
"contrast side" must be re-registered first, otherwise a run does
not count toward closure. Route D = manual web search: excluded,
never valid. BM25 must never impersonate the contrast engine.
Contrast rows are collected for all questions including refusal
(gold=NONE) ones, retries capped at 2 then explicitly missing.
With --ours, the two sides must pair question-for-question and may
not share a raw response hash (same raw response cannot be both
sides). This tool never collects, never networks, never reads a
key, and never flips the true number (0/68, contrast 0/100):
contrast_ready only means the contrast side is in format and the
route is approved -- not sealed, not scored, not a pass.
Exit 0 = contrast_ready, 1 = hold/incomplete/invalid/not_collected,
2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "key", "seal_key"}
ROUTES = {"A", "B", "C", "D"}
KEY_ROUTES = {"A", "B"}
MAX_RETRIES = 2
TOP_K = 5


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden "
                              "(no key content/credentials)")
            _forbidden(v, f"{where}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _forbidden(v, f"{where}[{i}]", errors)


def _ts(value, field, errors):
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{field} must be an ISO timestamp string")
        return None
    try:
        dt = datetime.datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        errors.append(f"{field} is not ISO datetime")
        return None
    if dt.tzinfo is None:
        errors.append(f"{field} must carry a timezone")
        return None
    return dt


def _rows(rows, route, errors, label):
    """Validate one side's rows; return {qid: row} for real rows."""
    seen, synthetic = {}, 0
    if not isinstance(rows, list):
        errors.append(f"{label} rows must be a list")
        return seen, synthetic
    for i, row in enumerate(rows):
        where = f"{label}[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        _forbidden(row, where, errors)
        if row.get("synthetic") is True:
            synthetic += 1
            continue
        qid = row.get("qid")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{where}.qid must be a non-empty string")
            continue
        qid = qid.strip()
        if qid in seen:
            errors.append(f"{where} duplicate qid {qid}")
            continue
        seen[qid] = row
        if label == "contrast" and route in ROUTES \
                and row.get("route") != route:
            errors.append(f"{where}.route {row.get('route')!r} != "
                          f"decided route {route!r}")
        provider = str(row.get("provider", "")).strip().lower()
        if label == "contrast" and route in KEY_ROUTES \
                and provider in ("bm25", "baseline"):
            errors.append(f"{where} BM25/baseline must not impersonate "
                          "the contrast engine")
        retries = row.get("retries", 0)
        if not isinstance(retries, int) or isinstance(retries, bool) \
                or not 0 <= retries <= MAX_RETRIES:
            errors.append(f"{where}.retries must be int 0..{MAX_RETRIES}")
            retries = 0
        status = row.get("status", "collected")
        if status not in ("collected", "missing"):
            errors.append(f"{where}.status must be collected|missing")
            continue
        top, scores = row.get("top"), row.get("scores")
        if status == "missing":
            if retries != MAX_RETRIES:
                errors.append(f"{where} missing before retry cap exhausted")
            if top not in ([], None) or scores not in ([], None):
                errors.append(f"{where} missing row must carry empty top/scores")
            continue
        if not isinstance(top, list) or not 1 <= len(top) <= TOP_K \
                or any(not isinstance(t, str) or not t.strip() for t in top):
            errors.append(f"{where}.top must be 1..{TOP_K} non-empty doc ids")
            top = top if isinstance(top, list) else []
        if len(set(top)) != len(top):
            errors.append(f"{where}.top has duplicate doc ids")
        if not isinstance(scores, list) or len(scores) != len(top) or any(
                not isinstance(s, (int, float)) or isinstance(s, bool)
                for s in scores):
            errors.append(f"{where}.scores must be numbers, same length as top")
        _ts(row.get("collected_at"), f"{where}.collected_at", errors)
        h = row.get("response_hash")
        if not isinstance(h, str) or not HASH_RE.match(h):
            errors.append(f"{where}.response_hash must be 64-char "
                          "lowercase sha256 hex")
    return seen, synthetic


def check_contrast(record, contrast_rows=None, ours_rows=None,
                   expected=100, refusal_qids=()):
    errors, holds = [], []
    if not isinstance(record, dict):
        return {"verdict": "invalid", "errors": ["record must be an object"],
                "holds": [], "flips_true_number": False}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    route = record.get("route")
    if route not in ROUTES:
        errors.append(f"route {route!r} must be one of A/B/C/D")
    elif route == "D":
        errors.append("route D (manual web search) is excluded")
    decided_by = record.get("route_decided_by")
    if not isinstance(decided_by, str) or not decided_by.strip():
        holds.append("route_decided_by missing (route not yet decided)")
    _ts(record.get("decided_at"), "decided_at", errors) \
        if record.get("decided_at") is not None else \
        holds.append("decided_at missing (route not yet decided)")
    if route in KEY_ROUTES:
        if record.get("key_approved") is not True:
            holds.append("key_approved != true (credential reserved "
                         "domain, helmsman approval required)")
        if record.get("gw_whitelist_registered") is not True:
            holds.append("gw_whitelist_registered != true (contrast "
                         "must go through gw read-only whitelist)")
    if route == "C" and record.get("definition_change_registered") is not True:
        holds.append("route C needs definition_change_registered=true "
                     "(pass-line contrast definition re-registered)")
    contrast, synthetic = {}, 0
    if contrast_rows is not None:
        contrast, synthetic = _rows(contrast_rows, route, errors, "contrast")
    collected = sum(1 for r in contrast.values()
                    if r.get("status", "collected") == "collected")
    missing_marked = sorted(q for q, r in contrast.items()
                            if r.get("status") == "missing")
    refusal_absent = [q for q in refusal_qids if q not in contrast]
    if refusal_absent:
        errors.append(f"refusal questions must be collected too, "
                      f"absent: {refusal_absent}")
    paired = None
    if ours_rows is not None:
        ours, _ = _rows(ours_rows, None, errors, "ours")
        only_contrast = sorted(set(contrast) - set(ours))
        only_ours = sorted(set(ours) - set(contrast))
        paired = not only_contrast and not only_ours
        if only_contrast or only_ours:
            errors.append(f"sides must pair question-for-question; "
                          f"only_contrast={only_contrast} only_ours={only_ours}")
        shared = [q for q in set(contrast) & set(ours)
                  if contrast[q].get("response_hash")
                  and contrast[q].get("response_hash")
                  == ours[q].get("response_hash")]
        if shared:
            errors.append(f"same raw response_hash on both sides: {sorted(shared)}")
    if record.get("synthetic") is True or (synthetic and not contrast):
        verdict = "synthetic_not_counted"
    elif errors:
        verdict = "invalid"
    elif holds:
        verdict = "hold_route_unapproved"
    elif contrast_rows is None or len(contrast) < expected or missing_marked:
        verdict = "incomplete"
    else:
        verdict = "contrast_ready"
    return {"verdict": verdict, "route": route, "collected": collected,
            "missing_marked": missing_marked, "expected": expected,
            "synthetic": synthetic, "paired": paired,
            "errors": errors, "holds": holds, "flips_true_number": False,
            "note": "contrast_ready≠已密封≠已盲分≠过线；真数 0/68、对照 0/100 不翻。"}


def load_rows(path):
    text = Path(path).read_text(encoding="utf-8").strip()
    if not text:
        return []
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    if isinstance(data, dict):
        if "qid" in data:
            return [data]
        for key in ("rows", "candidates", "items"):
            if isinstance(data.get(key), list):
                return data[key]
        raise ValueError("object input needs rows/candidates/items list")
    return data


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("record", nargs="?", help="contrast route decision JSON")
    p.add_argument("--contrast", help="contrast-100.jsonl rows")
    p.add_argument("--ours", help="ours-100.jsonl rows for pairing")
    p.add_argument("--expected", type=int, default=100)
    p.add_argument("--refusal-qids", default="",
                   help="comma-separated refusal qids that must be present")
    args = p.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_collected",
                          "note": "no contrast record; contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(encoding="utf-8"))
        contrast = load_rows(args.contrast) if args.contrast else None
        ours = load_rows(args.ours) if args.ours else None
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc)},
                         ensure_ascii=False))
        return 2
    refusal = [q.strip() for q in args.refusal_qids.split(",") if q.strip()]
    result = check_contrast(record, contrast, ours,
                            expected=args.expected, refusal_qids=refusal)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "contrast_ready" else 1


if __name__ == "__main__":
    sys.exit(main())
