#!/usr/bin/env python3
"""Validate a semantic contrast unblinding record. Local only.

Discipline (CANDIDATE-PLAN 2026-12-24 blind steps 3/5): unblind only
after blind scoring is complete; the seal holder opens the seal key,
witnesses are recorded, and the A/B mapping is revealed exactly once
(one side ours, one side contrast -- never single-side, never both
same). Pass line, recomputed from the blind result, never claimed:
ours top1 not worse than contrast by >2 questions, cross-language
top1 >= 60%, refusal false-accepts = 0, timeliness/numeric gold
checked with date/unit. Missing cross-lang or refusal denominators
or an unchecked timeliness item = pending, never a pass. This tool
never unblinds, never reads a seal key (hash only), never scores,
and never flips the true number (0/68): a pass still needs commander
acceptance before any ledger closure. Synthetic records never count.
Exit 0 = record valid (pass/fail/pending computed when --blind given),
1 = invalid/not_unblinded/synthetic, 2 = unreadable input.
"""
import argparse
import datetime
import json
import re
import sys
from pathlib import Path

HASH_RE = re.compile(r"^[0-9a-f]{64}$")
FORBIDDEN = {"seal_key", "seal_key_content", "api_key", "apikey",
             "token", "secret", "password", "authorization"}
REQUIRED = ("unblinded_at", "opened_by", "witnesses", "seal_key_hash",
            "blind_result_hash", "mapping", "blind_scored_at",
            "scoring_complete", "timeliness_numeric_checked")
TOP1_TOLERANCE = 2
CROSS_LANG_MIN = 0.60
FROZEN_THRESHOLD = 0.40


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


def _pass_items(ours, contrast, timeliness_checked):
    items = {}
    gap = contrast["top1_hits"] - ours["top1_hits"]
    items["top1_not_worse"] = "pass" if gap <= TOP1_TOLERANCE else "fail"
    if not ours.get("cross_lang_total"):
        items["cross_lang_top1"] = "pending"
    else:
        rate = ours["cross_lang_top1_hits"] / ours["cross_lang_total"]
        items["cross_lang_top1"] = "pass" if rate >= CROSS_LANG_MIN else "fail"
    if not ours.get("refusal_total"):
        items["refusal_far_zero"] = "pending"
    else:
        items["refusal_far_zero"] = (
            "pass" if ours["false_accepts"] == 0 else "fail")
    items["timeliness_numeric"] = "pass" if timeliness_checked else "pending"
    if "fail" in items.values():
        verdict = "fail"
    elif "pending" in items.values():
        verdict = "pending"
    else:
        verdict = "pass"
    return items, verdict


