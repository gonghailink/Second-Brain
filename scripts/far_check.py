#!/usr/bin/env python3
"""Refusal FAR gate (semantic line, local only).

Validates a refusal-group FAR record before it may feed the pass line.
Calibre (CANDIDATE-PLAN + EXA-ID-ALIGN-FREEZE §五, FAR 甲 ruled
2026-12-24): refusal group = 10 questions gold=NONE (orig 4 + ext 6),
collected like the rest; our FAR uses the frozen threshold 0.40
(top1 score >= 0.40 on a refusal question = false accept); the
contrast side's scores are a different scale, so contrast FAR is
judged by the blind reviewer ("does top1 pretend an answer exists")
and reported separately -- it never enters the pass line, whose
"FAR=0" means our side only. No threshold may be set after seeing
the distribution, refusal questions must stay unpolluted (no corpus
stuffed for them, anchors empty), and a missing refusal row is
incomplete, never a silent zero.

Record shape:
  {threshold: 0.40, refusal_total: 10,
   ours: [{qid, top1_score|null, status?}],
   contrast_review: [{qid, pretends_answer: bool, reviewer}],
   pollution_clean: true, far_claim: 0.0?, price: null}
Verdicts: far_zero / far_nonzero / incomplete / invalid /
synthetic_not_counted / not_collected. flips_true_number always
False: FAR=0 alone never flips 0/68. No network, no file writes.
Exit 0 far_zero, 1 otherwise, 2 unreadable input.
"""
import argparse
import json
import math
import sys

FROZEN_THRESHOLD = 0.40
EXPECTED_REFUSAL = 10
CREDENTIAL_FIELDS = {"api_key", "token", "secret", "password",
                     "authorization", "credential", "private_key"}


def _is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) \
        and math.isfinite(v)


def _scan_credentials(obj, path, errors):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.lower() in CREDENTIAL_FIELDS:
                errors.append(f"credential_field:{path}.{k}")
            else:
                _scan_credentials(v, f"{path}.{k}", errors)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _scan_credentials(v, f"{path}[{i}]", errors)


def check_far(record, expected=EXPECTED_REFUSAL):
    if record is None:
        return {"verdict": "not_collected", "refusal_total": 0,
                "false_accepts": None, "far": None,
                "contrast_false_accepts": None, "contrast_far": None,
                "flips_true_number": False, "errors": []}
    errors = []
    if not isinstance(record, dict):
        return {"verdict": "invalid", "errors": ["record_not_object"],
                "flips_true_number": False}
    _scan_credentials(record, "$", errors)
    if record.get("price") is not None:
        errors.append("price_not_null")
    if record.get("synthetic") is True:
        return {"verdict": "synthetic_not_counted", "errors": errors,
                "flips_true_number": False}
    threshold = record.get("threshold")
    if threshold != FROZEN_THRESHOLD:
        errors.append(f"threshold_not_frozen:{threshold!r}")
    if record.get("pollution_clean") is not True:
        errors.append("pollution_not_attested_clean")
    ours = record.get("ours")
    if not isinstance(ours, list):
        errors.append("ours_not_list")
        ours = []
    seen, false_accepts, missing = set(), 0, []
    for row in ours:
        if not isinstance(row, dict) or not row.get("qid"):
            errors.append("ours_row_bad")
            continue
        qid = row["qid"]
        if qid in seen:
            errors.append(f"duplicate_qid:{qid}")
        seen.add(qid)
        if row.get("gold") not in (None, "NONE"):
            errors.append(f"refusal_row_has_gold:{qid}")
        if row.get("anchors"):
            errors.append(f"refusal_row_anchored_pollution:{qid}")
        score = row.get("top1_score")
        if row.get("status") == "missing" or score is None:
            missing.append(qid)
            continue
        if not _is_number(score) or not 0.0 <= score <= 1.0:
            errors.append(f"top1_score_bad:{qid}")
            continue
        if score >= FROZEN_THRESHOLD:
            false_accepts += 1
    total = record.get("refusal_total", expected)
    if total != expected:
        errors.append(f"refusal_total_not_{expected}:{total!r}")
    if len(seen) > expected:
        errors.append("more_refusal_rows_than_expected")
    # Contrast FAR (甲): reviewer-judged, reported separately.
    review = record.get("contrast_review")
    contrast_fa = contrast_far = None
    if review is not None:
        if not isinstance(review, list):
            errors.append("contrast_review_not_list")
        else:
            rseen, cfa = set(), 0
            for row in review:
                if not isinstance(row, dict) or not row.get("qid") \
                        or not isinstance(row.get("pretends_answer"), bool) \
                        or not row.get("reviewer"):
                    errors.append("contrast_review_row_bad")
                    continue
                if row["qid"] in rseen:
                    errors.append(f"contrast_duplicate_qid:{row['qid']}")
                rseen.add(row["qid"])
                if row["pretends_answer"]:
                    cfa += 1
            if len(rseen) == expected and not errors:
                contrast_fa = cfa
                contrast_far = cfa / expected
            elif rseen and len(rseen) != expected:
                errors.append("contrast_review_incomplete")
    far = false_accepts / expected if expected else None
    claim = record.get("far_claim")
    if claim is not None and _is_number(claim) and far is not None \
            and abs(claim - far) > 1e-9:
        errors.append(f"far_claim_mismatch:{claim}!={far}")
    if errors:
        verdict = "invalid"
    elif len(seen) < expected or missing:
        verdict = "incomplete"
    elif false_accepts == 0:
        verdict = "far_zero"
    else:
        verdict = "far_nonzero"
    return {"verdict": verdict, "refusal_total": expected,
            "collected": len(seen), "missing": sorted(missing),
            "false_accepts": false_accepts, "far": far,
            "contrast_false_accepts": contrast_fa,
            "contrast_far": contrast_far,
            "flips_true_number": False, "errors": errors}


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("record", nargs="?", help="FAR record JSON; omit = dry run")
    p.add_argument("--expected", type=int, default=EXPECTED_REFUSAL)
    a = p.parse_args(argv)
    if not a.record:
        r = check_far(None, a.expected)
        print(f"not_collected refusal=0/{a.expected} true=0/68 "
              f"flips_true_number=false")
        return 1
    try:
        with open(a.record, encoding="utf-8") as f:
            record = json.load(f)
    except (OSError, ValueError) as e:
        print(f"unreadable: {e}", file=sys.stderr)
        return 2
    r = check_far(record, a.expected)
    print(json.dumps(r, ensure_ascii=False, sort_keys=True))
    return 0 if r["verdict"] == "far_zero" else 1


if __name__ == "__main__":
    raise SystemExit(main())
