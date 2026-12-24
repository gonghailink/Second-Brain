"""Temporal sensitivity register check (semantic 0/68).

Registers whether time-shifted queries flip answers when they should
(before/after an event) and stay when they should (same-period rephrase).
Counts and hashes only; no query text. No network.
"""
import hashlib
import json
import sys
from datetime import datetime

FORBIDDEN = {"query_text", "shifted_query_text", "answer_text", "api_key",
             "token", "secret", "password", "credential", "sealed_content",
             "answer_key"}


def _forbidden(obj, path=""):
    hits = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in FORBIDDEN:
                hits.append(path + k)
            hits += _forbidden(v, path + k + ".")
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits += _forbidden(v, f"{path}{i}.")
    return hits


def _is_int(x):
    return isinstance(x, int) and not isinstance(x, bool)


def check_register(reg):
    errors, attention = [], []
    if not isinstance(reg, dict):
        return {"status": "invalid", "errors": ["register_not_object"],
                "true_number": "0/68", "price": None,
                "flips_true_number": False}
    bad = _forbidden(reg)
    if bad:
        errors.append("forbidden_fields:" + ",".join(sorted(bad)))
    if reg.get("price") is not None:
        errors.append("price_must_be_null")
    if reg.get("flips_true_number"):
        errors.append("flips_claim_forbidden")
    runs = reg.get("runs")
    if not runs:
        return {"status": "no_temporal_record", "errors": errors,
                "true_number": "0/68", "contrast": "0/100", "price": None,
                "flips_true_number": False}
    seen_ids, seen_cases, seen_cohorts = set(), set(), set()
    last_n, last_time = 0, None
    valid = 0
    for run in runs:
        rid = run.get("run_id", "")
        if not (isinstance(rid, str) and rid.startswith("semantic-temporal-")):
            errors.append(f"bad_run_id:{rid}"); continue
        try:
            n = int(rid.rsplit("-", 1)[1])
        except ValueError:
            errors.append(f"bad_run_id:{rid}"); continue
        if rid in seen_ids or n <= last_n:
            errors.append(f"run_id_not_increasing:{rid}")
        seen_ids.add(rid); last_n = max(last_n, n)
        case = run.get("case_ref")
        if not case or case in seen_cases:
            errors.append(f"bad_case_ref:{rid}")
        seen_cases.add(case)
        try:
            t = datetime.fromisoformat(run.get("measured_at", ""))
            if t.tzinfo is None:
                raise ValueError
        except (ValueError, TypeError):
            errors.append(f"bad_measured_at:{rid}"); t = None
        if t and last_time and t < last_time:
            errors.append(f"measured_at_regresses:{rid}")
        if t:
            last_time = t
        cohort = run.get("cohort_hash")
        if cohort in seen_cohorts:
            errors.append(f"duplicate_cohort:{rid}")
        seen_cohorts.add(cohort)
        if run.get("synthetic"):
            errors.append(f"synthetic_never_counts:{rid}"); continue
        status = run.get("status", "completed")
        if status in ("failed", "skipped"):
            if not run.get("reason"):
                errors.append(f"missing_reason:{rid}")
            for f in ("should_flip", "flipped", "should_stay", "stayed",
                      "declared_missed_flip_rate",
                      "declared_false_flip_rate", "meets_target"):
                if run.get(f) is not None:
                    errors.append(f"metric_must_be_null:{rid}:{f}")
            attention.append(rid); continue
        if run.get("reason"):
            errors.append(f"completed_with_reason:{rid}")
        sf, fl = run.get("should_flip"), run.get("flipped")
        ss, st = run.get("should_stay"), run.get("stayed")
        if not all(_is_int(x) for x in (sf, fl, ss, st)):
            errors.append(f"counts_not_int:{rid}"); continue
        if sf <= 0 or ss <= 0 or not (0 <= fl <= sf) or not (0 <= st <= ss):
            errors.append(f"counts_out_of_range:{rid}"); continue
        missed = (sf - fl) / sf
        false_flip = (ss - st) / ss
        for name, derived in (("declared_missed_flip_rate", missed),
                              ("declared_false_flip_rate", false_flip)):
            declared = run.get(name)
            if not isinstance(declared, (int, float)) or isinstance(declared, bool) \
                    or abs(declared - derived) > 0.001:
                errors.append(f"{name}_mismatch:{rid}")
        tm = run.get("target_missed_flip_rate")
        tf = run.get("target_false_flip_rate")
        meets = run.get("meets_target")
        if isinstance(tm, (int, float)) and isinstance(tf, (int, float)):
            truly = missed <= tm and false_flip <= tf and sf >= 20 and ss >= 20
            if meets is True and not truly:
                errors.append(f"meets_target_claim_false:{rid}")
            if meets is False and truly:
                errors.append(f"meets_target_hidden:{rid}")
        valid += 1
    declared_total = reg.get("declared_total")
    if declared_total is not None and declared_total != len(runs):
        errors.append("declared_total_mismatch")
    canon = json.dumps(runs, sort_keys=True, ensure_ascii=False)
    digest = hashlib.sha256(canon.encode()).hexdigest()
    if reg.get("temporal_hash") is not None and reg["temporal_hash"] != digest:
        errors.append("temporal_hash_mismatch")
    if errors:
        status = "invalid"
    elif attention:
        status = "temporal_attention"
    else:
        status = "valid"
    return {"status": status, "errors": errors, "attention_ids": attention,
            "valid_runs": valid, "temporal_hash": digest,
            "true_number": "0/68", "contrast": "0/100", "price": None,
            "flips_true_number": False}


def main(argv):
    if len(argv) < 2:
        print(json.dumps(check_register({}), ensure_ascii=False))
        return 1
    try:
        reg = json.loads(pathlib_read(argv[1]))
    except Exception:
        print(json.dumps({"status": "unreadable", "true_number": "0/68",
                          "price": None, "flips_true_number": False}))
        return 2
    out = check_register(reg)
    print(json.dumps(out, ensure_ascii=False))
    return 0 if out["status"] == "valid" else 1


def pathlib_read(p):
    with open(p, encoding="utf-8") as fh:
        return fh.read()


if __name__ == "__main__":
    sys.exit(main(sys.argv))