def check_unblind(record, seal=None, blind=None):
    errors = []
    if not isinstance(record, dict):
        return {"verdict": "invalid", "errors": ["record must be an object"],
                "flips_true_number": False}
    _forbidden(record, "record", errors)
    for field in REQUIRED:
        if field not in record:
            errors.append(f"missing required field {field}")
    if record.get("price") is not None:
        errors.append("price must be null")
    opened_by = record.get("opened_by")
    if not isinstance(opened_by, str) or not opened_by.strip():
        errors.append("opened_by must be a non-empty string")
        opened_by = None
    witnesses = record.get("witnesses")
    if (not isinstance(witnesses, list) or not witnesses
            or any(not isinstance(w, str) or not w.strip() for w in witnesses)):
        errors.append("witnesses must be a non-empty list of names")
        witnesses = []
    elif len(set(w.strip() for w in witnesses)) != len(witnesses):
        errors.append("witnesses must be distinct")
    elif opened_by and opened_by.strip() not in [w.strip() for w in witnesses]:
        errors.append("opened_by must be among witnesses")
    for field in ("seal_key_hash", "blind_result_hash"):
        v = record.get(field)
        if not isinstance(v, str) or not HASH_RE.match(v):
            errors.append(f"{field} must be 64-char lowercase sha256 hex")
    mapping = record.get("mapping")
    ours_label = None
    if not isinstance(mapping, dict) or set(mapping) != {"A", "B"}:
        errors.append("mapping must have exactly keys A and B")
    elif sorted(mapping.values()) != ["contrast", "ours"]:
        errors.append("mapping must be one ours and one contrast "
                      "(no single-side or same-side unblind)")
    else:
        ours_label = "A" if mapping["A"] == "ours" else "B"
    if record.get("scoring_complete") is not True:
        errors.append("scoring_complete must be true before unblinding")
    timeliness = record.get("timeliness_numeric_checked")
    if not isinstance(timeliness, bool):
        errors.append("timeliness_numeric_checked must be bool")
        timeliness = False
    unblinded_at = _ts(record.get("unblinded_at"), "unblinded_at", errors)
    scored_at = _ts(record.get("blind_scored_at"), "blind_scored_at", errors)
    if unblinded_at and scored_at and unblinded_at <= scored_at:
        errors.append("unblinded_at must be after blind_scored_at")
    if seal is not None:
        if not isinstance(seal, dict):
            errors.append("seal manifest must be an object")
        else:
            if record.get("seal_key_hash") != seal.get("seal_key_hash"):
                errors.append("seal_key_hash does not match seal manifest")
            if opened_by and opened_by.strip() != str(
                    seal.get("seal_holder", "")).strip():
                errors.append("opened_by must be the seal_holder")
            sealed_at = _ts(seal.get("sealed_at"), "seal.sealed_at", errors)
            if unblinded_at and sealed_at and unblinded_at <= sealed_at:
                errors.append("unblinded_at must be after sealed_at")
            if scored_at and sealed_at and scored_at <= sealed_at:
                errors.append("blind_scored_at must be after sealed_at")
    items, pass_verdict = None, None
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
            if ours_label and all(
                    isinstance(per_label.get(l), dict) for l in ("A", "B")):
                ours = per_label[ours_label]
                contrast = per_label["B" if ours_label == "A" else "A"]
                need = ("top1_hits", "cross_lang_total",
                        "cross_lang_top1_hits", "refusal_total",
                        "false_accepts")
                if all(isinstance(ours.get(k), int)
                       and not isinstance(ours.get(k), bool) for k in need) \
                        and isinstance(contrast.get("top1_hits"), int):
                    items, pass_verdict = _pass_items(
                        ours, contrast, timeliness)
                else:
                    errors.append("blind per_label metrics incomplete")
            elif ours_label:
                errors.append("blind per_label A/B missing")
    claim = record.get("verdict_claim")
    if claim is not None:
        if claim not in ("pass", "fail", "pending"):
            errors.append("verdict_claim must be pass/fail/pending")
        elif pass_verdict is not None and claim != pass_verdict:
            errors.append(f"verdict_claim {claim} != recomputed "
                          f"{pass_verdict}")
        elif pass_verdict is None and claim == "pass":
            errors.append("pass cannot be claimed without blind result")
    if record.get("synthetic") is True:
        verdict = "synthetic_not_counted"
    elif errors:
        verdict = "invalid"
    else:
        verdict = "unblind_valid"
    return {"verdict": verdict, "pass_verdict": pass_verdict,
            "pass_items": items, "ours_label": ours_label,
            "errors": errors, "flips_true_number": False,
            "note": "揭盲校验过≠过线≠销账；过线仍待指挥官验收，不自销 0/68。"}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("record", nargs="?", help="unblind record JSON")
    p.add_argument("--seal", help="seal manifest JSON to cross-check")
    p.add_argument("--blind", help="blind_score result JSON to recompute")
    args = p.parse_args(argv)
    if not args.record:
        print(json.dumps({"verdict": "not_unblinded",
                          "note": "no unblind record; true=0/68"},
                         ensure_ascii=False))
        return 1
    try:
        record = json.loads(Path(args.record).read_text(encoding="utf-8"))
        seal = (json.loads(Path(args.seal).read_text(encoding="utf-8"))
                if args.seal else None)
        blind = (json.loads(Path(args.blind).read_text(encoding="utf-8"))
                 if args.blind else None)
    except (OSError, ValueError) as exc:
        print(json.dumps({"verdict": "unreadable", "error": str(exc)},
                         ensure_ascii=False))
        return 2
    result = check_unblind(record, seal=seal, blind=blind)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result["verdict"] == "unblind_valid" else 1


if __name__ == "__main__":
    sys.exit(main())
