#!/usr/bin/env python3
"""Blind A/B machine scoring for semantic contrast. Local only.

Gold rows: {qid, gold, source, date, calibre, comparable?, cross_lang?}
  gold is a document id, or "NONE"/null for refusal questions.
Route rows (labels A and B only): {qid, top[<=5], scores[]}
Rules (CANDIDATE-PLAN 2026-12-24): identity fields are rejected so the
scorer cannot unblind; scores are never compared across routes (different
scales); refusal false-accept uses the frozen 0.40 threshold on the
route's own top score; missing-corpus (comparable=false) questions are
excluded from denominators and listed; synthetic rows never score.
Blind output never declares pass/fail or flips the true number: which
label is ours is unknown until unblinding, so verdict stays
"pending_unblind" (or "incomplete"/"invalid"/"synthetic_not_scored").
Exit 0 = scored, 1 = validation errors, 2 = unreadable input.
"""
import argparse
import datetime
import json
import math
import sys
from pathlib import Path

LABELS = ("A", "B")
IDENTITY_FIELDS = {"source", "engine", "provider", "route", "route_name",
                   "model", "vendor", "identity", "name"}
DEFAULT_THRESHOLD = 0.40


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _validate_gold(gold, errors):
    rows = {}
    synthetic = 0
    if not isinstance(gold, list):
        errors.append("gold must be a list")
        return rows, synthetic
    for i, row in enumerate(gold):
        where = f"gold[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        if row.get("synthetic") is True:
            synthetic += 1
            continue
        qid = row.get("qid")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{where}.qid must be a non-empty string")
            continue
        if qid in rows:
            errors.append(f"duplicate gold qid {qid}")
            continue
        for field in ("source", "date", "calibre"):
            v = row.get(field)
            if not isinstance(v, str) or not v.strip():
                errors.append(f"{where}.{field} label required")
        date = row.get("date")
        if isinstance(date, str) and date.strip():
            try:
                datetime.date.fromisoformat(date.strip())
            except ValueError:
                errors.append(f"{where}.date {date!r} is not ISO YYYY-MM-DD")
        g = row.get("gold")
        if g is not None and g != "NONE" and (not isinstance(g, str) or not g.strip()):
            errors.append(f"{where}.gold must be a doc id, 'NONE', or null")
        for flag in ("comparable", "cross_lang"):
            if flag in row and not isinstance(row[flag], bool):
                errors.append(f"{where}.{flag} must be bool")
        rows[qid] = row
    return rows, synthetic


def _validate_route(label, rows_in, gold_rows, errors):
    rows = {}
    synthetic = 0
    if not isinstance(rows_in, list):
        errors.append(f"route {label} must be a list")
        return rows, synthetic
    for i, row in enumerate(rows_in):
        where = f"route{label}[{i}]"
        if not isinstance(row, dict):
            errors.append(f"{where} must be an object")
            continue
        if row.get("synthetic") is True:
            synthetic += 1
            continue
        leaked = sorted(set(row) & IDENTITY_FIELDS)
        if leaked:
            errors.append(f"{where} identity fields {leaked} break blinding")
        qid = row.get("qid")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{where}.qid must be a non-empty string")
            continue
        if qid in rows:
            errors.append(f"duplicate route {label} qid {qid}")
            continue
        if gold_rows and qid not in gold_rows:
            errors.append(f"{where}.qid {qid} not in gold")
        top = row.get("top")
        if not isinstance(top, list) or len(top) > 5 or \
                any(not isinstance(t, str) or not t.strip() for t in top):
            errors.append(f"{where}.top must be a list of <=5 doc ids")
            top = []
        if len(set(top)) != len(top):
            errors.append(f"{where}.top has duplicates")
        scores = row.get("scores", [])
        if not isinstance(scores, list) or len(scores) != len(top) or \
                any(not _is_number(s) for s in scores):
            errors.append(f"{where}.scores must be finite numbers matching top length")
            scores = []
        rows[qid] = {"qid": qid, "top": list(top), "scores": list(scores)}
    return rows, synthetic


def _rate(n, d):
    return (n / d) if d else None


