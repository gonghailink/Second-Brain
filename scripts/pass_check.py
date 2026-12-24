#!/usr/bin/env python3
"""Validate a semantic contrast pass-judgement table. Local only.

Distinct from neighbours: blind_score computes A/B metrics, score_check
validates the blind scoring record, unblind_check validates the
unblinding record (and recomputes pass from the blind result). This
tool only validates the archived pass table itself (CANDIDATE-PLAN
step 5): the four pass items each carrying their own numbers --
top1 not worse than contrast by >2, cross-language top1 >= 60%,
refusal false-accept rate = 0, timeliness/numeric gold checked with
date/unit -- recomputed from those numbers, never claimed. Frozen
thresholds cannot drift after seeing numbers. Missing-corpus
questions are excluded from denominators and reported separately.
Missing cross-lang/refusal denominators or unchecked timeliness =
pending, never a pass. A pass is not closure: flips_true_number is
always false, commander acceptance is a separate later act, and this
tool never unblinds, scores, or flips 0/68 (contrast 0/100).
Synthetic records never count. Exit 0 = table valid (verdict
pass/fail/pending recomputed), 1 = invalid/not_judged/synthetic,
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
TOP1_TOLERANCE = 2
CROSS_LANG_MIN = 0.60
FAR_MAX = 0.0
ITEMS = ("top1_not_worse", "cross_lang_top1", "refusal_far_zero",
         "timeliness_numeric")
FORBIDDEN = {"api_key", "apikey", "token", "secret", "password",
             "authorization", "seal_key", "seal_key_content"}


def _forbidden(obj, where, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                errors.append(f"{where}.{k} forbidden (hash only, "
                              "no key content/credentials)")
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


def _rate(value, hit, total, field, errors):
    expected = (hit / total) if total else None
    if expected is None:
        if value is not None:
            errors.append(f"{field} must be null when denominator is 0")
    elif (not isinstance(value, (int, float)) or isinstance(value, bool)
            or not math.isfinite(value) or abs(value - expected) > 1e-9):
        errors.append(f"{field} does not recompute from {hit}/{total}")
    return expected


def _item_verdict(item, where, computed, errors):
    claimed = item.get("verdict")
    if claimed not in ("pass", "fail", "pending"):
        errors.append(f"{where}.verdict must be pass/fail/pending")
    elif computed is not None and claimed != computed:
        errors.append(f"{where}.verdict {claimed} != recomputed {computed}")


def check_pass(record, unblind=None, blind=None, expected=100):
    errors = []
    base = {"flips_true_number": False, "true_number": "0/68",
            "contrast": "0/100", "price": None}
    if record is None:
        return {"verdict": "not_judged", "pass_verdict": None,
                "errors": [], **base}
    if not isinstance(record, dict):
        return {"verdict": "invalid", "pass_verdict": None,
                "errors": ["record must be an object"], **base}
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "pass_verdict": None,
                "errors": [], **base}
    _forbidden(record, "record", errors)
    if record.get("price") is not None:
        errors.append("price must be null")
    if record.get("threshold") != FROZEN_THRESHOLD:
        errors.append("threshold must be the frozen 0.40 "
                      "(drift after seeing numbers is invalid)")
    # A pass table never closes the ledger by itself.
    for field in ("flips_true_number", "closed", "ledger_closed"):
        if record.get(field) is True:
            errors.append(f"{field} cannot be true in a pass table "
                          "(closure needs commander acceptance)")
    acceptance = record.get("commander_acceptance")
    if acceptance is not None and acceptance not in ("pending", None):
        errors.append("commander_acceptance in a pass table must be "
                      "pending (acceptance is a separate later act)")
    judge = record.get("judge")
    if not isinstance(judge, str) or not judge.strip():
        errors.append("judge must be a non-empty string")
        judge = None
    for seat in ("collector", "seal_holder", "scorer"):
        other = record.get(seat)
        if other is not None and judge and other == judge:
            errors.append(f"judge must differ from {seat}")
    for field in ("blind_result_hash", "unblind_hash", "gold_hash"):
        value = record.get(field)
        if value is not None and (not isinstance(value, str)
                                  or not HASH_RE.match(value)):
            errors.append(f"{field} must be 64-char lowercase sha256 hex")
    if not isinstance(record.get("blind_result_hash"), str):
        errors.append("blind_result_hash is required (table must link "
                      "the blind result it judges)")
    judged_at = _ts(record.get("judged_at"), "judged_at", errors)
    unblinded_at = _ts(record.get("unblinded_at"), "unblinded_at", errors)
    scored_at = _ts(record.get("blind_scored_at"), "blind_scored_at",
                    errors, required=False)
    if judged_at and unblinded_at and judged_at < unblinded_at:
        errors.append("judged_at must not precede unblinded_at "
                      "(pass is judged after unblinding)")
    if unblinded_at and scored_at and unblinded_at <= scored_at:
        errors.append("unblinded_at must be after blind_scored_at")
    mapping = record.get("mapping")
    ours_label = None
    if not isinstance(mapping, dict) or set(mapping) != {"A", "B"}:
        errors.append("mapping must have exactly keys A and B")
    elif sorted(mapping.values()) != ["contrast", "ours"]:
        errors.append("mapping must be one ours and one contrast")
    else:
        ours_label = "A" if mapping["A"] == "ours" else "B"
        if record.get("ours_label") is not None \
                and record.get("ours_label") != ours_label:
            errors.append("ours_label does not match mapping")
    gold = _count(record.get("gold_questions"), "gold_questions", errors)
    answerable = _count(record.get("answerable"), "answerable", errors)
    refusal = _count(record.get("refusal"), "refusal", errors)
    excluded = record.get("excluded_missing_corpus")
    if (not isinstance(excluded, list)
            or any(not isinstance(q, str) or not q.strip()
                   for q in excluded)):
        errors.append("excluded_missing_corpus must be a list of qids "
                      "(missing-corpus questions reported separately)")
        excluded = []
    elif len(set(excluded)) != len(excluded):
        errors.append("excluded_missing_corpus has duplicates")
    if None not in (gold, answerable, refusal):
        if answerable + refusal + len(excluded) != gold:
            errors.append("answerable + refusal + excluded must equal "
                          "gold_questions (excluded never in denominator)")
        if expected is not None and gold != expected:
            errors.append(f"gold_questions must equal expected {expected}")
    items = record.get("items")
    computed_items = {}
    if not isinstance(items, dict) or set(items) != set(ITEMS):
        errors.append("items must have exactly the four pass items: "
                      + "/".join(ITEMS))
        items = items if isinstance(items, dict) else {}
    # Item 1: top1 not worse than contrast by >2.
    item = items.get("top1_not_worse")
    if isinstance(item, dict):
        ours = _count(item.get("ours_top1"), "items.top1.ours_top1", errors)
        con = _count(item.get("contrast_top1"),
                     "items.top1.contrast_top1", errors)
        ans = _count(item.get("answerable"), "items.top1.answerable",
                     errors)
        if item.get("tolerance") != TOP1_TOLERANCE:
            errors.append("items.top1.tolerance must be frozen 2")
        if None not in (ours, con, ans):
            if ans != answerable:
                errors.append("items.top1.answerable must equal record "
                              "answerable")
            if ours > ans or con > ans:
                errors.append("items.top1 hits exceed answerable")
            gap = con - ours
            if item.get("gap") != gap:
                errors.append("items.top1.gap does not recompute from "
                              "contrast_top1 - ours_top1")
            computed_items["top1_not_worse"] = (
                "pass" if gap <= TOP1_TOLERANCE else "fail")
        _item_verdict(item, "items.top1_not_worse",
                      computed_items.get("top1_not_worse"), errors)
    elif "top1_not_worse" in items:
        errors.append("items.top1_not_worse must be an object")
    # Item 2: cross-language top1 >= 60%.
    item = items.get("cross_lang_top1")
    if isinstance(item, dict):
        hits = _count(item.get("hits"), "items.cross_lang.hits", errors)
        total = _count(item.get("total"), "items.cross_lang.total", errors)
        if item.get("min_rate") != CROSS_LANG_MIN:
            errors.append("items.cross_lang.min_rate must be frozen 0.60")
        if None not in (hits, total):
            if hits > total:
                errors.append("items.cross_lang.hits exceeds total")
            if answerable is not None and total > answerable:
                errors.append("items.cross_lang.total exceeds answerable")
            rate = _rate(item.get("rate"), hits, total,
                         "items.cross_lang.rate", errors)
            computed_items["cross_lang_top1"] = (
                "pending" if not total
                else "pass" if rate >= CROSS_LANG_MIN else "fail")
        _item_verdict(item, "items.cross_lang_top1",
                      computed_items.get("cross_lang_top1"), errors)
    elif "cross_lang_top1" in items:
        errors.append("items.cross_lang_top1 must be an object")
    # Item 3: refusal false-accept rate = 0.
    item = items.get("refusal_far_zero")
    if isinstance(item, dict):
        fa = _count(item.get("false_accepts"),
                    "items.refusal.false_accepts", errors)
        total = _count(item.get("total"), "items.refusal.total", errors)
        if item.get("max_far") != FAR_MAX:
            errors.append("items.refusal.max_far must be frozen 0")
        if None not in (fa, total):
            if fa > total:
                errors.append("items.refusal.false_accepts exceeds total")
            if refusal is not None and total != refusal:
                errors.append("items.refusal.total must equal record "
                              "refusal")
            _rate(item.get("far"), fa, total, "items.refusal.far", errors)
            computed_items["refusal_far_zero"] = (
                "pending" if not total
                else "pass" if fa == 0 else "fail")
        _item_verdict(item, "items.refusal_far_zero",
                      computed_items.get("refusal_far_zero"), errors)
    elif "refusal_far_zero" in items:
        errors.append("items.refusal_far_zero must be an object")
    # Item 4: timeliness/numeric gold checked with date/unit.
    item = items.get("timeliness_numeric")
    if isinstance(item, dict):
        checked = item.get("checked")
        if not isinstance(checked, bool):
            errors.append("items.timeliness.checked must be bool")
            checked = False
        rows = item.get("rows")
        if not isinstance(rows, list):
            errors.append("items.timeliness.rows must be a list")
            rows = []
        seen = set()
        for i, row in enumerate(rows):
            where = f"items.timeliness.rows[{i}]"
            if not isinstance(row, dict):
                errors.append(f"{where} must be an object")
                continue
            qid = row.get("qid")
            if not isinstance(qid, str) or not qid.strip():
                errors.append(f"{where}.qid must be a non-empty string")
            elif qid in seen:
                errors.append(f"{where}.qid duplicates {qid}")
            else:
                seen.add(qid)
            if row.get("kind") not in ("timeliness", "numeric"):
                errors.append(f"{where}.kind must be timeliness/numeric")
            if not isinstance(row.get("date"), str) \
                    or not row.get("date", "").strip():
                errors.append(f"{where}.date required (gold with date)")
            if not isinstance(row.get("unit"), str) \
                    or not row.get("unit", "").strip():
                errors.append(f"{where}.unit required (gold with unit)")
            if row.get("verdict") not in ("pass", "fail"):
                errors.append(f"{where}.verdict must be pass/fail")
        if checked and not rows:
            errors.append("items.timeliness checked=true but no rows "
                          "(checked without evidence is not a pass)")
        if not checked:
            computed_items["timeliness_numeric"] = "pending"
        elif rows and all(isinstance(r, dict)
                          and r.get("verdict") == "pass" for r in rows):
            computed_items["timeliness_numeric"] = "pass"
        elif rows:
            computed_items["timeliness_numeric"] = "fail"
        _item_verdict(item, "items.timeliness_numeric",
                      computed_items.get("timeliness_numeric"), errors)
    elif "timeliness_numeric" in items:
        errors.append("items.timeliness_numeric must be an object")
    pass_verdict = None
    if len(computed_items) == len(ITEMS):
        if "fail" in computed_items.values():
            pass_verdict = "fail"
        elif "pending" in computed_items.values():
            pass_verdict = "pending"
        else:
            pass_verdict = "pass"
        claim = record.get("verdict")
        if claim not in ("pass", "fail", "pending"):
            errors.append("verdict must be pass/fail/pending")
        elif claim != pass_verdict:
            errors.append(f"verdict {claim} != recomputed {pass_verdict} "
                          "(pass cannot be claimed over fail/pending)")
    if unblind is not None:
        if not isinstance(unblind, dict):
            errors.append("unblind record must be an object")
        else:
            if unblind.get("mapping") != mapping:
                errors.append("mapping differs from unblind record")
            if unblind.get("unblinded_at") != record.get("unblinded_at"):
                errors.append("unblinded_at differs from unblind record")
            if unblind.get("blind_result_hash") \
                    != record.get("blind_result_hash"):
                errors.append("blind_result_hash differs from unblind "
                              "record")
            other = unblind.get("pass_verdict")
            if other is not None and pass_verdict is not None \
                    and other != pass_verdict:
                errors.append("pass_verdict differs from unblind record "
                              "recomputation")
    if blind is not None:
        if not isinstance(blind, dict):
            errors.append("blind result must be an object")
        else:
            if blind.get("verdict") != "pending_unblind":
                errors.append("blind verdict must be pending_unblind")
            if blind.get("complete") is not True:
                errors.append("blind result must be complete")
            if blind.get("threshold") != FROZEN_THRESHOLD:
                errors.append("blind threshold must be frozen 0.40")
            per_label = blind.get("per_label") or {}
            if ours_label and all(isinstance(per_label.get(l), dict)
                                  for l in ("A", "B")):
                ours_row = per_label[ours_label]
                con_row = per_label["B" if ours_label == "A" else "A"]
                top = items.get("top1_not_worse") or {}
                if top.get("ours_top1") != ours_row.get("top1_hits"):
                    errors.append("items.top1.ours_top1 differs from "
                                  "blind per_label")
                if top.get("contrast_top1") != con_row.get("top1_hits"):
                    errors.append("items.top1.contrast_top1 differs "
                                  "from blind per_label")
                cross = items.get("cross_lang_top1") or {}
                if cross.get("hits") != ours_row.get(
                        "cross_lang_top1_hits") \
                        or cross.get("total") != ours_row.get(
                            "cross_lang_total"):
                    errors.append("items.cross_lang differs from blind "
                                  "per_label")
                ref = items.get("refusal_far_zero") or {}
                if ref.get("false_accepts") != ours_row.get(
                        "false_accepts") \
                        or ref.get("total") != ours_row.get(
                            "refusal_total"):
                    errors.append("items.refusal differs from blind "
                                  "per_label")
            elif ours_label:
                errors.append("blind per_label A/B missing")
    verdict = "invalid" if errors else "pass_table_valid"
    return {"verdict": verdict, "pass_verdict": pass_verdict,
            "pass_items": computed_items or None,
            "ours_label": ours_label, "errors": errors, **base,
            "note": "过线判定表校验过≠销账；过线仍待指挥官验收，"
                    "不自销 0/68。"}


def main(argv=None):
    ap = argparse.ArgumentParser(description="语义过线判定表校验（只本地）")
    ap.add_argument("record", nargs="?", help="pass table JSON")
    ap.add_argument("--unblind", help="unblind record JSON to cross-check")
    ap.add_argument("--blind", help="blind_score result JSON to cross-check")
    ap.add_argument("--expected", type=int, default=100)
    args = ap.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_judged", "pass_verdict": None,
                          "note": "no pass table; contrast=0/100 true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(encoding="utf-8"))
        unblind = (json.loads(Path(args.unblind).read_text(
            encoding="utf-8")) if args.unblind else None)
        blind = (json.loads(Path(args.blind).read_text(encoding="utf-8"))
                 if args.blind else None)
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc)},
                         ensure_ascii=False))
        return 2
    result = check_pass(record, unblind=unblind, blind=blind,
                        expected=args.expected)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "pass_table_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