def score_blind(gold, routes, threshold=DEFAULT_THRESHOLD):
    errors = []
    if not _is_number(threshold) or not 0 <= threshold <= 1:
        errors.append("threshold must be a number in [0,1]")
        threshold = DEFAULT_THRESHOLD
    if not isinstance(routes, dict) or set(routes) != set(LABELS):
        errors.append("routes must have exactly labels A and B")
        routes = routes if isinstance(routes, dict) else {}
    gold_rows, gold_synthetic = _validate_gold(gold, errors)
    route_rows, synthetic = {}, gold_synthetic
    for label in LABELS:
        route_rows[label], n = _validate_route(label, routes.get(label, []),
                                               gold_rows, errors)
        synthetic += n

    answerable = [q for q, r in gold_rows.items()
                  if r.get("gold") not in (None, "NONE") and r.get("comparable", True)]
    refusal = [q for q, r in gold_rows.items()
               if r.get("gold") in (None, "NONE") and r.get("comparable", True)]
    excluded = sorted(q for q, r in gold_rows.items() if not r.get("comparable", True))
    cross = [q for q in answerable if gold_rows[q].get("cross_lang")]

    per_label, top1_hit = {}, {}
    for label in LABELS:
        rows = route_rows[label]
        hits1 = hits5 = cross_hits = false_accept = 0
        top1_hit[label] = {}
        for qid in answerable:
            row = rows.get(qid)
            hit1 = bool(row and row["top"] and row["top"][0] == gold_rows[qid]["gold"])
            top1_hit[label][qid] = hit1
            hits1 += hit1
            hits5 += bool(row and gold_rows[qid]["gold"] in row["top"])
            if qid in cross:
                cross_hits += hit1
        for qid in refusal:
            row = rows.get(qid)
            if row and row["top"] and row["scores"] and row["scores"][0] >= threshold:
                false_accept += 1
        missing = sorted(q for q in answerable + refusal if q not in rows)
        per_label[label] = {
            "submitted": len(rows),
            "missing": missing,
            "answerable": len(answerable),
            "top1_hits": hits1, "top1_rate": _rate(hits1, len(answerable)),
            "top5_hits": hits5, "top5_rate": _rate(hits5, len(answerable)),
            "cross_lang_total": len(cross), "cross_lang_top1_hits": cross_hits,
            "cross_lang_top1_rate": _rate(cross_hits, len(cross)),
            "refusal_total": len(refusal), "false_accepts": false_accept,
            "far": _rate(false_accept, len(refusal)),
        }

    wins = {"A": 0, "B": 0, "tie": 0, "neither": 0}
    for qid in answerable:
        a, b = top1_hit["A"].get(qid, False), top1_hit["B"].get(qid, False)
        wins["tie" if a and b else "A" if a else "B" if b else "neither"] += 1

    complete = bool(gold_rows) and all(not per_label[l]["missing"] for l in LABELS)
    if errors:
        verdict = "invalid"
    elif synthetic and not gold_rows:
        verdict = "synthetic_not_scored"
    elif not complete:
        verdict = "incomplete"
    else:
        verdict = "pending_unblind"
    return {
        "verdict": verdict,
        "complete": complete and not errors,
        "threshold": threshold,
        "gold_questions": len(gold_rows),
        "answerable": len(answerable), "refusal": len(refusal),
        "excluded_missing_corpus": excluded,
        "synthetic_excluded": synthetic,
        "per_label": per_label,
        "top1_gap": abs(per_label["A"]["top1_hits"] - per_label["B"]["top1_hits"]),
        "per_question_top1": wins,
        "errors": errors,
        "auto_execute": False,
        "note": "盲分只出 A/B 数；scores 不跨路比大小；揭盲前不判过线、不翻真数。",
    }


def load_rows(text):
    text = text.strip()
    if not text:
        return []
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    if isinstance(data, list):
        return data
    for key in ("gold", "rows", "samples", "results"):
        if isinstance(data, dict) and isinstance(data.get(key), list):
            return data[key]
    raise ValueError("input must be a JSON list, JSONL, or {gold|rows|samples|results: [...]}")


def main(argv=None):
    ap = argparse.ArgumentParser(description="语义 A/B 盲分（只本地）")
    ap.add_argument("--gold", required=True)
    ap.add_argument("--route-a", required=True)
    ap.add_argument("--route-b", required=True)
    ap.add_argument("--threshold", type=float, default=DEFAULT_THRESHOLD)
    args = ap.parse_args(argv)
    try:
        gold = load_rows(Path(args.gold).read_text(encoding="utf-8"))
        routes = {"A": load_rows(Path(args.route_a).read_text(encoding="utf-8")),
                  "B": load_rows(Path(args.route_b).read_text(encoding="utf-8"))}
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False))
        return 2
    report = score_blind(gold, routes, args.threshold)
    report["ok"] = not report["errors"]
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
